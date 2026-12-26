import type { Locale } from "./types.js";

/** Demande de devis groupes / CSE envoyée depuis le site. L'ordre suit celui des boutons du formulaire. */
export const GROUP_TYPES = ["evjf", "anniversaire", "entreprise", "autre"] as const;
export const GROUP_MOMENTS = ["matin", "midi", "apres-midi", "soir"] as const;
export type GroupType = (typeof GROUP_TYPES)[number];
export type GroupMoment = (typeof GROUP_MOMENTS)[number];

export const GROUP_TYPE_LABELS_FR: Record<GroupType, string> = { evjf: "EVJF", anniversaire: "Anniversaire", entreprise: "Équipe & CSE", autre: "Autre" };
export const GROUP_MOMENT_LABELS_FR: Record<GroupMoment, string> = { matin: "En matinée", midi: "Le midi", "apres-midi": "L'après-midi", soir: "En soirée" };

export const GROUP_MIN_PERSONS = 8;
export const GROUP_MAX_PERSONS = 60;

/** new = à traiter ; in_progress et quoted = client prévenu, en attente ; les autres sont terminées (done = classée sans message). */
export const GROUP_STATUSES = ["new", "in_progress", "quoted", "confirmed", "declined", "done"] as const;
export type GroupStatus = (typeof GROUP_STATUSES)[number];
export const GROUP_STATUS_LABELS_FR: Record<GroupStatus, string> = {
  new: "À traiter",
  in_progress: "Client prévenu : en cours",
  quoted: "Devis envoyé",
  confirmed: "Confirmée",
  declined: "Refusée",
  done: "Classée sans message",
};

/** Réponses du restaurant. Chacune donne son statut à la demande. */
export const GROUP_REPLY_ACTIONS = ["in_progress", "quoted", "confirmed", "declined"] as const;
export type GroupReplyAction = (typeof GROUP_REPLY_ACTIONS)[number];
/** phone = le restaurant a appelé et l'a noté. */
export const GROUP_REPLY_CHANNELS = ["email", "whatsapp", "phone"] as const;
export type GroupReplyChannel = (typeof GROUP_REPLY_CHANNELS)[number];

export interface GroupReply {
  action: GroupReplyAction;
  channel: GroupReplyChannel;
  subject?: string;
  text?: string;
  at: string;
  by: string;
}

/** Montant à compléter par le restaurant : un message qui le contient encore ne part pas. */
export const GROUP_PRICE_PLACEHOLDER = "[PRIX]";

type DraftSource = Pick<GroupRequest, "name" | "persons" | "repas" | "date" | "locale">;

