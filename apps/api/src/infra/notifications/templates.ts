import { formatHour as formatSlot, type Locale, type NotificationEvent, type Reservation } from "@casbah/shared";
import { currentOffer } from "../../domain/restaurant.js";
import { config } from "../../config.js";
import type { EmailTicket } from "../../emails/reservation-email.js";

export type Audience = "customer" | "merchant";

export interface Message {
  /** Nom du template WhatsApp approuvé chez Meta + code langue + paramètres positionnels du corps. */
  whatsapp: { template: string; language: string; params: string[] };
  /** Sujet et contenu structuré pour l'e-mail (rendu par React Email). */
  email: {
    subject: string;
    title: string;
    lines: string[];
    cta?: { label: string; url: string };
    secondary?: { label: string; url: string; hint?: string };
    ticket?: EmailTicket;
    notes?: { title: string; items: string[] };
  };
  /** Version texte (mode console, journal). */
  text: string;
}

const ESPACE_LABEL: Record<Locale, Record<"femmes" | "hommes", string>> = {
  fr: { femmes: "Espace Femmes", hommes: "Espace Hommes" },
  en: { femmes: "Women's area", hommes: "Men's area" },
  ar: { femmes: "قسم النساء", hommes: "قسم الرجال" },
};

const WA_LANG: Record<Locale, string> = { fr: "fr", en: "en", ar: "ar" };

export function formatDate(date: string, locale: Locale, timezone = "Europe/Paris"): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : locale === "en" ? "en-GB" : "fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: timezone,
  }).format(dt);
}

/** Jour de semaine, numéro et mois séparés (billet de l'e-mail). */
export function dateParts(date: string, locale: Locale, timezone = "Europe/Paris"): { dow: string; day: string; month: string } {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  const loc = locale === "ar" ? "ar-EG" : locale === "en" ? "en-GB" : "fr-FR";
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { ...o, timeZone: timezone }).format(dt);
  return { dow: f({ weekday: "long" }), day: f({ day: "numeric" }), month: f({ month: "long" }) };
}

export function formatHour(hour: number, locale: Locale): string {
  return formatSlot(hour, locale !== "fr");
}

export function adminUrl(reservationId?: string): string {
  return `${config.webUrl}/admin${reservationId ? `/reservation?id=${reservationId}` : ""}`;
}

export function cancelUrl(reservationId: string, token: string): string {
  return `${config.webUrl}/annulation?id=${encodeURIComponent(reservationId)}&token=${encodeURIComponent(token)}`;
}

const MESSAGE_EYEBROW: Record<Reservation["status"], string> = {
  pending: "VOTRE DEMANDE",
  confirmed: "VOTRE RÉSERVATION",
  declined: "VOTRE DEMANDE",
  cancelled: "RÉSERVATION ANNULÉE",
  no_show: "VOTRE RÉSERVATION",
  completed: "VOTRE VISITE",
};

/** Message rédigé par le marchand (en français) : son texte, puis le billet de la réservation concernée. */
export function buildCustomMessage(r: Reservation, c: { subject: string; text: string }): Message {
  const T = TEXTS.fr;
  const parts = dateParts(r.date, "fr");
  return {
    whatsapp: { template: "", language: "fr", params: [] },
    email: {
      subject: c.subject,
      title: "Un message de La Casbah",
      lines: c.text.split("\n").map((l) => l.trim()).filter(Boolean),
      ticket: {
        eyebrow: MESSAGE_EYEBROW[r.status],
        ...parts,
        hour: formatHour(r.hour, "fr"),
        rows: [
          { label: T.labelRitual, value: currentOffer(r.forfait).titre },
          { label: T.labelSpace, value: ESPACE_LABEL.fr[r.espace] },
          { label: T.labelGuests, value: String(r.persons) },
        ],
        reference: `${T.labelRef} ${r.id.slice(0, 8).toUpperCase()}`,
      },
    },
    text: c.text.slice(0, 300),
  };
}

