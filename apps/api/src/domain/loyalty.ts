import { createHash, randomInt } from "node:crypto";
import {
  COLLECTIONS,
  DEFAULT_LOYALTY,
  REFERRAL_ALPHABET,
  REFERRAL_CODE_LENGTH,
  RESTAURANT_ID,
  addStamps,
  appendHistory,
  dueForReminder,
  tooSoon,
  type Actor,
  type LoyaltyCard,
  type LoyaltyCardView,
  type LoyaltyEvent,
  type LoyaltySettings,
  type LoyaltySignupInput,
  type Restaurant,
} from "@casbah/shared";
import { getDb } from "../infra/firestore/client.js";
import { getRestaurant } from "./restaurant.js";
import { DomainError } from "./reservations.js";

const cards = () => getDb().collection(COLLECTIONS.loyaltyCards(RESTAURANT_ID));
const emails = () => getDb().collection(COLLECTIONS.loyaltyEmails(RESTAURANT_ID));
const codes = () => getDb().collection(COLLECTIONS.loyaltyCodes(RESTAURANT_ID));

export function loyaltySettings(r: Restaurant): LoyaltySettings {
  return { ...DEFAULT_LOYALTY, ...(r.loyalty ?? {}) };
}

export async function getLoyaltySettings(): Promise<LoyaltySettings> {
  return loyaltySettings(await getRestaurant());
}

const emailKey = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

function newReferralCode(): string {
  let s = "";
  for (let i = 0; i < REFERRAL_CODE_LENGTH; i++) s += REFERRAL_ALPHABET[randomInt(REFERRAL_ALPHABET.length)];
  return s;
}

const fromDoc = (id: string, data: FirebaseFirestore.DocumentData) => ({ id, ...(data as Omit<LoyaltyCard, "id">) });

export async function getCard(id: string): Promise<LoyaltyCard | null> {
  const snap = await cards().doc(id).get();
  return snap.exists ? fromDoc(snap.id, snap.data()!) : null;
}

async function requireCard(id: string): Promise<LoyaltyCard> {
  const c = await getCard(id);
  if (!c) throw new DomainError("not_found", "Carte introuvable", 404);
  return c;
}

/**
 * Crée une carte, ou rend celle qui existe déjà pour cet e-mail (une carte par e-mail).
 * `referrer` : la carte du parrain, si le code donné est valide (jamais soi-même).
 */
export async function createCard(
  input: Omit<LoyaltySignupInput, "website">,
  source: LoyaltyCard["source"],
  by: Actor,
): Promise<{ card: LoyaltyCard; created: boolean; referrer?: LoyaltyCard }> {
  const settings = await getLoyaltySettings();
  if (source === "web" && !settings.enabled) throw new DomainError("loyalty_closed", "La carte de fidélité n'est pas encore ouverte.", 403);
  const email = input.email.trim().toLowerCase();
  const key = emailKey(email);

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newReferralCode();
    const result = await getDb().runTransaction(async (tx) => {
      const idx = await tx.get(emails().doc(key));
      if (idx.exists) {
        const existing = await tx.get(cards().doc(idx.get("cardId") as string));
        if (existing.exists) return { card: fromDoc(existing.id, existing.data()!), created: false as const };
      }
      const codeDoc = await tx.get(codes().doc(code));
      if (codeDoc.exists) return null; // collision de code : on recommence avec un autre
      let referrer: LoyaltyCard | undefined;
      if (input.ref && settings.referralEnabled) {
        const refIdx = await tx.get(codes().doc(input.ref));
        if (refIdx.exists) {
          const refCard = await tx.get(cards().doc(refIdx.get("cardId") as string));
          if (refCard.exists && (refCard.get("email") as string) !== email) referrer = fromDoc(refCard.id, refCard.data()!);
        }
      }
      const now = new Date().toISOString();
      const ref = cards().doc();
      const card: LoyaltyCard = {
        id: ref.id,
        name: input.name.trim(),
        email,
        ...(input.phone ? { phone: input.phone } : {}),
        locale: input.locale,
        stamps: 0,
        rewardsAvailable: 0,
        rewardsUsed: 0,
        totalVisits: 0,
        referralCode: code,
        ...(referrer ? { referredBy: referrer.id, referralBonusGiven: false } : {}),
        reminderOptIn: input.reminderOptIn,
        source,
        createdAt: now,
        updatedAt: now,
        history: [{ at: now, type: "signup", by, ...(referrer ? { note: `Parrainé par ${referrer.name}` } : {}) }],
      };
      const { id: _id, ...doc } = card;
      tx.set(ref, doc);
      tx.set(emails().doc(key), { cardId: ref.id });
      tx.set(codes().doc(code), { cardId: ref.id });
      return { card, created: true as const, referrer };
    });
    if (result) return result;
  }
  throw new DomainError("code_collision", "Création impossible pour le moment, réessayez.", 503);
}

