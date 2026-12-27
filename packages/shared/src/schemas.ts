import { z } from "zod";
import { GROUP_MAX_PERSONS, GROUP_MIN_PERSONS, GROUP_MOMENTS, GROUP_PRICE_PLACEHOLDER, GROUP_REPLY_ACTIONS, GROUP_REPLY_CHANNELS, GROUP_TYPES } from "./groupes.js";
import { loyaltySettingsSchema } from "./loyalty.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** E.164 : +33612345678 */
const E164_RE = /^\+[1-9]\d{6,14}$/;

export const createReservationSchema = z.object({
  forfait: z.enum(["entree", "rituel", "evasion"]),
  espace: z.enum(["femmes", "hommes"]),
  persons: z.number().int().min(1).max(7),
  date: z.string().regex(DATE_RE),
  /** Heure décimale au quart d'heure : 15 = 15h00, 20.5 = 20h30. */
  hour: z.number().min(0).max(23.75).multipleOf(0.25),
  customer: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().regex(E164_RE, "Téléphone au format international attendu (+33…)"),
    email: z.string().trim().email().max(120).optional(),
    whatsappOptIn: z.boolean().default(false),
    locale: z.enum(["fr", "en", "ar"]).default("fr"),
  }),
  notes: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().uuid(),
  /** Pot de miel : doit rester vide (rempli par les robots). */
  website: z.string().max(0).optional(),
});
export type CreateReservationInput = z.infer<typeof createReservationSchema>;

export const availabilityQuerySchema = z.object({
  espace: z.enum(["femmes", "hommes"]),
  from: z.string().regex(DATE_RE).optional(),
  days: z.coerce.number().int().min(1).max(31).default(12),
});

export const decisionSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

/** Message libre du marchand au client (e-mail envoyé par l'API). */
export const customerMessageSchema = z.object({
  subject: z.string().trim().min(3).max(150),
  text: z.string().trim().min(5).max(3000),
});

export const listReservationsQuerySchema = z.object({
  status: z.enum(["pending", "confirmed", "declined", "cancelled", "no_show", "completed"]).optional(),
  from: z.string().regex(DATE_RE).optional(),
  to: z.string().regex(DATE_RE).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

const hoursSchema = z.object({
  default: z.tuple([z.number().min(0).max(23.75), z.number().min(0).max(23.75)]),
  byDay: z.record(z.string(), z.tuple([z.number().min(0).max(23.75), z.number().min(0).max(23.75)])).default({}),
  closedDays: z.array(z.number().int().min(0).max(6)).optional(),
});

export const settingsSchema = z.object({
  timezone: z.string().default("Europe/Paris"),
  slotMinutes: z.literal(60).default(60),
  bookingHorizonDays: z.number().int().min(1).max(120),
  cancelDeadlineHours: z.number().int().min(0).max(168),
  maxPersonsPerBooking: z.number().int().min(1).max(20),
  capacityPerSlot: z.object({ femmes: z.number().int().min(0).max(200), hommes: z.number().int().min(0).max(200) }),
  hours: z.object({ femmes: hoursSchema, hommes: hoursSchema }),
  closedDates: z.array(z.string().regex(DATE_RE)).default([]),
});

export const offerSchema = z.object({
  id: z.enum(["entree", "rituel", "evasion"]),
  titre: z.string().trim().min(2).max(60),
  description: z.string().trim().max(90),
  prix: z.number().int().min(0).max(999),
  duree: z.string().trim().max(12),
  inclus: z.array(z.string().trim().min(1).max(80)).min(2).max(4),
});

/** Les 3 offres, une par identifiant. */
export const offersSchema = z
  .array(offerSchema)
  .length(3)
  .refine((list) => new Set(list.map((o) => o.id)).size === 3, "Une offre par identifiant attendue");

/** Prix en euros, au centime. */
const menuPriceSchema = z
  .number()
  .min(0)
  .max(999)
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Prix au centime attendu");

export const menuSchema = z.object({
  formule: z.object({
    titre: z.string().trim().min(1).max(60),
    detail: z.string().trim().max(120),
    prix: menuPriceSchema,
    supplement: z.string().trim().max(120),
    supplementAccueil: z.string().trim().max(120),
  }),
  sections: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        titre: z.string().trim().min(1).max(60),
        sousTitre: z.string().trim().max(140),
        items: z
          .array(z.object({ nom: z.string().trim().min(1).max(80), prix: menuPriceSchema, note: z.string().trim().max(140), accueil: z.boolean() }))
          .max(40),
      }),
    )
    .min(1)
    .max(20),
});

