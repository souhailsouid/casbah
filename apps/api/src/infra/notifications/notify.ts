import { COLLECTIONS, FORFAITS, RESTAURANT_ID, VILLE, resolveInfos, type NotificationChannel, type NotificationEvent, type NotificationLog, type Reservation } from "@casbah/shared";
import { getDb } from "../firestore/client.js";
import { currentOffer, getRestaurant } from "../../domain/restaurant.js";
import { buildIcs, sendEmail } from "./email.js";
import { sendWhatsappTemplate } from "./whatsapp.js";
import { buildCustomMessage, buildMessage, type Audience } from "./templates.js";
import { cancelTokenFor } from "../../domain/tokens.js";
import { config } from "../../config.js";

const MAX_ATTEMPTS = 3;
const logs = () => getDb().collection(COLLECTIONS.notifications(RESTAURANT_ID));

type Stored = Omit<NotificationLog, "id"> & { retry: { event: NotificationEvent; audience: Audience; reason?: string; byRestaurant?: boolean; custom?: { subject: string; text: string } } };

/**
 * Point d'entrée unique. Décide des destinataires et des canaux, journalise, envoie sans bloquer l'appelant.
 * Idempotent par (réservation, événement, canal, destinataire) : un événement n'est jamais envoyé deux fois.
 */
/**
 * opts.byRestaurant : annulation décidée par le restaurant (e-mail d'excuses avec motif, pas d'alerte au marchand).
 */
export async function notify(event: NotificationEvent, r: Reservation, opts: { reason?: string; byRestaurant?: boolean } = {}): Promise<void> {
  const restaurant = await getRestaurant();
  const plan: { audience: Audience; channel: NotificationChannel; to: string }[] = [];

  // WhatsApp seulement quand l'API Meta est réellement configurée (sinon le message ne partirait nulle part).
  const whatsappReady = !config.whatsapp.consoleMode;

  // Client : l'e-mail part toujours s'il en a donné un (c'est son reçu) ; WhatsApp en plus s'il l'a accepté.
  if (r.customer.whatsappOptIn && whatsappReady) plan.push({ audience: "customer", channel: "whatsapp", to: r.customer.phone });
  if (r.customer.email) plan.push({ audience: "customer", channel: "email", to: r.customer.email });
  // Marchand : e-mail toujours (trace), WhatsApp si un numéro est configuré.
  if (event === "reservation.received" || (event === "reservation.cancelled" && !opts.byRestaurant)) {
    plan.push({ audience: "merchant", channel: "email", to: restaurant.notifyEmail });
    if (restaurant.notifyWhatsapp && whatsappReady) plan.push({ audience: "merchant", channel: "whatsapp", to: restaurant.notifyWhatsapp });
  }

  const now = new Date().toISOString();
  const queued: { id: string; log: Stored }[] = [];
  for (const p of plan) {
    const id = `${r.id}_${event}_${p.channel}_${p.audience}`; // idempotence : un doc par combinaison
    const ref = logs().doc(id);
    const exists = (await ref.get()).exists;
    if (exists) continue;
    const msg = buildMessage(event, p.audience, r, { cancelToken: cancelTokenFor(r.id), reason: opts.reason, byRestaurant: opts.byRestaurant, merchantName: restaurant.name });
    const log: Stored = {
      reservationId: r.id,
      event,
      channel: p.channel,
      audience: p.audience,
      to: p.to,
      template: p.channel === "whatsapp" ? msg.whatsapp.template : msg.email.subject,
      status: "queued",
      attempts: 0,
      createdAt: now,
      updatedAt: now,
      retry: { event, audience: p.audience, reason: opts.reason, ...(opts.byRestaurant ? { byRestaurant: true } : {}) },
    };
    await ref.set(log);
    queued.push({ id, log });
  }

  // Envoi hors du chemin critique de la requête.
  for (const q of queued) {
    void deliver(q.id, q.log, r).catch((err) => console.error("[notify] échec inattendu", q.id, err));
  }
}

