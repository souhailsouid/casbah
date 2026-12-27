/**
 * TARIFS ET FORMULES (spa, soins, salon) — grille d'exemple, affichée tant que le marchand n'a pas enregistré la sienne
 * dans l'admin (« Tarifs », `restaurants/la-casbah.tarifs`), qui la remplace alors entièrement.
 *
 * Mise en forme et prix repris d'une capture d'exemple : ce ne sont pas encore les tarifs de l'établissement.
 * Là où ils recoupent l'offre en ligne au 27 décembre 2026, c'est elle qui prime : accès 29 €, bains et gommage 40 €
 * (Rituel Signature), gommage 15 €, massage à partir de 35 €, bain froid et non jacuzzi.
 */

export interface TarifFormule {
  nom: string;
  /** Prix en euros (19.9 = 19,90 €). */
  prix: number;
  /** Ce qui est compris. */
  detail: string;
  /** Précision en petit (« 70 € avec un massage de 30 minutes »). Vide = rien. */
  note: string;
}

export interface TarifLigne {
  nom: string;
  /** Prix en euros ; null = intertitre à l'intérieur de la rubrique (« Soins du corps »). */
  prix: number | null;
  /** Affiche « dès » devant le prix. */
  des: boolean;
}

export interface TarifRubrique {
  id: string;
  titre: string;
  lignes: TarifLigne[];
}

export interface Tarifs {
  formules: TarifFormule[];
  rubriques: TarifRubrique[];
}

const l = (nom: string, prix: number, des = false): TarifLigne => ({ nom, prix, des });
const intertitre = (nom: string): TarifLigne => ({ nom, prix: null, des: false });

export const DEFAULT_TARIFS: Tarifs = {
  formules: [
    { nom: "Le Rituel Signature", prix: 40, detail: "Hammam, sauna, bain froid et gommage au gant kessa", note: "" },
    { nom: "Le Rituel + savonnage", prix: 45, detail: "Hammam, sauna, bain froid, gommage au gant kessa et savonnage", note: "" },
    { nom: "Formule 1", prix: 55, detail: "Accès spa, gommage et massage de 20 minutes", note: "70 € avec un massage de 30 minutes" },
    { nom: "Formule 2", prix: 75, detail: "Accès spa, gommage, massage de 20 minutes, manucure et pédicure", note: "" },
    { nom: "Formule 3", prix: 45, detail: "Accès spa, gommage et soin corporel (enveloppement)", note: "" },
  ],
  rubriques: [
    {
      id: "bien-etre",
      titre: "Espace bien-être",
      lignes: [
        l("Accès spa", 29),
        l("Gommage", 15),
        l("Savonnage", 10),
        intertitre("Soins du corps"),
        l("Massage, 20 minutes", 35),
        l("Massage, 30 minutes", 45),
        l("Massage, 45 minutes", 55),
        l("Enveloppement du corps", 20),
      ],
    },
    {
      id: "cryo-beaute",
      titre: "Cryothérapie et beauté",
      lignes: [
        l("Cryothérapie, la séance", 19.9),
        l("Cryothérapie, cinq séances", 80),
        intertitre("Mains et pieds"),
        l("Soin des mains", 13),
        l("Soin des pieds", 17),
        l("Mains et pieds", 25),
        intertitre("Visage et épilation"),
        l("Soin du visage", 30),
        l("Épilation visage complet", 20),
        l("Épilation, une zone du visage", 5),
        l("Sourcils, épilation et coloration", 10),
        l("Coloration des sourcils", 8),
        l("Épilation des aisselles", 10),
        l("Épilation demi-jambes", 15),
        l("Épilation des bras", 15),
      ],
    },
    {
      id: "salon",
      titre: "Le salon",
      lignes: [
        l("Coupe homme", 15),
        l("Barbe", 7),
        l("Masque visage", 10),
        l("Bougie", 5),
        l("Épilation nez et oreilles", 5),
        l("Brushing, selon la longueur", 20, true),
        l("Soin des cheveux", 10, true),
        l("Coupe enfant, moins de 10 ans", 10),
      ],
    },
  ],
};

/** Tarifs enregistrés par le marchand (même vides : la section est alors masquée), sinon la grille d'exemple. */
export function resolveTarifs(saved?: Tarifs | null): Tarifs {
  if (!saved) return DEFAULT_TARIFS;
  return { formules: saved.formules ?? [], rubriques: saved.rubriques ?? [] };
}

/** Faux quand il n'y a rien à montrer : la section et ses liens disparaissent du site. */
export function tarifsVisibles(t: Tarifs): boolean {
  return t.formules.length > 0 || t.rubriques.some((r) => r.lignes.length > 0);
}

/**
 * Largeur de chaque formule sur une grille de 6 colonnes : rangées de 3, et une première rangée de 2 quand il en reste
 * (5 → 2 + 3, 4 → 2 + 2, 7 → 2 + 2 + 3). Une formule seule prend toute la largeur.
 */
export function rangeesFormules(n: number): number[] {
  if (n === 1) return [6];
  const parDeux = n % 3 === 0 ? 0 : n % 3 === 2 ? 2 : 4;
  return Array.from({ length: n }, (_, i) => (i < parDeux ? 3 : 2));
}
