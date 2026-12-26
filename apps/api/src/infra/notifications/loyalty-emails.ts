import { COLLECTIONS, RESTAURANT_ID, type Locale, type LoyaltyCard, type LoyaltySettings } from "@casbah/shared";
import { config } from "../../config.js";
import { getDb } from "../firestore/client.js";
import { getRestaurant } from "../../domain/restaurant.js";
import { firstName } from "../../domain/loyalty.js";
import { loyaltyTokenFor } from "../../domain/tokens.js";
import { sendEmail } from "./email.js";
import type { Message } from "./templates.js";

export type LoyaltyEmailKind = "card.created" | "card.resent" | "reward.unlocked" | "referral.bonus" | "reminder";

export function cardUrl(card: Pick<LoyaltyCard, "id">): string {
  return `${config.webUrl}/fidelite?c=${encodeURIComponent(card.id)}&t=${encodeURIComponent(loyaltyTokenFor(card.id))}`;
}

export function referralUrl(code: string): string {
  return `${config.webUrl}/fidelite?parrain=${encodeURIComponent(code)}`;
}

const restant = (card: LoyaltyCard, s: LoyaltySettings) => s.stampsForReward - card.stamps;

/** Récompenses proposées par défaut. Un libellé écrit par l'établissement est affiché tel quel. */
const REWARDS: Record<string, { en: string; ar: string }> = {
  "Un rituel signature offert": { en: "A free Signature Ritual", ar: "طقس مميّز مجاني" },
  "Une prestation offerte": { en: "A free treatment", ar: "خدمة مجانية" },
  "Une entrée aux bains offerte": { en: "A free baths entry", ar: "دخول مجاني إلى الحمّامات" },
};

