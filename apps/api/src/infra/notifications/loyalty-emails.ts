import { COLLECTIONS, RESTAURANT_ID, type LoyaltyCard, type LoyaltySettings } from "@casbah/shared";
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

export function buildLoyaltyEmail(kind: LoyaltyEmailKind, card: LoyaltyCard, s: LoyaltySettings, extra: { friendName?: string } = {}): Message["email"] {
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
    const res = await sendEmail({ to: card.email, message, locale: "fr", replyTo: restaurant.notifyEmail });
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
