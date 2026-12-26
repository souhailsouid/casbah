import { describe, expect, it } from "vitest";
import { GROUP_REPLY_ACTIONS, groupReplyDraft, groupWhatsappUrl } from "./groupes.js";
import { createGroupRequestSchema, groupReplySchema, parseContact } from "./schemas.js";

const base = { type: "evjf", persons: 10, repas: true, name: "Lina Test", phone: "+33612345678", idempotencyKey: "2f1c1f1e-6d0a-4c3b-9a55-0d3f7f1f2a11" };

describe("demande de devis groupes", () => {
  it("reconnaît un téléphone ou un e-mail dans le même champ", () => {
    expect(parseContact("06 12 34 56 78")).toEqual({ phone: "+33612345678" });
    expect(parseContact(" Lina@Example.com ")).toEqual({ email: "Lina@Example.com" });
  });
  it("refuse un contact inutilisable", () => {
    for (const c of ["bonjour", "06 12", "lina@", "lina@example"]) expect(parseContact(c)).toBeNull();
  });
  it("accepte une demande sans date ni moment", () => {
    expect(createGroupRequestSchema.safeParse(base).success).toBe(true);
  });
  it("exige un téléphone, l'e-mail reste facultatif", () => {
    const { phone: _p, ...sans } = base;
    expect(createGroupRequestSchema.safeParse({ ...sans, email: "lina@example.com" }).success).toBe(false);
    expect(createGroupRequestSchema.safeParse({ ...base, email: "lina@example.com", whatsappOptIn: true }).success).toBe(true);
    expect(createGroupRequestSchema.safeParse({ ...base, email: "lina@" }).success).toBe(false);
  });
  it("accepte encore l'ancien champ unique", () => {
    const { phone: _p, ...sans } = base;
    expect(createGroupRequestSchema.safeParse({ ...sans, contact: "lina@example.com" }).success).toBe(true);
  });
  it("ne propose pas WhatsApp si le client l'a refusé", () => {
    expect(groupWhatsappUrl({ phone: "+33612345678", whatsappOptIn: true }, "a b")).toBe("https://wa.me/33612345678?text=a%20b");
    expect(groupWhatsappUrl({ phone: "+33612345678", whatsappOptIn: false }, "a")).toBeNull();
    expect(groupWhatsappUrl({}, "a")).toBeNull();
  });
  it("prépare chaque réponse dans la langue du client", () => {
    const g = { name: "Lina", persons: 10, repas: true, date: "2027-01-16" };
    for (const a of GROUP_REPLY_ACTIONS) {
      expect(groupReplyDraft(a, { ...g, locale: "fr" }).text).toContain("samedi 16 janvier 2027");
      expect(groupReplyDraft(a, { ...g, locale: "en" }).text).toContain("16 January 2027");
      expect(groupReplyDraft(a, { ...g, locale: "ar" }).text).toMatch(/[\u0600-\u06FF].*2027/);
    }
  });
  it("refuse un devis dont le prix n'est pas rempli", () => {
    const d = groupReplyDraft("quoted", { name: "Lina", persons: 10, repas: true, locale: "fr" });
    const r = { action: "quoted", channel: "email", ...d };
    expect(groupReplySchema.safeParse(r).success).toBe(false);
    expect(groupReplySchema.safeParse({ ...r, text: d.text.replace("[PRIX]", "650") }).success).toBe(true);
    expect(groupReplySchema.safeParse({ action: "confirmed", channel: "phone" }).success).toBe(true);
  });
  it("refuse moins de 8 personnes, une date impossible ou un contact illisible", () => {
    expect(createGroupRequestSchema.safeParse({ ...base, persons: 7 }).success).toBe(false);
    expect(createGroupRequestSchema.safeParse({ ...base, date: "2027-02-31" }).success).toBe(false);
    expect(createGroupRequestSchema.safeParse({ ...base, contact: "bonjour" }).success).toBe(false);
  });
});