function buildTranslated(locale: Exclude<Locale, "fr">, kind: LoyaltyEmailKind, card: LoyaltyCard, s: LoyaltySettings, extra: { friendName?: string }): Message["email"] {
  const en = locale === "en";
  const prenom = firstName(card.name);
  const url = cardUrl(card);
  const reward = REWARDS[s.rewardLabel.trim()]?.[locale] ?? s.rewardLabel;
  const n = s.stampsForReward;
  const left = restant(card, s);
  const open = { label: en ? "Open my card" : "فتح بطاقتي", url };
  const waiting = en ? `Your reward is waiting for you: ${reward}.` : `مكافأتكم في انتظاركم: ${reward}.`;
  const progress = en ? `Current stamps: ${card.stamps} out of ${n}.` : `الأختام الحالية: ${card.stamps} من ${n}.`;
  switch (kind) {
    case "card.created":
      return {
        subject: en ? "Your La Casbah loyalty card" : "بطاقة الوفاء الخاصة بكم في La Casbah",
        title: en ? `Welcome, ${prenom}` : `أهلًا ${prenom}`,
        lines: [
          en ? "Your card is ready. On each visit, show its QR code at reception and we add a stamp." : "بطاقتكم جاهزة. عند كل زيارة أظهروا رمز QR في الاستقبال ونضيف ختمًا.",
          en ? `After ${n} stamps: ${reward}.` : `عند ${n} أختام: ${reward}.`,
          en ? "Keep this link: add the page to your phone's home screen to have it at hand." : "احتفظوا بهذا الرابط: أضيفوا الصفحة إلى الشاشة الرئيسية لهاتفكم.",
          ...(s.referralEnabled
            ? [en ? `Share La Casbah: with your link ${referralUrl(card.referralCode)}, you and your friend each earn a stamp on their first visit.` : `عرّفوا أصدقاءكم على La Casbah: عبر رابطكم ${referralUrl(card.referralCode)} تكسبون أنتم وصديقكم ختمًا عند زيارته الأولى.`]
            : []),
        ],
        cta: open,
      };
    case "card.resent":
      return {
        subject: en ? "Your La Casbah loyalty card" : "بطاقة الوفاء الخاصة بكم في La Casbah",
        title: en ? `Your card, ${prenom}` : `بطاقتكم، ${prenom}`,
        lines: [en ? "You asked for your loyalty card: here it is." : "طلبتم بطاقة الوفاء: ها هي.", progress],
        cta: open,
      };
    case "reward.unlocked":
      return {
        subject: en ? "Your reward is waiting at La Casbah" : "مكافأتكم في انتظاركم في La Casbah",
        title: en ? `Well done, ${prenom}!` : `أحسنتم، ${prenom}!`,
        lines: [
          en ? `You have collected ${n} stamps. ${waiting}` : `لقد جمعتم الأختام المطلوبة (${n}). ${waiting}`,
          en ? "Show your card at reception on your next visit." : "أظهروا بطاقتكم في الاستقبال عند زيارتكم القادمة.",
        ],
        cta: open,
      };
    case "referral.bonus": {
      const friend = extra.friendName ? firstName(extra.friendName) : null;
      return {
        subject: en ? "A free stamp thanks to your referral" : "ختم مجاني بفضل دعوتكم",
        title: en ? `Thank you, ${prenom}` : `شكرًا، ${prenom}`,
        lines: [
          en ? `${friend ?? "Your friend"} came for the first time thanks to you: a stamp has been added to your card.` : `زيارة أولى بفضلكم${friend ? ` (${friend})` : ""}: أُضيف ختم إلى بطاقتكم.`,
          card.rewardsAvailable > 0 ? waiting : en ? `${left} more stamp${left > 1 ? "s" : ""} until your reward.` : `الأختام المتبقية قبل مكافأتكم: ${left}.`,
        ],
        cta: open,
      };
    }
    case "reminder":
      return {
        subject: en ? "The steam awaits you at La Casbah" : "البخار في انتظاركم في La Casbah",
        title: en ? `It has been a while, ${prenom}` : `اشتقنا إليكم، ${prenom}`,
        lines: [
          en ? `Your last visit was more than ${s.reminderWeeks} weeks ago. The hammam is warm, and so is your card:` : `مرّت على زيارتكم الأخيرة مدة تتجاوز ${s.reminderWeeks} أسابيع. الحمّام دافئ وبطاقتكم في انتظاركم:`,
          card.rewardsAvailable > 0 ? waiting : progress,
        ],
        cta: { label: en ? "Book a time slot" : "احجز موعدًا", url: `${config.webUrl}/#bains` },
        secondary: { label: en ? "Stop these reminders" : "إيقاف هذه التذكيرات", url: `${url}&rappels=non`, hint: en ? "One click is enough, your card stays active." : "نقرة واحدة تكفي، وتبقى بطاقتكم فعّالة." },
      };
  }
}