/** Construit le message d'un événement pour un destinataire donné. */
export function buildMessage(
  event: NotificationEvent,
  audience: Audience,
  r: Reservation,
  opts: { cancelToken?: string; reason?: string; byRestaurant?: boolean; merchantName: string } = { merchantName: "La Casbah" },
): Message {
  const locale: Locale = audience === "merchant" ? "fr" : r.customer.locale;
  const date = formatDate(r.date, locale);
  const hour = formatHour(r.hour, locale);
  const forfait = currentOffer(r.forfait).titre;
  const espace = ESPACE_LABEL[locale][r.espace];
  const persons = String(r.persons);
  const name = r.customer.name;
  const cancel = opts.cancelToken ? cancelUrl(r.id, opts.cancelToken) : undefined;
  const lang = WA_LANG[locale];

  if (audience === "merchant") {
    const url = adminUrl(r.id);
    const base = `${name} · ${persons} pers. · ${date} ${hour} · ${forfait} · ${espace} · ${r.customer.phone}`;
    switch (event) {
      case "reservation.received":
        return {
          whatsapp: { template: "casbah_merchant_new_request", language: "fr", params: [name, persons, `${date} ${hour}`, forfait, espace, r.customer.phone] },
          email: {
            subject: `Nouvelle demande : ${name}, ${date} ${hour}`,
            title: "Nouvelle demande de réservation",
            lines: [base, r.notes ? `Note du client : ${r.notes}` : "", "À confirmer ou refuser depuis l'interface."].filter(Boolean),
            cta: { label: "Ouvrir la demande", url },
          },
          text: `Nouvelle demande — ${base} — ${url}`,
        };
      case "reservation.cancelled":
        return {
          whatsapp: { template: "casbah_merchant_cancelled", language: "fr", params: [name, `${date} ${hour}`, persons] },
          email: { subject: `Annulation : ${name}, ${date} ${hour}`, title: "Réservation annulée par le client", lines: [base], cta: { label: "Voir", url } },
          text: `Annulation client — ${base}`,
        };
      default:
        throw new Error(`Pas de message marchand pour ${event}`);
    }
  }

  // Client
  if (event === "reservation.message") throw new Error("Message libre : utiliser buildCustomMessage");
  const T = TEXTS[locale];
  const firstName = name.split(/\s+/)[0] ?? name;
  const parts = dateParts(r.date, locale);
  const ticket = (eyebrow: string): EmailTicket => ({
    eyebrow,
    ...parts,
    hour,
    rows: [
      { label: T.labelRitual, value: forfait },
      { label: T.labelSpace, value: espace },
      { label: T.labelGuests, value: persons },
    ],
    reference: `${T.labelRef} ${r.id.slice(0, 8).toUpperCase()}`,
  });
  switch (event) {
    case "reservation.received":
      return {
        whatsapp: { template: "casbah_reservation_received", language: lang, params: [name, `${date} ${hour}`, persons, forfait] },
        email: { subject: T.receivedSubject, title: T.receivedTitle, lines: [T.hello(name), T.receivedBody], ticket: ticket(T.receivedEyebrow) },
        text: `${T.receivedTitle} — ${T.summary(date, hour, persons, forfait, espace)}`,
      };
    case "reservation.confirmed":
      return {
        whatsapp: { template: "casbah_reservation_confirmed", language: lang, params: [name, `${date} ${hour}`, persons, forfait, espace, cancel ?? T.cancelByPhone] },
        email: {
          subject: T.confirmedSubject(date, hour),
          title: T.confirmedHeadline(firstName),
          lines: [T.confirmedLead],
          ticket: ticket(T.confirmedEyebrow),
          notes: { title: T.prepareTitle, items: T.prepareItems(r.depositDue) },
          secondary: cancel ? { hint: T.cancelHint, label: T.cancelCta, url: cancel } : undefined,
          ...(cancel ? {} : { lines: [T.confirmedLead, T.cancelByPhone] }),
        },
        text: `${T.confirmedTitle} — ${T.summary(date, hour, persons, forfait, espace)}${cancel ? ` — ${cancel}` : ""}`,
      };
    case "reservation.declined":
      return {
        whatsapp: { template: "casbah_reservation_declined", language: lang, params: [name, `${date} ${hour}`, opts.reason ?? T.declinedDefaultReason] },
        email: {
          subject: T.declinedSubject,
          title: T.declinedTitle,
          lines: [T.hello(name), T.declinedBody(date, hour), opts.reason ? `${T.reasonLabel} ${opts.reason}` : ""].filter(Boolean),
          cta: { label: T.rebookCta, url: `${config.webUrl}/#bains` },
        },
        text: `${T.declinedTitle} — ${date} ${hour}`,
      };
    case "reservation.cancelled":
      if (opts.byRestaurant) {
        // Annulation décidée par le restaurant : excuses, motif, invitation à reprendre un créneau.
        return {
          whatsapp: { template: "casbah_reservation_cancelled", language: lang, params: [name, `${date} ${hour}`] },
          email: {
            subject: T.cancelledByUsSubject(date, hour),
            title: T.cancelledByUsTitle,
            lines: [T.hello(name), T.cancelledByUsBody(date, hour), opts.reason ? `${T.reasonLabel} ${opts.reason}` : "", T.cancelledByUsApology].filter(Boolean),
            ticket: ticket(T.cancelledByUsEyebrow),
            cta: { label: T.rebookCta, url: `${config.webUrl}/#bains` },
          },
          text: `${T.cancelledByUsTitle} — ${date} ${hour}${opts.reason ? ` — ${opts.reason}` : ""}`,
        };
      }
      return {
        whatsapp: { template: "casbah_reservation_cancelled", language: lang, params: [name, `${date} ${hour}`] },
        email: { subject: T.cancelledSubject, title: T.cancelledTitle, lines: [T.hello(name), T.cancelledBody(date, hour)] },
        text: `${T.cancelledTitle} — ${date} ${hour}`,
      };
    case "reservation.reminder":
      return {
        whatsapp: { template: "casbah_reservation_reminder", language: lang, params: [name, hour, forfait, espace] },
        email: {
          subject: T.reminderSubject(hour),
          title: T.reminderTitle,
          lines: [T.hello(name), T.reminderBody],
          ticket: ticket(T.reminderEyebrow),
          secondary: cancel ? { hint: T.cancelHint, label: T.cancelCta, url: cancel } : undefined,
        },
        text: `${T.reminderTitle} — ${date} ${hour}`,
      };
  }
}