async function deliver(id: string, log: Stored, r: Reservation): Promise<void> {
  const restaurant = await getRestaurant();
  const msg =
    log.event === "reservation.message" && log.retry.custom
      ? buildCustomMessage(r, log.retry.custom)
      : buildMessage(log.event, log.audience, r, { cancelToken: cancelTokenFor(r.id), reason: log.retry.reason, byRestaurant: log.retry.byRestaurant, merchantName: restaurant.name });
  const ref = logs().doc(id);
  try {
    let providerMessageId: string;
    if (log.channel === "whatsapp") {
      const res = await sendWhatsappTemplate({ to: log.to, template: msg.whatsapp.template, language: msg.whatsapp.language, bodyParams: msg.whatsapp.params });
      providerMessageId = res.id;
    } else {
      const locale = log.audience === "merchant" ? "fr" : r.customer.locale;
      const attachments =
        log.event === "reservation.confirmed" && log.audience === "customer"
          ? [{
              filename: "reservation-la-casbah.ics",
              content: Buffer.from(
                buildIcs({
                  uid: r.id,
                  date: r.date,
                  hour: r.hour,
                  durationMin: FORFAITS[r.forfait].dureeMin,
                  title: `La Casbah — ${currentOffer(r.forfait).titre}`,
                  location: `La Casbah, ${resolveInfos(restaurant.infos).adresse}, ${VILLE}`,
                  description: msg.text,
                }),
              ).toString("base64"),
            }]
          : undefined;
      // Les réponses des clients arrivent chez le restaurant.
      const replyTo = log.audience === "customer" ? restaurant.notifyEmail : undefined;
      const res = await sendEmail({ to: log.to, message: msg.email, locale: log.event === "reservation.message" ? "fr" : locale, attachments, replyTo });
      providerMessageId = res.id;
    }
    await ref.update({ status: "sent", providerMessageId, attempts: log.attempts + 1, updatedAt: new Date().toISOString(), error: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(JSON.stringify({ level: "error", service: "notify", id, channel: log.channel, to: log.to, message }));
    await ref.update({ status: "failed", error: message, attempts: log.attempts + 1, updatedAt: new Date().toISOString() });
  }
}

/**
 * Message libre du marchand au client, par e-mail (Resend). Journalisé comme les autres envois
 * (visible dans la fiche, relancé par le cron en cas d'échec). Attend le résultat pour l'afficher au marchand.
 */
export async function sendCustomerMessage(r: Reservation, c: { subject: string; text: string }): Promise<NotificationLog> {
  if (!r.customer.email) throw new Error("no_email");
  const now = new Date().toISOString();
  const id = `${r.id}_message_${Date.now()}`;
  const log: Stored = {
    reservationId: r.id,
    event: "reservation.message",
    channel: "email",
    audience: "customer",
    to: r.customer.email,
    template: c.subject,
    status: "queued",
    attempts: 0,
    createdAt: now,
    updatedAt: now,
    retry: { event: "reservation.message", audience: "customer", custom: c },
  };
  await logs().doc(id).set(log);
  await deliver(id, log, r);
  const { retry: _r, ...rest } = (await logs().doc(id).get()).data() as Stored;
  return { id, ...rest };
}

/** Relance des envois en échec (cron). */
export async function retryFailed(): Promise<{ retried: number }> {
  const snap = await logs().where("status", "==", "failed").where("attempts", "<", MAX_ATTEMPTS).limit(50).get();
  let retried = 0;
  for (const doc of snap.docs) {
    const log = doc.data() as Stored;
    const rSnap = await getDb().collection(COLLECTIONS.reservations(RESTAURANT_ID)).doc(log.reservationId).get();
    if (!rSnap.exists) continue;
    await deliver(doc.id, log, { id: rSnap.id, ...(rSnap.data() as Omit<Reservation, "id">) });
    retried++;
  }
  return { retried };
}

/** Mise à jour du statut de livraison depuis un webhook fournisseur (WhatsApp, Resend). */
export async function markProviderStatus(providerMessageId: string, status: "sent" | "delivered" | "read" | "failed", error?: string): Promise<boolean> {
  const snap = await logs().where("providerMessageId", "==", providerMessageId).limit(1).get();
  if (snap.empty) return false;
  const doc = snap.docs[0]!;
  const current = doc.data() as Stored;
  const order = ["queued", "sent", "delivered", "read"];
  // Ne pas régresser (un « delivered » arrivé après « read » est ignoré).
  if (status !== "failed" && order.indexOf(status) < order.indexOf(current.status)) return true;
  await doc.ref.update({ status, error: error ?? null, updatedAt: new Date().toISOString() });
  return true;
}

export async function notificationsFor(reservationId: string): Promise<NotificationLog[]> {
  const snap = await logs().where("reservationId", "==", reservationId).orderBy("createdAt", "asc").get();
  return snap.docs.map((d) => {
    const { retry: _r, ...rest } = d.data() as Stored;
    return { id: d.id, ...rest };
  });
}