export interface StampResult {
  card: LoyaltyCard;
  unlocked: number;
  /** Bonus de parrainage versé au parrain à la première visite du filleul. */
  referrer?: { card: LoyaltyCard; unlocked: number };
}

/** Ajoute le tampon d'une visite (personnel uniquement). Bonus de parrainage à la première visite. */
export async function stampCard(id: string, by: Actor, opts: { force?: boolean } = {}): Promise<StampResult> {
  const settings = await getLoyaltySettings();
  const threshold = settings.stampsForReward;
  return getDb().runTransaction(async (tx) => {
    const snap = await tx.get(cards().doc(id));
    if (!snap.exists) throw new DomainError("not_found", "Carte introuvable", 404);
    const card = fromDoc(snap.id, snap.data()!);
    const nowDate = new Date();
    const now = nowDate.toISOString();
    if (!opts.force && tooSoon(card.lastVisitAt, nowDate, settings.minMinutesBetweenStamps)) {
      throw new DomainError("too_soon", `Un tampon a déjà été ajouté il y a moins de ${settings.minMinutesBetweenStamps} min.`, 409);
    }

    const firstVisitWithReferral = settings.referralEnabled && !!card.referredBy && !card.referralBonusGiven && card.totalVisits === 0;
    let refCard: LoyaltyCard | undefined;
    if (firstVisitWithReferral) {
      const refSnap = await tx.get(cards().doc(card.referredBy!));
      if (refSnap.exists) refCard = fromDoc(refSnap.id, refSnap.data()!);
    }

    // Lectures terminées : écritures.
    const events: LoyaltyEvent[] = [{ at: now, type: "stamp", by }];
    let n = 1;
    if (firstVisitWithReferral) {
      n += 1;
      events.push({ at: now, type: "referral_bonus", by: "system", note: refCard ? `Parrainé par ${refCard.name}` : "Parrain introuvable" });
    }
    const next = addStamps(card, n, threshold);
    if (next.unlocked) events.push({ at: now, type: "reward_unlocked", by: "system", note: settings.rewardLabel });
    const updated: LoyaltyCard = {
      ...card,
      stamps: next.stamps,
      rewardsAvailable: next.rewardsAvailable,
      totalVisits: card.totalVisits + 1,
      lastVisitAt: now,
      updatedAt: now,
      ...(firstVisitWithReferral ? { referralBonusGiven: true } : {}),
      history: appendHistory(card.history, ...events),
    };
    const { id: _id, ...doc } = updated;
    tx.set(cards().doc(id), doc);

    let referrer: StampResult["referrer"];
    if (refCard) {
      const r = addStamps(refCard, 1, threshold);
      const refEvents: LoyaltyEvent[] = [{ at: now, type: "referral_bonus", by: "system", note: `Première visite de ${card.name}` }];
      if (r.unlocked) refEvents.push({ at: now, type: "reward_unlocked", by: "system", note: settings.rewardLabel });
      const refUpdated: LoyaltyCard = { ...refCard, stamps: r.stamps, rewardsAvailable: r.rewardsAvailable, updatedAt: now, history: appendHistory(refCard.history, ...refEvents) };
      const { id: _rid, ...refDoc } = refUpdated;
      tx.set(cards().doc(refCard.id), refDoc);
      referrer = { card: refUpdated, unlocked: r.unlocked };
    }
    return { card: updated, unlocked: next.unlocked, referrer };
  });
}

