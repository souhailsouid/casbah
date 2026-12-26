import { GROUP_MOMENT_LABELS_FR, GROUP_TYPE_LABELS_FR, type GroupMail, type GroupRequest, type GroupReplyInput, type Locale, groupReplyDraft, groupWhatsappUrl } from "@casbah/shared";
import { config } from "../../config.js";
import { groupRequests } from "../../domain/groupes.js";
import { getRestaurant } from "../../domain/restaurant.js";
import { sendEmail } from "./email.js";
import { formatDate, type Message } from "./templates.js";

const MAX_ATTEMPTS = 3;
/** Le cron laisse ce délai au premier envoi avant de relancer (évite un doublon). */
const RETRY_AFTER_MS = 2 * 60_000;

type Target = "merchant" | "customer";

/** « samedi 16 janvier 2027 » */
const longDate = (date: string, locale: Locale) => `${formatDate(date, locale)} ${date.slice(0, 4)}`;

export function buildGroupMerchantEmail(g: GroupRequest): Message["email"] {
  const quand = [g.date ? longDate(g.date, "fr") : "date à définir", g.moment ? GROUP_MOMENT_LABELS_FR[g.moment].toLowerCase() : ""].filter(Boolean).join(", ");
  const whatsapp = g.phone && g.whatsappOptIn ? groupWhatsappUrl(g, groupReplyDraft("in_progress", g).text) : null;
  return {
    subject: `Demande de devis : ${GROUP_TYPE_LABELS_FR[g.type]}, ${g.persons} personnes`,
    title: "Nouvelle demande de devis",
    lines: [`${g.name} attend une proposition sous 24 h.`, g.email ? "Répondez-lui depuis l'admin (devis, confirmation, refus), ou répondez simplement à cet e-mail." : "Pas d'e-mail laissé : répondez-lui par téléphone" + (whatsapp ? " ou sur WhatsApp." : ".")],
    notes: {
      title: "LA DEMANDE",
      items: [
        `Événement : ${GROUP_TYPE_LABELS_FR[g.type]}`,
        `Personnes : ${g.persons}`,
        `Repas : ${g.repas ? "avec repas au restaurant" : "sans repas"}`,
        `Quand : ${quand}`,
        `Nom : ${g.name}`,
        ...(g.phone ? [`Téléphone : ${g.phone}${g.whatsappOptIn ? " (accepte WhatsApp)" : ""}`] : []),
        ...(g.email ? [`E-mail : ${g.email}`] : []),
      ],
    },
    cta: { label: "Répondre à la demande", url: `${config.webUrl}/admin/devis` },
    ...(whatsapp ? { secondary: { label: "Répondre sur WhatsApp", url: whatsapp } } : {}),
  };
}

const CLIENT: Record<Locale, (g: GroupRequest) => { subject: string; title: string; lines: string[] }> = {
  fr: (g) => ({
    subject: "Votre demande de devis à La Casbah",
    title: "Demande reçue",
    lines: [
      `Bonjour, nous avons bien reçu votre demande pour ${g.persons} personnes, ${g.repas ? "avec repas" : "sans repas"}${g.date ? `, le ${longDate(g.date, "fr")}` : ""}.`,
      "Nous revenons vers vous sous 24 h avec une proposition. Ce message n'est pas encore une réservation.",
      "Une précision à ajouter ? Répondez simplement à cet e-mail.",
    ],
  }),
  en: (g) => ({
    subject: "Your quote request at La Casbah",
    title: "Request received",
    lines: [
      `Hello, we have received your request for ${g.persons} people, ${g.repas ? "with a meal" : "without a meal"}${g.date ? `, on ${longDate(g.date, "en")}` : ""}.`,
      "We will get back to you within 24 hours with a proposal. This message is not a booking yet.",
      "Anything to add? Simply reply to this email.",
    ],
  }),
  ar: (g) => ({
    subject: "طلب عرض السعر في La Casbah",
    title: "تم استلام الطلب",
    lines: [
      `مرحبًا، لقد استلمنا طلبكم لعدد ${g.persons} أشخاص، ${g.repas ? "مع وجبة" : "بدون وجبة"}${g.date ? `، يوم ${longDate(g.date, "ar")}` : ""}.`,
      "سنعود إليكم خلال 24 ساعة بعرض. هذه الرسالة ليست حجزًا بعد.",
      "هل تودون إضافة شيء؟ يكفي الرد على هذا البريد.",
    ],
  }),
};