export const tarifsSchema = z.object({
  formules: z
    .array(z.object({ nom: z.string().trim().min(1).max(60), prix: menuPriceSchema, detail: z.string().trim().max(160), note: z.string().trim().max(120) }))
    .max(12),
  rubriques: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        titre: z.string().trim().min(1).max(60),
        lignes: z.array(z.object({ nom: z.string().trim().min(1).max(80), prix: menuPriceSchema.nullable(), des: z.boolean() })).max(60),
      }),
    )
    .max(12),
});

const infoLine = z.string().trim().max(240);

export const infosSchema = z.object({
  linge: infoLine,
  rendezVous: infoLine,
  massage: infoLine,
  adresse: z.string().trim().max(120),
  voiture: infoLine,
  transports: infoLine,
  stationnement: infoLine,
});

export const restaurantUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().regex(E164_RE).optional(),
  notifyEmail: z.string().trim().email().optional(),
  notifyWhatsapp: z.string().trim().regex(E164_RE).optional().or(z.literal("")),
  settings: settingsSchema.optional(),
  offers: offersSchema.optional(),
  menu: menuSchema.optional(),
  tarifs: tarifsSchema.optional(),
  infos: infosSchema.optional(),
  loyalty: loyaltySettingsSchema.optional(),
});

/** Normalise un numéro saisi en France (« 06 12 34 56 78 ») en E.164. Retourne null si illisible. */
export function normalizePhone(raw: string, defaultCountry: "FR" = "FR"): string | null {
  const digits = raw.replace(/[\s.\-()]/g, "");
  if (E164_RE.test(digits)) return digits;
  if (digits.startsWith("00")) {
    const intl = "+" + digits.slice(2);
    return E164_RE.test(intl) ? intl : null;
  }
  if (defaultCountry === "FR" && /^0[1-9]\d{8}$/.test(digits)) return "+33" + digits.slice(1);
  return null;
}

/** Ancien champ « téléphone ou e-mail » : reconnaît l'un ou l'autre, null si aucun des deux. */
export function parseContact(raw: string): { phone: string } | { email: string } | null {
  const v = raw.trim();
  if (v.includes("@")) return z.string().email().max(120).safeParse(v).success ? { email: v } : null;
  const phone = normalizePhone(v);
  return phone ? { phone } : null;
}

const realDate = (s: string) => {
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const createGroupRequestSchema = z.object({
  type: z.enum(GROUP_TYPES),
  persons: z.number().int().min(GROUP_MIN_PERSONS).max(GROUP_MAX_PERSONS),
  repas: z.boolean(),
  date: z.string().regex(DATE_RE).refine(realDate, "Date impossible").optional(),
  moment: z.enum(GROUP_MOMENTS).optional(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(E164_RE, "Téléphone au format international attendu (+33…)").optional(),
  email: z.string().trim().email().max(120).optional(),
  whatsappOptIn: z.boolean().default(false),
  /** Ancien champ unique « téléphone ou e-mail », encore envoyé par les pages restées ouvertes. */
  contact: z.string().trim().max(120).refine((v) => parseContact(v) !== null, "Téléphone ou e-mail illisible").optional(),
  locale: z.enum(["fr", "en", "ar"]).default("fr"),
  idempotencyKey: z.string().uuid(),
  /** Pot de miel : doit rester vide (rempli par les robots). */
  website: z.string().max(200).optional(),
}).refine((v) => v.phone || v.contact, { message: "Téléphone attendu", path: ["phone"] });
export type CreateGroupRequestInput = z.infer<typeof createGroupRequestSchema>;

/** Réponse du restaurant à une demande de devis. Le texte est obligatoire, sauf pour un appel noté. */
export const groupReplySchema = z
  .object({
    action: z.enum(GROUP_REPLY_ACTIONS),
    channel: z.enum(GROUP_REPLY_CHANNELS),
    subject: z.string().trim().min(3).max(150).optional(),
    text: z.string().trim().min(5).max(3000).optional(),
  })
  .refine((v) => v.channel === "phone" || !!v.text, { message: "Message attendu", path: ["text"] })
  .refine((v) => v.channel !== "email" || !!v.subject, { message: "Objet attendu", path: ["subject"] })
  .refine((v) => v.channel === "phone" || !v.text?.includes(GROUP_PRICE_PLACEHOLDER), { message: "Prix à compléter", path: ["text"] });
export type GroupReplyInput = z.infer<typeof groupReplySchema>;

export const groupStatusSchema = z.object({ status: z.enum(["new", "done"]) });
