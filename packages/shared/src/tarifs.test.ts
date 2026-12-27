import { describe, expect, it } from "vitest";
import { restaurantUpdateSchema, tarifsSchema } from "./schemas.js";
import { DEFAULT_TARIFS, rangeesFormules, resolveTarifs, tarifsVisibles, type Tarifs } from "./tarifs.js";

const EXEMPLE: Tarifs = {
  formules: [{ nom: "Formule 1", prix: 12.5, detail: "Détail", note: "Note" }],
  rubriques: [{ id: "a", titre: "Soins", lignes: [{ nom: "Corps", prix: null, des: false }, { nom: "Soin", prix: 9, des: true }] }],
};

describe("tarifs et formules", () => {
  it("garde tous les champs dans la mise à jour admin", () => {
    expect(tarifsSchema.parse(EXEMPLE)).toEqual(EXEMPLE);
    expect(restaurantUpdateSchema.parse({ tarifs: EXEMPLE }).tarifs).toEqual(EXEMPLE);
  });
  it("affiche l'exemple tant que rien n'est enregistré, et rien si la grille est vidée", () => {
    expect(resolveTarifs(undefined)).toBe(DEFAULT_TARIFS);
    expect(tarifsSchema.parse(DEFAULT_TARIFS)).toEqual(DEFAULT_TARIFS);
    expect(tarifsVisibles(resolveTarifs(EXEMPLE))).toBe(true);
    expect(tarifsVisibles({ formules: [], rubriques: [] })).toBe(false);
    const vide = { formules: [], rubriques: [] };
    expect(tarifsSchema.parse(vide)).toEqual(vide);
    expect(resolveTarifs(vide)).toEqual(vide);
  });
  it("refuse une ligne sans nom ou un prix négatif", () => {
    const avec = (ligne: object) => ({ formules: [], rubriques: [{ id: "a", titre: "A", lignes: [ligne] }] });
    expect(tarifsSchema.safeParse(avec({ nom: " ", prix: 5, des: false })).success).toBe(false);
    expect(tarifsSchema.safeParse(avec({ nom: "Barbe", prix: -5, des: false })).success).toBe(false);
    expect(tarifsSchema.safeParse(avec({ nom: "Barbe", prix: null, des: false })).success).toBe(true);
  });
  it("remplit toujours des rangées entières", () => {
    expect(rangeesFormules(5)).toEqual([3, 3, 2, 2, 2]);
    for (let n = 1; n <= 12; n++) expect(rangeesFormules(n).reduce((a, b) => a + b, 0) % 6).toBe(0);
  });
});