/** Message prêt à modifier, dans la langue du client (ou celle demandée). */
export function groupReplyDraft(action: GroupReplyAction, g: DraftSource, locale: Locale = g.locale): { subject: string; text: string } {
  const day = g.date ? new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : locale === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${g.date}T12:00:00Z`)) : "";
  const P = GROUP_PRICE_PLACEHOLDER;
  const n = g.persons;
  if (locale === "en") {
    const what = `for ${n} people${day ? ` on ${day}` : ""}${g.repas ? ", with a meal" : ""}`;
    const end = "\n\nThe La Casbah team";
    return {
      in_progress: { subject: "Your quote request is being processed", text: `Hello ${g.name},\n\nWe are working on your request ${what}. We will send you our proposal very soon.${end}` },
      quoted: { subject: "Your La Casbah quote", text: `Hello ${g.name},\n\nHere is our proposal ${what}: €${P} in total.\n\nDoes this suit you? Reply to this message and we will confirm your booking.${end}` },
      confirmed: { subject: "Your group booking is confirmed", text: `Hello ${g.name},\n\nYour booking ${what} is confirmed. We look forward to welcoming you.\n\nIf anything changes, simply reply to this message.${end}` },
      declined: { subject: "Your quote request", text: `Hello ${g.name},\n\nWe are sorry, we cannot accept your request ${what}.\n\nIf another date suits you, reply to this message and we will gladly look into it.${end}` },
    }[action];
  }
  if (locale === "ar") {
    const what = `لعدد ${n} أشخاص${day ? `، ${day}` : ""}${g.repas ? "، مع وجبة" : ""}`;
    const end = "\n\nفريق La Casbah";
    return {
      in_progress: { subject: "طلب عرض السعر قيد المعالجة", text: `مرحبًا ${g.name}،\n\nنعمل حاليًا على طلبكم ${what}. سنرسل لكم عرضنا قريبًا جدًا.${end}` },
      quoted: { subject: "عرض السعر من La Casbah", text: `مرحبًا ${g.name}،\n\nإليكم عرضنا ${what}: المجموع ${P} €.\n\nهل يناسبكم؟ يكفي الرد على هذه الرسالة لنؤكد حجزكم.${end}` },
      confirmed: { subject: "تم تأكيد حجز مجموعتكم", text: `مرحبًا ${g.name}،\n\nتم تأكيد حجزكم ${what}. يسعدنا استقبالكم.\n\nفي حال أي تغيير، يكفي الرد على هذه الرسالة.${end}` },
      declined: { subject: "طلب عرض السعر", text: `مرحبًا ${g.name}،\n\nنعتذر، لا يمكننا قبول طلبكم ${what}.\n\nإذا كان تاريخ آخر يناسبكم، يكفي الرد على هذه الرسالة.${end}` },
    }[action];
  }
  const what = `pour ${n} personnes${day ? `, le ${day}` : ""}${g.repas ? ", avec repas" : ""}`;
  const end = "\n\nL'équipe de La Casbah";
  return {
    in_progress: { subject: "Votre demande de devis est en cours", text: `Bonjour ${g.name},\n\nNous préparons votre demande ${what}. Nous vous envoyons notre proposition très vite.${end}` },
    quoted: { subject: "Votre devis La Casbah", text: `Bonjour ${g.name},\n\nVoici notre proposition ${what} : ${P} € au total.\n\nCela vous convient ? Répondez à ce message et nous confirmons votre réservation.${end}` },
    confirmed: { subject: "Votre réservation de groupe est confirmée", text: `Bonjour ${g.name},\n\nVotre réservation ${what} est confirmée. Nous avons hâte de vous accueillir.\n\nUn changement ? Répondez simplement à ce message.${end}` },
    declined: { subject: "Votre demande de devis", text: `Bonjour ${g.name},\n\nNous sommes désolés, nous ne pouvons pas accepter votre demande ${what}.\n\nSi une autre date vous convient, répondez à ce message : nous l'étudierons avec plaisir.${end}` },
  }[action];
}

/** Lien WhatsApp vers le client avec le message prêt, sauf s'il a décoché WhatsApp. */
export function groupWhatsappUrl(g: Pick<GroupRequest, "phone" | "whatsappOptIn">, text: string): string | null {
  if (!g.phone || g.whatsappOptIn === false) return null;
  return `https://wa.me/${g.phone.replace("+", "")}?text=${encodeURIComponent(text)}`;
}

/** Suivi d'un e-mail lié à la demande. */
export interface GroupMail {
  status: "queued" | "sent" | "failed";
  attempts: number;
  error?: string | null;
}

export interface GroupRequest {
  id: string;
  type: GroupType;
  persons: number;
  repas: boolean;
  /** YYYY-MM-DD, facultative. */
  date?: string;
  moment?: GroupMoment;
  name: string;
  /** E.164. Toujours présent, sauf sur les demandes de l'ancien formulaire (téléphone ou e-mail). */
  phone?: string;
  email?: string;
  /** Le client accepte la réponse sur WhatsApp. */
  whatsappOptIn?: boolean;
  locale: Locale;
  status: GroupStatus;
  /** Réponses envoyées au client, de la plus ancienne à la plus récente. */
  replies?: GroupReply[];
  createdAt: string;
  updatedAt: string;
  mail: { merchant: GroupMail; customer?: GroupMail };
  /** Vrai tant qu'un e-mail reste à envoyer (relancé par le cron). */
  mailPending: boolean;
}
