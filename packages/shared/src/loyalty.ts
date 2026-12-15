import { z } from "zod";
import type { Actor, Locale } from "./types.js";

/**
 * Carte de fidélité La Casbah.
 * - Le personnel ajoute les tampons (jamais le client seul).
 * - Récompense et seuil réglés par le marchand dans /admin/reglages.
 * - Relance par e-mail des clients absents depuis N semaines (s'ils l'ont accepté).
 * - Parrainage : à la première visite du filleul, le filleul et le parrain gagnent chacun un tampon.
 */

export interface LoyaltySettings {
  /** Programme visible sur le site et inscriptions ouvertes. */
  enabled: boolean;
  /** Nombre de tampons pour une récompense. */
  stampsForReward: number;
  /** Texte de la récompense, affiché au client (« Une entrée aux bains offerte »). */
  rewardLabel: string;
  /** Relance des clients absents. */
  reminderEnabled: boolean;
  reminderWeeks: number;
  /** Parrainage. */
  referralEnabled: boolean;
  /** Garde-fou contre le double tampon : délai minimal entre deux tampons sur la même carte. */
  minMinutesBetweenStamps: number;
}

export const DEFAULT_LOYALTY: LoyaltySettings = {
  enabled: false,
  stampsForReward: 10,
  rewardLabel: "Une prestation offerte",
  reminderEnabled: true,
  reminderWeeks: 4,
  referralEnabled: true,
  minMinutesBetweenStamps: 60,
};

export type LoyaltyEventType =
  | "signup"
  | "stamp"
  | "referral_bonus"
  | "reward_unlocked"
  | "reward_used"
  | "correction"
  | "reminder";

export interface LoyaltyEvent {
  at: string; // ISO
  type: LoyaltyEventType;
  by: Actor;
  note?: string;
}

export interface LoyaltyCard {
  id: string;
  name: string;
  /** En minuscules. Une carte par e-mail. */
  email: string;
  phone?: string;
  locale: Locale;
  /** Tampons en cours (repart de 0 à chaque récompense). */
  stamps: number;
  rewardsAvailable: number;
  rewardsUsed: number;
  /** Visites tamponnées depuis l'inscription (hors bonus de parrainage). */
  totalVisits: number;
  /** Code court du lien de parrainage. */
  referralCode: string;
  /** Carte du parrain, si inscrit par un lien de parrainage. */
  referredBy?: string;
  referralBonusGiven?: boolean;
  /** Accord du client pour recevoir la relance. */
  reminderOptIn: boolean;
  lastVisitAt?: string;
  lastReminderAt?: string;
  source: "web" | "admin";
  createdAt: string;
  updatedAt: string;
  /** Derniers événements (plafonné, voir HISTORY_MAX). */
  history: LoyaltyEvent[];
}

export const LOYALTY_HISTORY_MAX = 100;

/** Alphabet du code de parrainage : sans 0/O, 1/I/L pour être dicté sans erreur. */
export const REFERRAL_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const REFERRAL_CODE_LENGTH = 6;

/**
 * Ajoute `n` tampons et convertit chaque palier complet en récompense.
 * Pure : renvoie le nouvel état et le nombre de récompenses débloquées.
 */
export function addStamps(state: { stamps: number; rewardsAvailable: number }, n: number, threshold: number): { stamps: number; rewardsAvailable: number; unlocked: number } {
  if (!Number.isInteger(n) || n < 0) throw new Error("n doit être un entier positif");
  if (!Number.isInteger(threshold) || threshold < 1) throw new Error("seuil invalide");
  const total = state.stamps + n;
  const unlocked = Math.floor(total / threshold);
  return { stamps: total % threshold, rewardsAvailable: state.rewardsAvailable + unlocked, unlocked };
}

/** Un nouveau tampon est-il trop proche du précédent ? */
export function tooSoon(lastVisitAt: string | undefined, now: Date, minMinutes: number): boolean {
  if (!lastVisitAt || minMinutes <= 0) return false;
  return now.getTime() - new Date(lastVisitAt).getTime() < minMinutes * 60_000;
}

/**
 * La carte doit-elle recevoir une relance ? Une seule relance par absence :
 * pas de nouvelle relance tant que le client n'est pas revenu depuis la précédente.
 */
export function dueForReminder(card: Pick<LoyaltyCard, "reminderOptIn" | "lastVisitAt" | "lastReminderAt">, now: Date, weeks: number): boolean {
  if (!card.reminderOptIn || !card.lastVisitAt) return false;
  const last = new Date(card.lastVisitAt).getTime();
  if (now.getTime() - last < weeks * 7 * 86_400_000) return false;
  return !card.lastReminderAt || new Date(card.lastReminderAt).getTime() < last;
}

export function appendHistory(history: LoyaltyEvent[], ...events: LoyaltyEvent[]): LoyaltyEvent[] {
  return [...history, ...events].slice(-LOYALTY_HISTORY_MAX);
}

/** Vue publique d'une carte (page du client) : rien que le client ne connaisse déjà. */
export interface LoyaltyCardView {
  id: string;
  firstName: string;
  stamps: number;
  stampsForReward: number;
  rewardLabel: string;
  rewardsAvailable: number;
  rewardsUsed: number;
  totalVisits: number;
  referralCode?: string;
  reminderOptIn: boolean;
  reminderWeeks: number;
  history: { at: string; type: LoyaltyEventType }[];
}

export const loyaltySignupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().regex(/^\+[1-9]\d{6,14}$/, "Téléphone au format international attendu (+33…)").optional(),
  locale: z.enum(["fr", "en", "ar"]).default("fr"),
  reminderOptIn: z.boolean().default(false),
  /** Code de parrainage (lien ?parrain=…). */
  ref: z.string().trim().toUpperCase().regex(/^[2-9A-Z]{6}$/).optional(),
  /** Pot de miel. */
  website: z.string().max(0).optional(),
});
export type LoyaltySignupInput = z.infer<typeof loyaltySignupSchema>;

export const loyaltySettingsSchema = z.object({
  enabled: z.boolean(),
  stampsForReward: z.number().int().min(2).max(50),
  rewardLabel: z.string().trim().min(3).max(120),
  reminderEnabled: z.boolean(),
  reminderWeeks: z.number().int().min(1).max(52),
  referralEnabled: z.boolean(),
  minMinutesBetweenStamps: z.number().int().min(0).max(24 * 60),
});

export const loyaltyStampSchema = z.object({ force: z.boolean().default(false) });
export const loyaltyCorrectionSchema = z.object({ reason: z.string().trim().min(3).max(200) });
export const loyaltyReminderPrefSchema = z.object({ optIn: z.boolean() });
export const loyaltySearchSchema = z.object({ q: z.string().trim().max(80).optional() });
