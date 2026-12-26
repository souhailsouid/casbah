import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { RESTAURANT_ID, customerMessageSchema, decisionSchema, groupReplySchema, groupStatusSchema, listReservationsQuerySchema, restaurantUpdateSchema, todayIn } from "@casbah/shared";
import { requireAdmin, requireAuth } from "../infra/auth/auth-middleware.js";
import { getReservation, listReservations, transition } from "../domain/reservations.js";
import { getGroupRequest, recordGroupReply, setGroupRequestStatus } from "../domain/groupes.js";
import { getRestaurant, updateRestaurant } from "../domain/restaurant.js";
import { sendGroupReply } from "../infra/notifications/group-emails.js";
import { notificationsFor, notify, sendCustomerMessage } from "../infra/notifications/notify.js";

const idParams = z.object({ id: z.string().min(1).max(64) });

/** Routes marchand : ID token Firebase + claim admin sur cet établissement. */
export async function adminRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);
  app.addHook("preHandler", requireAdmin(RESTAURANT_ID));
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get("/me", async (req) => ({ uid: req.user!.uid, email: req.user!.email, restaurantId: req.user!.restaurantId }));

  r.get("/reservations", { schema: { querystring: listReservationsQuerySchema } }, async (req) => {
    const items = await listReservations(req.query);
    return { items };
  });

  /** Vue « pile » : en attente + agenda d'aujourd'hui et de demain, en une requête. */
  r.get("/inbox", async () => {
    const { settings } = await getRestaurant();
    const today = todayIn(settings.timezone);
    const [pending, upcoming] = await Promise.all([
      listReservations({ status: "pending", limit: 200 }),
      listReservations({ status: "confirmed", from: today, limit: 200 }),
    ]);
    return { today, pending, upcoming };
  });

  r.get("/reservations/:id", { schema: { params: idParams } }, async (req, reply) => {
    const reservation = await getReservation(req.params.id);
    if (!reservation) return reply.status(404).send({ error: "Réservation introuvable", code: "not_found" });
    const notifications = await notificationsFor(reservation.id);
    return { reservation, notifications };
  });

  r.post("/reservations/:id/confirm", { schema: { params: idParams, body: decisionSchema.optional() } }, async (req) => {
    const res = await transition(req.params.id, "confirmed", `admin:${req.user!.uid}`, req.body?.reason);
    await notify("reservation.confirmed", res);
    return { reservation: res };
  });

  r.post("/reservations/:id/decline", { schema: { params: idParams, body: decisionSchema.optional() } }, async (req) => {
    const res = await transition(req.params.id, "declined", `admin:${req.user!.uid}`, req.body?.reason);
    await notify("reservation.declined", res, { reason: req.body?.reason });
    return { reservation: res };
  });

  r.post("/reservations/:id/cancel", { schema: { params: idParams, body: decisionSchema.optional() } }, async (req) => {
    const res = await transition(req.params.id, "cancelled", `admin:${req.user!.uid}`, req.body?.reason);
    await notify("reservation.cancelled", res, { reason: req.body?.reason, byRestaurant: true });
    return { reservation: res };
  });

  // Message libre au client, envoyé par e-mail depuis reservations@… (réponse vers le restaurant).
  r.post("/reservations/:id/message", { schema: { params: idParams, body: customerMessageSchema } }, async (req, reply) => {
    const res = await getReservation(req.params.id);
    if (!res) return reply.code(404).send({ code: "not_found", message: "Réservation introuvable" });
    if (!res.customer.email) return reply.code(400).send({ code: "no_email", message: "Ce client n'a pas laissé d'e-mail." });
    const notification = await sendCustomerMessage(res, req.body);
    if (notification.status === "failed") return reply.code(502).send({ code: "send_failed", message: `Envoi impossible : ${notification.error ?? "erreur inconnue"}` });
    return { notification };
  });

  r.post("/reservations/:id/no-show", { schema: { params: idParams } }, async (req) => {
    const res = await transition(req.params.id, "no_show", `admin:${req.user!.uid}`);
    return { reservation: res };
  });

  /** Réponse au client (en cours, devis, confirmation, refus). Le statut ne change que si l'e-mail est bien parti. */
  r.post("/groupes/:id/reply", { schema: { params: idParams, body: groupReplySchema } }, async (req, reply) => {
    const g = await getGroupRequest(req.params.id);
    const { action, channel, subject, text } = req.body;
    if (channel === "email") {
      if (!g.email) return reply.code(400).send({ code: "no_email", error: "Ce client n'a pas laissé d'e-mail." });
      try {
        await sendGroupReply(g, req.body);
      } catch (err) {
        req.log.error({ err, id: g.id }, "[groupes] réponse non envoyée");
        return reply.code(502).send({ code: "send_failed", error: "L'e-mail n'est pas parti. Réessayez dans un instant." });
      }
    }
    const request = await recordGroupReply(g.id, { action, channel, ...(channel === "email" ? { subject } : {}), ...(channel !== "phone" ? { text } : {}), at: new Date().toISOString(), by: `admin:${req.user!.uid}` });
    return { request };
  });

  /** Demande classée sans message, ou remise à traiter (la liste est lue en temps réel dans Firestore). */
  r.post("/groupes/:id/status", { schema: { params: idParams, body: groupStatusSchema } }, async (req) => ({
    request: await setGroupRequestStatus(req.params.id, req.body.status),
  }));

  r.get("/restaurant", async () => getRestaurant(true));

  r.put("/restaurant", { schema: { body: restaurantUpdateSchema } }, async (req) => {
    const patch = { ...req.body, notifyWhatsapp: req.body.notifyWhatsapp || undefined };
    return updateRestaurant(patch);
  });
}
