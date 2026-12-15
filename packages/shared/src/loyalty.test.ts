import { describe, expect, it } from "vitest";
import { addStamps, appendHistory, dueForReminder, LOYALTY_HISTORY_MAX, loyaltySignupSchema, tooSoon } from "./loyalty.js";

describe("addStamps", () => {
  it("ajoute un tampon sans atteindre le seuil", () => {
    expect(addStamps({ stamps: 3, rewardsAvailable: 0 }, 1, 10)).toEqual({ stamps: 4, rewardsAvailable: 0, unlocked: 0 });
  });
  it("le 10e tampon débloque une récompense et remet la carte à zéro", () => {
    expect(addStamps({ stamps: 9, rewardsAvailable: 0 }, 1, 10)).toEqual({ stamps: 0, rewardsAvailable: 1, unlocked: 1 });
  });
  it("un bonus qui dépasse le seuil garde le reste", () => {
    expect(addStamps({ stamps: 9, rewardsAvailable: 1 }, 2, 10)).toEqual({ stamps: 1, rewardsAvailable: 2, unlocked: 1 });
  });
  it("refuse un nombre négatif ou un seuil nul", () => {
    expect(() => addStamps({ stamps: 0, rewardsAvailable: 0 }, -1, 10)).toThrow();
    expect(() => addStamps({ stamps: 0, rewardsAvailable: 0 }, 1, 0)).toThrow();
  });
});

describe("tooSoon", () => {
  const now = new Date("2026-12-15T15:00:00Z");
  it("bloque un second tampon 10 minutes après le premier", () => {
    expect(tooSoon("2026-12-15T14:50:00Z", now, 60)).toBe(true);
  });
  it("laisse passer après le délai, ou sans visite précédente, ou délai nul", () => {
    expect(tooSoon("2026-12-15T13:59:00Z", now, 60)).toBe(false);
    expect(tooSoon(undefined, now, 60)).toBe(false);
    expect(tooSoon("2026-12-15T14:59:00Z", now, 0)).toBe(false);
  });
});

describe("dueForReminder", () => {
  const now = new Date("2026-12-15T10:00:00Z");
  const base = { reminderOptIn: true, lastVisitAt: "2026-11-10T15:00:00Z" }; // 5 semaines
  it("relance un client absent depuis plus de 4 semaines", () => {
    expect(dueForReminder(base, now, 4)).toBe(true);
  });
  it("pas avant 4 semaines", () => {
    expect(dueForReminder({ ...base, lastVisitAt: "2026-11-20T15:00:00Z" }, now, 4)).toBe(false);
  });
  it("une seule relance par absence", () => {
    expect(dueForReminder({ ...base, lastReminderAt: "2026-12-09T09:00:00Z" }, now, 4)).toBe(false);
  });
  it("revenu après une relance : nouvelle relance possible à la prochaine absence", () => {
    expect(dueForReminder({ ...base, lastReminderAt: "2026-11-01T09:00:00Z" }, now, 4)).toBe(true);
  });
  it("jamais sans accord ni sans visite", () => {
    expect(dueForReminder({ ...base, reminderOptIn: false }, now, 4)).toBe(false);
    expect(dueForReminder({ reminderOptIn: true }, now, 4)).toBe(false);
  });
});

describe("appendHistory", () => {
  it("garde les derniers événements seulement", () => {
    const h = Array.from({ length: LOYALTY_HISTORY_MAX }, (_, i) => ({ at: String(i), type: "stamp" as const, by: "system" as const }));
    const out = appendHistory(h, { at: "new", type: "reward_used", by: "system" });
    expect(out).toHaveLength(LOYALTY_HISTORY_MAX);
    expect(out.at(-1)?.at).toBe("new");
    expect(out[0]?.at).toBe("1");
  });
});

describe("loyaltySignupSchema", () => {
  it("met le code de parrainage en majuscules et refuse un code mal formé", () => {
    const ok = loyaltySignupSchema.parse({ name: "Sara", email: "sara@example.com", ref: "k7m2qx" });
    expect(ok.ref).toBe("K7M2QX");
    expect(ok.reminderOptIn).toBe(false);
    expect(() => loyaltySignupSchema.parse({ name: "Sara", email: "sara@example.com", ref: "K7M2Q0" })).toThrow();
  });
});
