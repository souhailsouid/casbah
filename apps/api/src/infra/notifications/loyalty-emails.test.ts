import { describe, expect, it } from "vitest";
import { DEFAULT_LOYALTY, type LoyaltyCard } from "@casbah/shared";
import { buildLoyaltyEmail, type LoyaltyEmailKind } from "./loyalty-emails.js";

const KINDS: LoyaltyEmailKind[] = ["card.created", "card.resent", "reward.unlocked", "referral.bonus", "reminder"];
const card = (locale: "fr" | "en" | "ar") => ({ id: "c1", name: "Lina Essai", email: "l@example.com", locale, stamps: 3, rewardsAvailable: 0, referralCode: "ABC" }) as unknown as LoyaltyCard;
const texte = (locale: "fr" | "en" | "ar", kind: LoyaltyEmailKind) => {
  const m = buildLoyaltyEmail(kind, card(locale), DEFAULT_LOYALTY);
  return [m.subject, m.title, ...m.lines, m.cta?.label, m.secondary?.label].join(" ");
};

describe("e-mails de fidélité", () => {
  it.each(KINDS)("%s : écrit dans la langue de la carte", (kind) => {
    expect(texte("ar", kind)).toMatch(/[\u0600-\u06FF]/);
    expect(texte("en", kind)).not.toMatch(/carte|récompense|votre|vous|tampon|offerte/i);
    expect(texte("fr", kind)).toMatch(/votre|vous/i);
  });
});
