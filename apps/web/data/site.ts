/**
 * Contenu éditorial du site (hors carte du restaurant → voir packages/shared/src/menu.ts).
 * Les prix des bains, horaires et avis sont ceux de la maquette : à valider avec l'établissement.
 */

import { DEFAULT_OFFERS, resolveOffers, type ForfaitId, type Offer } from "@casbah/shared";

export type { ForfaitId };

/** Offre + éléments de présentation fixes (numéro, mise en avant). */
export type Forfait = Offer & { num: string; star?: boolean };

const PRESENTATION: Record<ForfaitId, { num: string; star?: boolean }> = {
  entree: { num: "N° I" },
  rituel: { num: "N° II", star: true },
  evasion: { num: "N° III" },
};

/**
 * Les 3 offres de la page d'accueil. Titre, description, prix et caractéristiques se règlent dans
 * l'interface marchand (Réglages) ; les valeurs par défaut sont dans packages/shared (DEFAULT_OFFERS).
 */
export function toForfaits(offers?: Offer[] | null): Forfait[] {
  return resolveOffers(offers).map((o) => ({ ...o, ...PRESENTATION[o.id] }));
}

export const FORFAITS_PAR_DEFAUT: Forfait[] = toForfaits(DEFAULT_OFFERS);

/** Montants de carte cadeau : le prix de chaque offre, puis l'évasion pour deux. */
export function montantsCadeau(forfaits: Forfait[]): { montant: number; id: ForfaitId; pourDeux?: boolean }[] {
  const evasion = forfaits.find((f) => f.id === "evasion")!;
  const list = [...forfaits.map((f) => ({ montant: f.prix, id: f.id })), { montant: evasion.prix * 2, id: evasion.id, pourDeux: true }];
  return list.filter((x, i) => list.findIndex((y) => y.montant === x.montant) === i);
}

export const TEMPERATURES = [
  { valeur: 50, label: "HAMMAM", detail: "Chaleur humide · 90 % d'humidité" },
  { valeur: 80, label: "SAUNA", detail: "Chaleur sèche · 10 % d'humidité" },
  { valeur: 5, label: "BAIN FROID", detail: "Fraîcheur intense · immersion" },
];

export const MARQUEE = [
  "HAMMAM 50°",
  "SAUNA 80°",
  "BAIN FROID 5°",
  "GOMMAGE AU SAVON NOIR",
  "TAJINES & GRILLADES",
  "THÉ À LA MENTHE",
];

export const ACOMPTE_PAR_PERSONNE = 10;

export const AVIS = [
  { texte: "« Le gommage, puis le tajine encore fumant… on ne trouve ça nulle part ailleurs. »", auteur: "— SARAH · AVIS GOOGLE" },
  { texte: "« Propre, chaleureux, une vraie parenthèse à vingt minutes de chez moi. »", auteur: "— KARIM · AVIS GOOGLE" },
  { texte: "« On est venues à huit pour un EVJF — hammam privatisé et la table d'à côté. Parfait. »", auteur: "— LINA · AVIS GOOGLE" },
];

export const INSTAGRAM_URL = "https://www.instagram.com/lacasbah_hammam";

export const CONTACT = {
  adresse: "[ADRESSE]",
  ville: "77680 Roissy-en-Brie",
  telephone: "[TÉLÉPHONE]",
};
