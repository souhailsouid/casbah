import type { Espace, ForfaitId, Offer, RestaurantSettings } from "./types.js";

/** Identifiant du seul établissement pour l'instant (multi-établissements = V2). */
export const RESTAURANT_ID = "la-casbah";

export const FORFAIT_IDS: ForfaitId[] = ["entree", "rituel", "evasion"];
export const OFFER_MIN_FEATURES = 2;
export const OFFER_MAX_FEATURES = 4;

/** Offres par défaut : utilisées tant que le marchand n'a rien modifié dans ses réglages. */
export const DEFAULT_OFFERS: Offer[] = [
  {
    id: "entree",
    titre: "L'Entrée aux Bains",
    description: "Les bains en accès libre",
    prix: 29,
    duree: "2H",
    inclus: ["Hammam, sauna & bain froid", "Accès libre 2 heures", "Thé à la menthe offert"],
  },
  {
    id: "rituel",
    titre: "Le Rituel Signature",
    description: "Les bains, le gommage et le massage",
    prix: 65,
    duree: "2H30",
    inclus: ["Les Bains au complet", "Accès 2 heures", "Gommage au gant kessa", "20 min de massage"],
  },
  {
    id: "evasion",
    titre: "L'Évasion Complète",
    description: "Le rituel, puis la table",
    prix: 80,
    duree: "3H",
    inclus: ["Le Rituel Signature", "Formule au restaurant", "Thé & pâtisserie orientale"],
  },
];

/** Complète une liste d'offres enregistrée (éventuellement absente ou partielle) avec les offres par défaut. */
export function resolveOffers(saved?: Offer[] | null): Offer[] {
  return DEFAULT_OFFERS.map((def) => {
    const s = saved?.find((o) => o.id === def.id);
    return s ? { ...def, ...s, inclus: s.inclus?.length ? s.inclus : def.inclus } : def;
  });
}

const DUREES_MIN: Record<ForfaitId, number> = { entree: 120, rituel: 150, evasion: 180 };

/** Valeurs par défaut (nom, prix, durée pour l'agenda). Le prix et le nom réellement appliqués viennent des offres de l'établissement. */
export const FORFAITS = Object.fromEntries(
  DEFAULT_OFFERS.map((o) => [o.id, { nom: o.titre, prix: o.prix, dureeMin: DUREES_MIN[o.id] }]),
) as Record<ForfaitId, { nom: string; prix: number; dureeMin: number }>;

export const ESPACES: Espace[] = ["femmes", "hommes"];

/** Acompte par personne (V2 : encaissé via Stripe ; V1 : affiché, réglé sur place). */
export const ACOMPTE_PAR_PERSONNE = 10;

/** Réglages par défaut, copiés dans Firestore à la création de l'établissement. */
export const DEFAULT_SETTINGS: RestaurantSettings = {
  timezone: "Europe/Paris",
  slotMinutes: 60,
  bookingHorizonDays: 30,
  cancelDeadlineHours: 24,
  maxPersonsPerBooking: 7,
  capacityPerSlot: { femmes: 12, hommes: 12 },
  hours: {
    // jour de la semaine : 0 = dimanche … 6 = samedi ; [ouverture, dernier créneau] en heures décimales
    femmes: { default: [9, 13], byDay: { 2: [10, 20] } },
    hommes: { default: [15, 20], byDay: {}, closedDays: [2] },
  },
  closedDates: [],
};

export const COLLECTIONS = {
  RESTAURANTS: "restaurants",
  PROFILES: "profiles",
  reservations: (restaurantId: string) => `restaurants/${restaurantId}/reservations`,
  notifications: (restaurantId: string) => `restaurants/${restaurantId}/notifications`,
  slots: (restaurantId: string) => `restaurants/${restaurantId}/slots`,
  /** Demandes de devis groupes / CSE. */
  groupRequests: (restaurantId: string) => `restaurants/${restaurantId}/groupRequests`,
  loyaltyCards: (restaurantId: string) => `restaurants/${restaurantId}/loyaltyCards`,
  /** Index d'unicité : sha256(e-mail) → carte. */
  loyaltyEmails: (restaurantId: string) => `restaurants/${restaurantId}/loyaltyEmails`,
  /** Index des codes de parrainage : code → carte. */
  loyaltyCodes: (restaurantId: string) => `restaurants/${restaurantId}/loyaltyCodes`,
  /** Journal des e-mails de fidélité. */
  loyaltyNotifications: (restaurantId: string) => `restaurants/${restaurantId}/loyaltyNotifications`,
} as const;
