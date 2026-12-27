export type ForfaitId = "entree" | "rituel" | "evasion";
export type Espace = "femmes" | "hommes";
export type Locale = "fr" | "en" | "ar";

export type ReservationStatus = "pending" | "confirmed" | "declined" | "cancelled" | "no_show" | "completed";

export type Actor = "customer" | "system" | `admin:${string}`;

export interface ReservationHistoryEntry {
  at: string; // ISO
  from: ReservationStatus | null;
  to: ReservationStatus;
  by: Actor;
  reason?: string;
}

export interface Customer {
  name: string;
  phone: string; // E.164
  email?: string;
  whatsappOptIn: boolean;
  whatsappOptInAt?: string;
  locale: Locale;
}

export interface Reservation {
  id: string;
  restaurantId: string;
  status: ReservationStatus;
  forfait: ForfaitId;
  espace: Espace;
  persons: number;
  date: string; // YYYY-MM-DD (fuseau de l'établissement)
  hour: number; // heure décimale : 15 = 15h00, 20.5 = 20h30
  priceTotal: number;
  depositDue: number;
  customer: Customer;
  notes?: string;
  source: "web" | "admin" | "phone";
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
  decidedBy?: string;
  history: ReservationHistoryEntry[];
}

export type NotificationChannel = "whatsapp" | "email";
export type NotificationEvent =
  | "reservation.received"
  | "reservation.confirmed"
  | "reservation.declined"
  | "reservation.cancelled"
  | "reservation.reminder"
  /** Message rédigé par le marchand depuis la fiche (envoi manuel). */
  | "reservation.message";
export type NotificationStatus = "queued" | "sent" | "delivered" | "read" | "failed" | "skipped";

export interface NotificationLog {
  id: string;
  reservationId: string;
  event: NotificationEvent;
  channel: NotificationChannel;
  audience: "customer" | "merchant";
  to: string;
  template: string;
  status: NotificationStatus;
  providerMessageId?: string;
  error?: string;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

export interface OpeningHours {
  /** [première heure, dernier créneau] (heures décimales, ex. 14.5 = 14h30) */
  default: [number, number];
  byDay: Partial<Record<0 | 1 | 2 | 3 | 4 | 5 | 6, [number, number]>>;
  closedDays?: number[];
}

export interface RestaurantSettings {
  timezone: string;
  slotMinutes: number;
  bookingHorizonDays: number;
  cancelDeadlineHours: number;
  maxPersonsPerBooking: number;
  capacityPerSlot: Record<Espace, number>;
  hours: Record<Espace, OpeningHours>;
  /** Fermetures exceptionnelles, YYYY-MM-DD */
  closedDates: string[];
}

/** Offre affichée sur la page d'accueil (modifiable dans l'interface marchand). */
export interface Offer {
  id: ForfaitId;
  titre: string;
  /** Phrase courte sous le titre. */
  description: string;
  /** Prix par personne, en euros. */
  prix: number;
  /** Durée affichée, ex. « 2H30 ». */
  duree: string;
  /** Caractéristiques (2 à 4 lignes). */
  inclus: string[];
}

export interface Restaurant {
  id: string;
  name: string;
  phone?: string;
  notifyEmail: string;
  notifyWhatsapp?: string; // E.164 du marchand
  settings: RestaurantSettings;
  /** Les 3 offres de la page d'accueil (absent = offres par défaut). */
  offers?: Offer[];
  /** Carte du restaurant (absent = carte par défaut). */
  menu?: import("./menu.js").Menu;
  /** Tarifs et formules du spa, des soins et du salon (absent = tarifs par défaut). */
  tarifs?: import("./tarifs.js").Tarifs;
  /** Infos pratiques (linge, rendez-vous, massage, accès) ; absent = rien d'affiché. */
  infos?: import("./infos.js").Infos;
  /** Carte de fidélité (absent = réglages par défaut, programme fermé). */
  loyalty?: import("./loyalty.js").LoyaltySettings;
  createdAt: string;
}

/** Compteur dénormalisé par jour et espace : persons réservées (pending + confirmed) par heure. */
export interface SlotCounter {
  date: string;
  espace: Espace;
  counts: Record<string, number>;
  updatedAt: string;
}

export interface Profile {
  uid: string;
  email: string;
  role: "admin";
  restaurantId: string;
  createdAt: string;
}

export type Affluence = 0 | 1 | 2; // calme, modéré, chargé

export interface AvailabilitySlot {
  hour: number;
  remaining: number;
  affluence: Affluence;
}

export interface AvailabilityDay {
  date: string;
  closed: boolean;
  slots: AvailabilitySlot[];
}