/** Le client utilise une récompense. */
export async function redeemReward(id: string, by: Actor): Promise<LoyaltyCard> {
  const settings = await getLoyaltySettings();
  return getDb().runTransaction(async (tx) => {
    const snap = await tx.get(cards().doc(id));
    if (!snap.exists) throw new DomainError("not_found", "Carte introuvable", 404);
    const card = fromDoc(snap.id, snap.data()!);
    if (card.rewardsAvailable < 1) throw new DomainError("no_reward", "Aucune récompense disponible sur cette carte.", 409);
    const now = new Date().toISOString();
    const updated: LoyaltyCard = {
      ...card,
      rewardsAvailable: card.rewardsAvailable - 1,
      rewardsUsed: card.rewardsUsed + 1,
      updatedAt: now,
      history: appendHistory(card.history, { at: now, type: "reward_used", by, note: settings.rewardLabel }),
    };
    const { id: _id, ...doc } = updated;
    tx.set(cards().doc(id), doc);
    return updated;
  });
}

/** Retire un tampon ajouté par erreur (motif obligatoire, gardé dans l'historique). */
export async function removeStamp(id: string, by: Actor, reason: string): Promise<LoyaltyCard> {
  return getDb().runTransaction(async (tx) => {
    const snap = await tx.get(cards().doc(id));
    if (!snap.exists) throw new DomainError("not_found", "Carte introuvable", 404);
    const card = fromDoc(snap.id, snap.data()!);
    if (card.stamps < 1) throw new DomainError("nothing_to_correct", "Aucun tampon en cours à retirer.", 409);
    const now = new Date().toISOString();
    const updated: LoyaltyCard = {
      ...card,
      stamps: card.stamps - 1,
      totalVisits: Math.max(0, card.totalVisits - 1),
      updatedAt: now,
      history: appendHistory(card.history, { at: now, type: "correction", by, note: reason }),
    };
    const { id: _id, ...doc } = updated;
    tx.set(cards().doc(id), doc);
    return updated;
  });
}

export async function setReminderOptIn(id: string, optIn: boolean): Promise<LoyaltyCard> {
  const card = await requireCard(id);
  const now = new Date().toISOString();
  await cards().doc(id).update({ reminderOptIn: optIn, updatedAt: now });
  return { ...card, reminderOptIn: optIn, updatedAt: now };
}

/** Liste pour l'admin, avec recherche simple (nom, e-mail, téléphone, code). Volume attendu : quelques centaines de cartes. */
export async function listCards(q?: string): Promise<LoyaltyCard[]> {
  const snap = await cards().orderBy("updatedAt", "desc").limit(500).get();
  const all = snap.docs.map((d) => fromDoc(d.id, d.data()));
  const needle = (q ?? "").trim().toLowerCase();
  if (!needle) return all.slice(0, 100);
  const digits = needle.replace(/\D/g, "");
  return all.filter(
    (c) =>
      c.name.toLowerCase().includes(needle) ||
      c.email.includes(needle) ||
      c.referralCode.toLowerCase() === needle ||
      (digits.length >= 4 && (c.phone ?? "").replace(/\D/g, "").includes(digits.replace(/^0/, ""))),
  );
}

/** Cartes à relancer maintenant (une relance par absence). */
export async function cardsDueForReminder(now: Date, weeks: number): Promise<LoyaltyCard[]> {
  const cutoff = new Date(now.getTime() - weeks * 7 * 86_400_000).toISOString();
  const snap = await cards().where("lastVisitAt", "<", cutoff).limit(300).get();
  return snap.docs.map((d) => fromDoc(d.id, d.data())).filter((c) => dueForReminder(c, now, weeks));
}

export async function markReminded(id: string, at: string): Promise<void> {
  const card = await requireCard(id);
  await cards().doc(id).update({ lastReminderAt: at, history: appendHistory(card.history, { at, type: "reminder", by: "system" }) });
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function toView(card: LoyaltyCard, s: LoyaltySettings): LoyaltyCardView {
  return {
    id: card.id,
    firstName: firstName(card.name),
    stamps: card.stamps,
    stampsForReward: s.stampsForReward,
    rewardLabel: s.rewardLabel,
    rewardsAvailable: card.rewardsAvailable,
    rewardsUsed: card.rewardsUsed,
    totalVisits: card.totalVisits,
    ...(s.referralEnabled ? { referralCode: card.referralCode } : {}),
    reminderOptIn: card.reminderOptIn,
    reminderWeeks: s.reminderWeeks,
    history: card.history.filter((h) => h.type !== "correction").slice(-20).map(({ at, type }) => ({ at, type })),
  };
}
