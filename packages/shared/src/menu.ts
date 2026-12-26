/**
 * LA CARTE DU RESTAURANT — valeurs par défaut.
 *
 * Le marchand modifie sa carte dans l'admin (« Carte ») ; elle est alors enregistrée dans `restaurants/la-casbah.menu`
 * et remplace entièrement ce qui suit. Source : menu imprimé « Voyage des saveurs d'Orient » (version décembre 2026).
 */

export interface MenuItem {
  nom: string;
  /** Prix en euros (15.9 = 15,90 €). */
  prix: number;
  /** Description ou précision, affichée en italique après le nom (« 3 pièces », « verre »). Vide = rien. */
  note: string;
  /** Plat présenté dans la sélection de la page d'accueil. */
  accueil: boolean;
}

export interface MenuSection {
  id: string;
  titre: string;
  sousTitre: string;
  items: MenuItem[];
}

export interface MenuFormule {
  titre: string;
  detail: string;
  prix: number;
  /** Ligne de supplément dans la carte complète. */
  supplement: string;
  /** Ligne de supplément sur la page d'accueil (plus courte). */
  supplementAccueil: string;
}

export interface Menu {
  formule: MenuFormule;
  sections: MenuSection[];
}

const plat = (nom: string, prix: number, note = "", accueil = false): MenuItem => ({ nom, prix, note, accueil });

export const DEFAULT_MENU: Menu = {
  formule: {
    titre: "FORMULE DÉJEUNER · LUN – VEN",
    detail: "Plat au choix + café ou thé gourmand",
    prix: 18.9,
    supplement: "Supplément de 2,00 € pour les plats à base d'agneau",
    supplementAccueil: "Plats à base d'agneau + 2 euros",
  },
  sections: [
    {
      id: "brochettes",
      titre: "NOS ASSIETTES DE BROCHETTES",
      sousTitre: "servies avec slata méchouia, salade tunisienne et au choix frites ou riz",
      items: [
        plat("Assiette de brochettes de poulet marinés", 15.9),
        plat("Assiette merguez", 15.9),
        plat("Assiette côtelette d'agneau", 19.9),
        plat("Assiette de brochettes kefta", 16.9),
        plat("Assiette mixte", 21.9, "", true),
      ],
    },
    {
      id: "specialites",
      titre: "NOS SPÉCIALITÉS",
      sousTitre: "",
      items: [
        plat("Tagine d'agneau aux pruneaux et amandes", 19.9, "", true),
        plat("Tagine poulet", 15.9, "", true),
        plat("Tagine kefta", 16.9, "", true),
        plat("Tagine végétarien", 14.9, "", true),
      ],
    },
    {
      id: "couscous",
      titre: "COUSCOUS",
      sousTitre: "uniquement le vendredi",
      items: [plat("Couscous royal", 19.9, "", true), plat("Couscous végétarien", 14.9)],
    },
    {
      id: "entrees-froides",
      titre: "ENTRÉES FROIDES",
      sousTitre: "",
      items: [plat("Slata méchouia", 4.9), plat("Salade tunisienne", 4.9)],
    },
    {
      id: "entrees-chaudes",
      titre: "ENTRÉES CHAUDES",
      sousTitre: "",
      items: [plat("Chorba de Mima", 5.9), plat("Brick tunisienne", 5.9), plat("Brick cigare", 5.9, "3 pièces")],
    },
    {
      id: "desserts",
      titre: "DESSERTS",
      sousTitre: "",
      items: [plat("Assortiment de 2 pâtisseries orientales", 3), plat("Café ou thé gourmand", 4.9, "café ou thé avec assortiment de 3 pâtisseries", true)],
    },
    {
      id: "boissons",
      titre: "BOISSONS",
      sousTitre: "",
      items: [
        plat("Eau plate", 2, "50 cl"),
        plat("Eau gazeuse", 2.5, "50 cl"),
        plat("Citronnade maison", 2.9, "verre"),
        plat("Thé à la menthe", 1, "verre"),
        plat("Café", 2, "expresso ou allongé"),
      ],
    },
  ],
};

/** Carte enregistrée par le marchand, sinon la carte par défaut. */
export function resolveMenu(saved?: Menu | null): Menu {
  if (!saved?.sections?.length) return DEFAULT_MENU;
  return { formule: { ...DEFAULT_MENU.formule, ...saved.formule }, sections: saved.sections };
}

/** Prix saisi à la française (« 15,90 », « 15.9 », « 15,90 € ») → nombre, ou null si illisible. */
export function parsePrix(raw: string): number | null {
  const s = raw.replace(/[\s€]/g, "").replace(",", ".");
  return /^\d{1,3}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
}

/** Ordre des rubriques dans la sélection de l'accueil : les spécialités d'abord, puis l'ordre de la carte. */
const ACCUEIL_ORDRE = ["specialites", "couscous", "brochettes"];

/** Plats cochés « accueil », avec leur rubrique. */
export function selectionAccueil(menu: Menu): { item: MenuItem; section: MenuSection }[] {
  const rang = (id: string) => (ACCUEIL_ORDRE.includes(id) ? ACCUEIL_ORDRE.indexOf(id) : ACCUEIL_ORDRE.length);
  return [...menu.sections]
    .sort((a, b) => rang(a.id) - rang(b.id))
    .flatMap((section) => section.items.filter((i) => i.accueil).map((item) => ({ item, section })));
}
