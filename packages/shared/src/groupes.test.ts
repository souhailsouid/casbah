import { describe, expect, it } from "vitest";
import { createGroupRequestSchema, parseContact } from "./schemas.js";

const base = { type: "evjf", persons: 10, repas: true, name: "Lina Test", contact: "06 12 34 56 78", idempotencyKey: "2f1c1f1e-6d0a-4c3b-9a55-0d3f7f1f2a11" };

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
  it("refuse moins de 8 personnes, une date impossible ou un contact illisible", () => {
    expect(createGroupRequestSchema.safeParse({ ...base, persons: 7 }).success).toBe(false);
    expect(createGroupRequestSchema.safeParse({ ...base, date: "2027-02-31" }).success).toBe(false);
    expect(createGroupRequestSchema.safeParse({ ...base, contact: "bonjour" }).success).toBe(false);
  });
});