const TEXTS: Record<Locale, {
  hello: (n: string) => string;
  summary: (d: string, h: string, p: string, f: string, e: string) => string;
  receivedSubject: string; receivedTitle: string; receivedBody: string;
  confirmedSubject: (d: string, h: string) => string; confirmedTitle: string; confirmedBody: (dep: number) => string; cancelCta: string; cancelByPhone: string;
  declinedSubject: string; declinedTitle: string; declinedBody: (d: string, h: string) => string; declinedDefaultReason: string; reasonLabel: string; rebookCta: string;
  cancelledSubject: string; cancelledTitle: string; cancelledBody: (d: string, h: string) => string;
  reminderSubject: (h: string) => string; reminderTitle: string; reminderBody: string;
  receivedEyebrow: string; confirmedEyebrow: string; reminderEyebrow: string;
  confirmedHeadline: (firstName: string) => string; confirmedLead: string;
  labelRitual: string; labelSpace: string; labelGuests: string; labelRef: string;
  prepareTitle: string; prepareItems: (deposit: number) => string[]; cancelHint: string;
  cancelledByUsSubject: (d: string, h: string) => string; cancelledByUsTitle: string; cancelledByUsEyebrow: string;
  cancelledByUsBody: (d: string, h: string) => string; cancelledByUsApology: string;
}> = {
  fr: {
    cancelledByUsSubject: (d, h) => `Annulation de votre réservation du ${d} à ${h} — La Casbah`,
    cancelledByUsTitle: "Nous sommes désolés",
    cancelledByUsEyebrow: "RÉSERVATION ANNULÉE",
    cancelledByUsBody: (d, h) => `Nous sommes contraints d'annuler votre réservation du ${d} à ${h}.`,
    cancelledByUsApology: "Toutes nos excuses pour ce contretemps. Nous serions heureux de vous accueillir à une autre date.",
    receivedEyebrow: "DEMANDE REÇUE",
    confirmedEyebrow: "RÉSERVATION CONFIRMÉE",
    reminderEyebrow: "C'EST DEMAIN",
    confirmedHeadline: (n) => `À très bientôt, ${n}.`,
    confirmedLead: "Votre moment au hammam est réservé. Nous avons hâte de vous accueillir. L'invitation est jointe à cet e-mail pour l'ajouter à votre agenda.",
    labelRitual: "RITUEL",
    labelSpace: "ESPACE",
    labelGuests: "PERSONNES",
    labelRef: "RÉFÉRENCE",
    prepareTitle: "À PRÉVOIR",
    prepareItems: (dep) => ["Arrivez 10 minutes avant l'heure du rendez-vous.", "Maillot de bain et serviette sont les bienvenus, le reste est fourni.", ...(dep > 0 ? [`Un acompte de ${dep} € vous sera demandé sur place, déduit de votre note.`] : [])],
    cancelHint: "Un empêchement ? Prévenez-nous au moins 24 h avant :",
    hello: (n) => `Bonjour ${n},`,
    summary: (d, h, p, f, e) => `${d} à ${h} · ${p} personne(s) · ${f} · ${e}`,
    receivedSubject: "Votre demande de réservation à La Casbah",
    receivedTitle: "Demande bien reçue",
    receivedBody: "Nous vous confirmons votre créneau sous 2 heures.",
    confirmedSubject: (d, h) => `Réservation confirmée — ${d} à ${h}`,
    confirmedTitle: "Réservation confirmée",
    confirmedBody: (dep) => `Un acompte de ${dep} € vous sera demandé sur place, déduit de votre note. Pensez au maillot de bain.`,
    cancelCta: "Annuler ma réservation",
    cancelByPhone: "Pour annuler, appelez-nous au moins 24 h avant.",
    declinedSubject: "Créneau indisponible — La Casbah",
    declinedTitle: "Créneau indisponible",
    declinedBody: (d, h) => `Désolé, nous ne pouvons pas vous accueillir le ${d} à ${h}.`,
    declinedDefaultReason: "créneau complet",
    reasonLabel: "Motif :",
    rebookCta: "Choisir un autre créneau",
    cancelledSubject: "Réservation annulée — La Casbah",
    cancelledTitle: "Réservation annulée",
    cancelledBody: (d, h) => `Votre réservation du ${d} à ${h} est annulée. À bientôt à La Casbah.`,
    reminderSubject: (h) => `À demain ${h} — La Casbah`,
    reminderTitle: "Rappel : c'est demain",
    reminderBody: "Arrivez 10 minutes en avance. Maillot de bain et serviette sont les bienvenus, le reste est fourni.",
  },
  en: {
    cancelledByUsSubject: (d, h) => `Your booking on ${d} at ${h} has been cancelled — La Casbah`,
    cancelledByUsTitle: "We are sorry",
    cancelledByUsEyebrow: "BOOKING CANCELLED",
    cancelledByUsBody: (d, h) => `We have to cancel your booking on ${d} at ${h}.`,
    cancelledByUsApology: "We apologise for the inconvenience and would be delighted to welcome you on another date.",
    receivedEyebrow: "REQUEST RECEIVED",
    confirmedEyebrow: "BOOKING CONFIRMED",
    reminderEyebrow: "IT'S TOMORROW",
    confirmedHeadline: (n) => `See you soon, ${n}.`,
    confirmedLead: "Your hammam moment is booked and we look forward to welcoming you. The invitation is attached so you can add it to your calendar.",
    labelRitual: "RITUAL",
    labelSpace: "AREA",
    labelGuests: "GUESTS",
    labelRef: "REFERENCE",
    prepareTitle: "GOOD TO KNOW",
    prepareItems: (dep) => ["Please arrive 10 minutes before your slot.", "Swimsuit and towel welcome, everything else is provided.", ...(dep > 0 ? [`A €${dep} deposit will be requested on site and deducted from your bill.`] : [])],
    cancelHint: "Can't make it? Let us know at least 24h ahead:",
    hello: (n) => `Hello ${n},`,
    summary: (d, h, p, f, e) => `${d} at ${h} · ${p} guest(s) · ${f} · ${e}`,
    receivedSubject: "Your booking request at La Casbah",
    receivedTitle: "Request received",
    receivedBody: "We will confirm your slot within 2 hours.",
    confirmedSubject: (d, h) => `Booking confirmed — ${d} at ${h}`,
    confirmedTitle: "Booking confirmed",
    confirmedBody: (dep) => `A €${dep} deposit will be requested on site and deducted from your bill. Bring a swimsuit.`,
    cancelCta: "Cancel my booking",
    cancelByPhone: "To cancel, call us at least 24h in advance.",
    declinedSubject: "Slot unavailable — La Casbah",
    declinedTitle: "Slot unavailable",
    declinedBody: (d, h) => `Sorry, we cannot host you on ${d} at ${h}.`,
    declinedDefaultReason: "slot full",
    reasonLabel: "Reason:",
    rebookCta: "Pick another slot",
    cancelledSubject: "Booking cancelled — La Casbah",
    cancelledTitle: "Booking cancelled",
    cancelledBody: (d, h) => `Your booking on ${d} at ${h} is cancelled. See you soon at La Casbah.`,
    reminderSubject: (h) => `See you tomorrow at ${h} — La Casbah`,
    reminderTitle: "Reminder: it's tomorrow",
    reminderBody: "Please arrive 10 minutes early. Swimsuit and towel welcome, everything else is provided.",
  },
  ar: {
    cancelledByUsSubject: (d, h) => `إلغاء حجزك ليوم ${d} الساعة ${h} — لا كسبة`,
    cancelledByUsTitle: "نعتذر منك",
    cancelledByUsEyebrow: "تم إلغاء الحجز",
    cancelledByUsBody: (d, h) => `نضطر إلى إلغاء حجزك ليوم ${d} الساعة ${h}.`,
    cancelledByUsApology: "نعتذر عن هذا الإزعاج ويسعدنا استقبالك في موعد آخر.",
    receivedEyebrow: "تم استلام الطلب",
    confirmedEyebrow: "تم تأكيد الحجز",
    reminderEyebrow: "موعدك غدًا",
    confirmedHeadline: (n) => `إلى اللقاء قريبًا، ${n}.`,
    confirmedLead: "تم حجز لحظتك في الحمام ونتطلع لاستقبالك. الدعوة مرفقة بهذه الرسالة لإضافتها إلى تقويمك.",
    labelRitual: "الطقس",
    labelSpace: "القسم",
    labelGuests: "الأشخاص",
    labelRef: "المرجع",
    prepareTitle: "للتحضير",
    prepareItems: (dep) => ["يرجى الحضور قبل 10 دقائق من موعدك.", "لباس السباحة والمنشفة مرحب بهما، والباقي متوفر.", ...(dep > 0 ? [`سيُطلب عربون ${dep} € في المكان ويُخصم من فاتورتك.`] : [])],
    cancelHint: "هل لديك مانع؟ أخبرنا قبل 24 ساعة على الأقل:",
    hello: (n) => `مرحبًا ${n}،`,
    summary: (d, h, p, f, e) => `${d} الساعة ${h} · ${p} شخص · ${f} · ${e}`,
    receivedSubject: "طلب الحجز في لا كسبة",
    receivedTitle: "تم استلام طلبك",
    receivedBody: "سنؤكد موعدك خلال ساعتين.",
    confirmedSubject: (d, h) => `تم تأكيد الحجز — ${d} الساعة ${h}`,
    confirmedTitle: "تم تأكيد الحجز",
    confirmedBody: (dep) => `سيُطلب عربون ${dep} € في المكان ويُخصم من فاتورتك. لا تنسَ لباس السباحة.`,
    cancelCta: "إلغاء حجزي",
    cancelByPhone: "للإلغاء، اتصل بنا قبل 24 ساعة على الأقل.",
    declinedSubject: "الموعد غير متاح — لا كسبة",
    declinedTitle: "الموعد غير متاح",
    declinedBody: (d, h) => `نأسف، لا يمكننا استقبالك يوم ${d} الساعة ${h}.`,
    declinedDefaultReason: "الموعد ممتلئ",
    reasonLabel: "السبب:",
    rebookCta: "اختيار موعد آخر",
    cancelledSubject: "تم إلغاء الحجز — لا كسبة",
    cancelledTitle: "تم إلغاء الحجز",
    cancelledBody: (d, h) => `تم إلغاء حجزك ليوم ${d} الساعة ${h}. إلى اللقاء في لا كسبة.`,
    reminderSubject: (h) => `نراك غدًا الساعة ${h} — لا كسبة`,
    reminderTitle: "تذكير: موعدك غدًا",
    reminderBody: "يرجى الحضور قبل 10 دقائق. لباس السباحة والمنشفة مرحب بهما، والباقي متوفر.",
  },
};
