/**
 * Aperçu HTML des e-mails clients (sans rien envoyer) à partir d'une réservation fictive.
 *   pnpm exec tsx scripts/preview-email.ts [confirmed|received|reminder|declined|cancelled|annulation-restaurant] [fr|en|ar] > apercu.html
 */
import { render } from "@react-email/components";
import type { NotificationEvent, Reservation } from "@casbah/shared";
import { ReservationEmail } from "../src/emails/reservation-email.js";
import { buildMessage } from "../src/infra/notifications/templates.js";

const kind = process.argv[2] ?? "confirmed";
const byRestaurant = kind === "annulation-restaurant";
const event = `reservation.${byRestaurant ? "cancelled" : kind}` as NotificationEvent;
const locale = (process.argv[3] ?? "fr") as "fr" | "en" | "ar";
const now = new Date().toISOString();
const r = {
  id: "k3v9QzX1aBcDeF", restaurantId: "la-casbah", status: "confirmed", forfait: "rituel", espace: "femmes", persons: 4,
  date: "2026-11-30", hour: 11, depositDue: 40, notes: undefined,
  customer: { name: "Lina Kaddour", phone: "+33600000016", whatsappOptIn: false, locale },
  history: [], createdAt: now, updatedAt: now,
} as unknown as Reservation;

const msg = buildMessage(event, "customer", r, { cancelToken: "apercu", reason: byRestaurant ? "Fermeture exceptionnelle pour travaux au hammam" : "Créneau complet", byRestaurant, merchantName: "La Casbah" });
process.stdout.write(await render(ReservationEmail({ ...msg.email, locale })));
