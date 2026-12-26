import { describe, expect, it } from "vitest";
import { DEFAULT_MENU, parsePrix, resolveMenu, selectionAccueil } from "./menu.js";
import { menuSchema } from "./schemas.js";

describe("carte du restaurant", () => {
  it("accepte la carte par défaut", () => {
    expect(menuSchema.parse(DEFAULT_MENU)).toEqual(DEFAULT_MENU);
  });
  it("garde la carte par défaut tant que rien n'est enregistré", () => {
    expect(resolveMenu(undefined)).toBe(DEFAULT_MENU);
  });
  it("lit les prix à la française et refuse le reste", () => {
    expect([parsePrix("15,90"), parsePrix("15.9"), parsePrix("3 €")]).toEqual([15.9, 15.9, 3]);
    expect([parsePrix(""), parsePrix("abc"), parsePrix("-2"), parsePrix("1,234")]).toEqual([null, null, null, null]);
  });
  it("refuse un plat sans nom", () => {
    const m = structuredClone(DEFAULT_MENU);
    m.sections[0]!.items[0]!.nom = " ";
    expect(menuSchema.safeParse(m).success).toBe(false);
  });
  it("met les spécialités en tête de la sélection d'accueil", () => {
    expect(selectionAccueil(DEFAULT_MENU).map((x) => x.item.nom)).toEqual([
      "Tagine d'agneau aux pruneaux et amandes",
      "Tagine poulet",
      "Tagine kefta",
      "Tagine végétarien",
      "Couscous royal",
      "Assiette mixte",
      "Café ou thé gourmand",
    ]);
  });
});
