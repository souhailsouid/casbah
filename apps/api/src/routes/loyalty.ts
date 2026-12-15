import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { RESTAURANT_ID, loyaltyCorrectionSchema, loyaltyReminderPrefSchema, loyaltySearchSchema, loyaltySignupSchema, loyaltyStampSchema } from "@casbah/shared";
import { requireAdmin, requireAuth } from "../infra/auth/auth-middleware.js";
import {
  cardsDueForReminder,
  createCard,
  getCard,
  getLoyaltySettings,
  listCards,
  markReminded,
  redeemReward,
  removeStamp,
  setReminderOptIn,
  stampCard,
  toView,
  type StampResult,
} from "../domain/loyalty.js";
import { verifyLoyaltyToken } from "../domain/tokens.js";
import { cardUrl, sendLoyaltyEmail, sendLoyaltyEmailInBackground } from "../infra/notifications/loyalty-emails.js";

const cardParams = z.object({ id: z.string().min(1).max(64), token: z.string().min(16).max(128) });
const idParams = z.object({ id: z.string().min(1).max(64) });

/** Routes publiques : programme, inscription, page « ma carte ». */
export async function loyaltyPublicRoutes(app: FastifyInstance) {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get("/loyalty/program", async () => {
    const s = await getLoyaltySettings();
    return { enabled: s.enabled, stampsForReward: s.stampsForReward, rewardLabel: s.rewardLabel, referralEnabled: s.referralEnabled, reminderWeeks: s.reminderWeeks };
  });

  /**
   * Inscription. Carte nouvelle : on renvoie son lien (le client l'ouvre tout de suite) et on l'envoie par e-mail.
   * E-mail déjà inscrit : on ne montre rien, on renvoie la carte à cette adresse (seul son titulaire la reçoit).
   */
  r.post("/loyalty/cards", { schema: { body: loyaltySignupSchema }, config: { rateLimit: { max: 5, timeWindow: "10 minutes" } } }, async (req, reply) => {
    if (req.body.website) {
      req.log.warn({ ip: req.ip }, "[loyalty] pot de miel");
      return reply.status(200).send({ status: "exists" });
    }
    const { website: _w, ...input } = req.body;
    const { card, created } = await createCard(input, "web", "customer");
    const s = await getLoyaltySettings();
    if (!created) {
      sendLoyaltyEmailInBackground("card.resent", card, s);
      return reply.status(200).send({ status: "exists" });
    }
    sendLoyaltyEmailInBackground("card.created", card, s, { id: `${card.id}_card.created` });
    const url = new URL(cardUrl(card));
    return reply.status(201).send({ status: "created", id: card.id, token: url.searchParams.get("t") });
  });

  r.get("/loyalty/cards/:id/:token", { schema: { params: cardParams } }, async (req, reply) => {
    if (!verifyLoyaltyToken(req.params.id, req.params.token)) return reply.status(404).send({ error: "Lien invalide", code: "not_found" });
    const card = await getCard(req.params.id);
    if (!card) return reply.status(404).send({ error: "Carte introuvable", code: "not_found" });
    return toView(card, await getLoyaltySettings());
  });

  r.post(
    "/loyalty/cards/:id/:token/reminders",
    { schema: { params: cardParams, body: loyaltyReminderPrefSchema }, config: { rateLimit: { max: 10, timeWindow: "10 minutes" } } },
    async (req, reply) => {
      if (!verifyLoyaltyToken(req.params.id, req.params.token)) return reply.status(404).send({ error: "Lien invalide", code: "not_found" });
      const card = await setReminderOptIn(req.params.id, req.body.optIn);
      return { reminderOptIn: card.reminderOptIn };
    },
  );
}

/** Routes marchand (préfixe /admin/loyalty). */
export async function loyaltyAdminRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireAuth);
  app.addHook("preHandler", requireAdmin(RESTAURANT_ID));
  const r = app.withTypeProvider<ZodTypeProvider>();
  const actor = (uid: string) => `admin:${uid}` as const;

  r.get("/cards", { schema: { querystring: loyaltySearchSchema } }, async (req) => ({ items: await listCards(req.query.q) }));

  r.get("/cards/:id", { schema: { params: idParams } }, async (req, reply) => {
    const card = await getCard(req.params.id);
    if (!card) return reply.status(404).send({ error: "Carte introuvable", code: "not_found" });
    return { card, settings: await getLoyaltySettings() };
  });

  /** Carte créée au comptoir (client sans son téléphone, ou qui préfère). Même règle : une carte par e-mail. */
  r.post("/cards", { schema: { body: loyaltySignupSchema.omit({ website: true }) } }, async (req) => {
    const { card, created } = await createCard(req.body, "admin", actor(req.user!.uid));
    if (created) sendLoyaltyEmailInBackground("card.created", card, await getLoyaltySettings(), { id: `${card.id}_card.created` });
    return { card, created };
  });

  r.post("/cards/:id/stamp", { schema: { params: idParams, body: loyaltyStampSchema } }, async (req) => {
    const res: StampResult = await stampCard(req.params.id, actor(req.user!.uid), { force: req.body.force });
    const s = await getLoyaltySettings();
    if (res.unlocked) sendLoyaltyEmailInBackground("reward.unlocked", res.card, s);
    if (res.referrer) sendLoyaltyEmailInBackground("referral.bonus", res.referrer.card, s, { friendName: res.card.name, id: `${res.referrer.card.id}_referral_${res.card.id}` });
    return { card: res.card, unlocked: res.unlocked, referrerBonus: !!res.referrer };
  });

  r.post("/cards/:id/redeem", { schema: { params: idParams } }, async (req) => ({ card: await redeemReward(req.params.id, actor(req.user!.uid)) }));

  r.post("/cards/:id/correct", { schema: { params: idParams, body: loyaltyCorrectionSchema } }, async (req) => ({
    card: await removeStamp(req.params.id, actor(req.user!.uid), req.body.reason),
  }));

  /** Renvoie le lien de la carte au client (il l'a perdu). */
  r.post("/cards/:id/resend", { schema: { params: idParams } }, async (req, reply) => {
    const card = await getCard(req.params.id);
    if (!card) return reply.status(404).send({ error: "Carte introuvable", code: "not_found" });
    const ok = await sendLoyaltyEmail("card.resent", card, await getLoyaltySettings());
    if (!ok) return reply.status(502).send({ error: "Envoi impossible pour le moment", code: "send_failed" });
    return { ok: true };
  });
}

/** Tâche planifiée (préfixe /cron, secret vérifié par le plugin cron). */
export async function runLoyaltyReminders(now = new Date()): Promise<{ ok: true; enabled: boolean; due: number; sent: number }> {
  const s = await getLoyaltySettings();
  if (!s.enabled || !s.reminderEnabled) return { ok: true, enabled: false, due: 0, sent: 0 };
  const due = await cardsDueForReminder(now, s.reminderWeeks);
  let sent = 0;
  for (const card of due) {
    // Idempotence par absence : une relance par date de dernière visite.
    const ok = await sendLoyaltyEmail("reminder", card, s, { id: `${card.id}_reminder_${card.lastVisitAt}` });
    if (ok) {
      await markReminded(card.id, now.toISOString());
      sent++;
    }
  }
  return { ok: true, enabled: true, due: due.length, sent };
}