export function buildLoyaltyEmail(kind: LoyaltyEmailKind, card: LoyaltyCard, s: LoyaltySettings, extra: { friendName?: string } = {}): Message["email"] {
  if (card.locale === "en" || card.locale === "ar") return buildTranslated(card.locale, kind, card, s, extra);
  const prenom = firstName(card.name);
  const url = cardUrl(card);
  const open = { label: "Ouvrir ma carte", url };
  const parrainage = s.referralEnabled
    ? [`Faites découvrir La Casbah : avec votre lien ${referralUrl(card.referralCode)}, votre ami et vous gagnez chacun un tampon à sa première visite.`]
    : [];
  switch (kind) {
    case "card.created":
      return {
        subject: "Votre carte de fidélité La Casbah",
        title: `Bienvenue, ${prenom}`,
        lines: [
          `Votre carte est prête. À chaque visite, montrez son QR code à l'accueil : nous ajoutons un tampon.`,
          `Au bout de ${s.stampsForReward} tampons : ${s.rewardLabel.toLowerCase()}.`,
          "Gardez ce lien : ajoutez la page à l'écran d'accueil de votre téléphone pour l'avoir toujours sous la main.",
          ...parrainage,
        ],
        cta: open,
      };
    case "card.resent":
      return {
        subject: "Votre carte de fidélité La Casbah",
        title: `Votre carte, ${prenom}`,
        lines: ["Vous avez demandé votre carte de fidélité : la voici.", `Tampons en cours : ${card.stamps} sur ${s.stampsForReward}.`],
        cta: open,
      };
    case "reward.unlocked":
      return {
        subject: "Votre récompense vous attend à La Casbah",
        title: `Bravo, ${prenom} !`,
        lines: [`Vous avez réuni ${s.stampsForReward} tampons : ${s.rewardLabel.toLowerCase()} vous attend.`, "Montrez votre carte à l'accueil lors de votre prochaine visite."],
        cta: open,
      };
    case "referral.bonus":
      return {
        subject: "Un tampon offert grâce à votre parrainage",
        title: `Merci, ${prenom}`,
        lines: [
          `${extra.friendName ? firstName(extra.friendName) : "Votre ami"} est venu pour la première fois grâce à vous : un tampon a été ajouté à votre carte.`,
          card.rewardsAvailable > 0 ? `${s.rewardLabel} vous attend.` : `Encore ${restant(card, s)} tampon${restant(card, s) > 1 ? "s" : ""} avant votre récompense.`,
        ],
        cta: open,
      };
    case "reminder":
      return {
        subject: "La vapeur vous attend à La Casbah",
        title: `Ça fait un moment, ${prenom}`,
        lines: [
          `Votre dernière visite remonte à plus de ${s.reminderWeeks} semaines. Le hammam est chaud, votre carte aussi :`,
          card.rewardsAvailable > 0 ? `${s.rewardLabel} vous attend.` : `${card.stamps} tampon${card.stamps > 1 ? "s" : ""} sur ${s.stampsForReward}, encore ${restant(card, s)} avant votre récompense.`,
        ],
        cta: { label: "Réserver un créneau", url: `${config.webUrl}/#bains` },
        secondary: { label: "Ne plus recevoir ces rappels", url: `${url}&rappels=non`, hint: "Un clic suffit, votre carte reste active." },
      };
  }
}

/**
 * Envoie un e-mail de fidélité et le journalise. `id` sert d'idempotence (un même id n'est jamais renvoyé).
 * Renvoie false si l'envoi a échoué (l'erreur est journalisée).
 */
export async function sendLoyaltyEmail(kind: LoyaltyEmailKind, card: LoyaltyCard, s: LoyaltySettings, opts: { id?: string; friendName?: string } = {}): Promise<boolean> {
  const logs = getDb().collection(COLLECTIONS.loyaltyNotifications(RESTAURANT_ID));
  const id = opts.id ?? `${card.id}_${kind}_${Date.now()}`;
  const ref = logs.doc(id);
  if (opts.id && (await ref.get()).exists) return true;
  const now = new Date().toISOString();
  const message = buildLoyaltyEmail(kind, card, s, { friendName: opts.friendName });
  await ref.set({ cardId: card.id, kind, to: card.email, subject: message.subject, status: "queued", createdAt: now, updatedAt: now });
  try {
    const restaurant = await getRestaurant();
    const res = await sendEmail({ to: card.email, message, locale: card.locale ?? "fr", replyTo: restaurant.notifyEmail });
    await ref.update({ status: "sent", providerMessageId: res.id, updatedAt: new Date().toISOString() });
    return true;
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(JSON.stringify({ level: "error", service: "loyalty-email", id, kind, message: error }));
    await ref.update({ status: "failed", error, updatedAt: new Date().toISOString() });
    return false;
  }
}

/** Envoi sans bloquer la requête (inscription, tampon). */
export function sendLoyaltyEmailInBackground(...args: Parameters<typeof sendLoyaltyEmail>): void {
  void sendLoyaltyEmail(...args).catch((err) => console.error("[loyalty-email] échec inattendu", err));
}