export function buildGroupCustomerEmail(g: GroupRequest): Message["email"] {
  return CLIENT[g.locale](g);
}

const REPLY_TITLES: Record<Locale, Record<GroupReplyInput["action"], string>> = {
  fr: { in_progress: "Votre demande est en cours", quoted: "Votre devis", confirmed: "C'est confirmé", declined: "Votre demande" },
  en: { in_progress: "Your request is in progress", quoted: "Your quote", confirmed: "It's confirmed", declined: "Your request" },
  ar: { in_progress: "طلبكم قيد المعالجة", quoted: "عرض السعر", confirmed: "تم التأكيد", declined: "طلبكم" },
};

/** Réponse du restaurant au client. Lève une erreur si l'envoi échoue : le restaurant la voit et peut réessayer. */
export async function sendGroupReply(g: GroupRequest, r: GroupReplyInput): Promise<void> {
  const { notifyEmail } = await getRestaurant();
  await sendEmail({
    to: g.email!,
    message: { subject: r.subject!, title: REPLY_TITLES[g.locale][r.action], lines: r.text!.split("\n").map((l) => l.trim()).filter(Boolean) },
    locale: g.locale,
    replyTo: notifyEmail,
  });
}

async function sendOne(g: GroupRequest, target: Target, notifyEmail: string): Promise<GroupMail> {
  const attempts = (g.mail[target]?.attempts ?? 0) + 1;
  try {
    if (target === "merchant") await sendEmail({ to: notifyEmail, message: buildGroupMerchantEmail(g), locale: "fr", replyTo: g.email });
    else await sendEmail({ to: g.email!, message: buildGroupCustomerEmail(g), locale: g.locale, replyTo: notifyEmail });
    return { status: "sent", attempts, error: null };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(JSON.stringify({ level: "error", service: "group-email", id: g.id, target, message: error }));
    return { status: "failed", attempts, error };
  }
}

/** Envoie ce qui n'est pas encore parti (restaurant, puis accusé de réception au client) et note le résultat. */
export async function sendGroupEmails(g: GroupRequest): Promise<void> {
  const { notifyEmail } = await getRestaurant();
  const mail = { ...g.mail };
  for (const target of ["merchant", "customer"] as Target[]) {
    const m = mail[target];
    if (!m || m.status === "sent" || m.attempts >= MAX_ATTEMPTS) continue;
    mail[target] = await sendOne(g, target, notifyEmail);
  }
  const mailPending = Object.values(mail).some((m) => m && m.status !== "sent" && m.attempts < MAX_ATTEMPTS);
  await groupRequests().doc(g.id).update({ mail, mailPending, updatedAt: new Date().toISOString() });
}

export function sendGroupEmailsInBackground(g: GroupRequest): void {
  void sendGroupEmails(g).catch((err) => console.error("[group-email] échec inattendu", g.id, err));
}

/** Relance (cron) des e-mails de devis restés en échec ou jamais partis. */
export async function retryGroupEmails(): Promise<number> {
  const snap = await groupRequests().where("mailPending", "==", true).limit(50).get();
  let n = 0;
  for (const doc of snap.docs) {
    const g = { id: doc.id, ...(doc.data() as Omit<GroupRequest, "id">) };
    if (Date.now() - Date.parse(g.updatedAt) < RETRY_AFTER_MS) continue;
    await sendGroupEmails(g);
    n++;
  }
  return n;
}
