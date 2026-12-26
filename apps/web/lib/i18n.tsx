"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import DICT from "@/data/traductions.json";

export type Lang = "fr" | "en" | "ar";
const LANGS: Lang[] = ["fr", "en", "ar"];
const STORAGE_KEY = "casbah-lang";

/** Dictionnaire : clé = texte français, valeur = [en, ar]. */
const P = DICT as unknown as Record<string, [string, string]>;
const norm = (s: string) => s.replace(/ /g, " ").trim();
const PN: Record<string, [string, string]> = {};
for (const k of Object.keys(P)) PN[norm(k)] = P[k];

/** Remplace {n}, {r}… dans une phrase traduite : fill(t("Encore {n}"), { n: 3 }). */
export function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Date longue dans la langue du site (chiffres latins aussi en arabe). */
export function dateLongue(d: Date, lang: Lang, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : lang === "en" ? "en-GB" : "fr-FR", o).format(d);
}

/** Textes dynamiques (dates, formulaires, messages) par langue. */
export type Bundle = {
  jours: string[];
  mois: string[];
  aff: [string, string, string];
  continuer: string;
  enCours: string;
  payerAcompte: (d: number) => string;
  payer: (a: number) => string;
  resaDone: (nom: string, pers: number, j: string, dt: number, m: string, h: string, dep: number) => string;
  giftDone: (amt: number, pour: string, de: string) => string;
  giftDest: (p: string) => string;
  devisDone: (t: string, p: number, avecRepas: boolean) => string;
  espaces: [{ nom: string; d: string }, { nom: string; d: string }];
  payNames: [string, string, string];
  payDs: [string, string, string];
  recap: { rituel: string; espace: string; date: string; personnes: string; acompte: string; reste: string; total: string; femmes: string; hommes: string };
  reste: (r: number, t: number) => string;
  hintJour: string;
  hintAff: string;
  /** « L'Évasion Complète pour deux » (carte cadeau). */
  pourDeux: (nom: string) => string;
  /** Repères de prix sous les montants de carte cadeau. */
  reperes: (entree: number, rituel: number, evasion: number) => string;
  /** Moment de la journée (demande de devis groupes). */
  moments: string[];
  types: string[];
  repas: [string, string];
  /** Réservation réelle (API) */
  envoyer: string;
  envoiEnCours: string;
  optIn: string;
  emailLabel: string;
  depositNote: (dep: number) => string;
  resaSent: (nom: string, j: string, dt: number, m: string, h: string, viaWhatsapp: boolean, viaEmail: boolean) => string;
  errGeneric: string;
  errFull: string;
  errDuplicate: string;
  errPhone: string;
  /** Champ « téléphone ou e-mail » illisible (devis groupes). */
  errContact: string;
  slotFull: string;
  /** Écran de relecture avant envoi */
  verifier: string;
  review: {
    q1: string; q2: string; intro: string; resa: string; contact: string; modifier: string;
    nom: string; tel: string; email: string; sendTo: string; noEmail: string; whatsapp: string;
  };
  emailInvalid: string;
  emailSuggest: string;
};

const B: Record<Lang, Bundle> = {
  fr: {
    jours: ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"],
    mois: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
    aff: ["Calme", "Modéré", "Chargé"],
    continuer: "CONTINUER",
    enCours: "PAIEMENT EN COURS…",
    payerAcompte: (d) => "PAYER L'ACOMPTE — " + d + " €",
    payer: (a) => "PAYER — " + a + " €",
    resaDone: (nom, pers, j, dt, m, h, dep) =>
      `${nom} · ${pers} pers. · ${j} ${dt} ${m} à ${h}. Acompte de ${dep} € réglé (démo) — il sera déduit de votre note sur place. Confirmation par SMS dans quelques minutes.`,
    giftDone: (amt, pour, de) =>
      `La carte de ${amt} € pour ${pour}${de ? " (de la part de " + de + ")" : ""} vient d'être envoyée par e-mail (démo) — un PDF élégant, valable 12 mois, à imprimer ou à transférer.`,
    giftDest: (p) => (p ? "Pour " + p + " — envoyée immédiatement par e-mail" : "Envoyée immédiatement par e-mail"),
    devisDone: (t, p, avecRepas) =>
      `${t} · ${p} personnes · ${avecRepas ? "avec repas" : "sans repas"} — nous revenons vers vous sous 24 h avec une proposition et un devis.`,
    espaces: [
      { nom: "Espace Femmes", d: "mar 10h–22h · mer–lun 9h–14h30" },
      { nom: "Espace Hommes", d: "tous les jours 15h–22h · fermé le mardi" },
    ],
    payNames: ["Carte bancaire", "Apple Pay", "PayPal"],
    payDs: ["Visa · Mastercard · CB", "Paiement en un geste", "Compte PayPal"],
    recap: { rituel: "Rituel", espace: "Espace", date: "Date", personnes: "Personnes", acompte: "Acompte en ligne (déduit sur place)", reste: "Reste à régler sur place", total: "TOTAL", femmes: "Femmes", hommes: "Hommes" },
    reste: (r, t) => `Reste ${r} € à régler sur place — total ${t} €`,
    hintJour: "Choisissez d'abord un jour.",
    hintAff: "L'indicateur sous chaque heure estime l'affluence — venez sur les créneaux calmes pour une expérience plus sereine.",
    pourDeux: (nom) => `${nom} pour deux`,
    reperes: (e, r, v) => `Repères : ${e} € l'entrée aux bains · ${r} € le rituel avec gommage et massage · ${v} € le rituel + repas.`,
    moments: ["En matinée", "Le midi", "L'après-midi", "En soirée"],
    types: ["EVJF", "Anniversaire", "Équipe & CSE", "Autre"],
    repas: ["Avec repas au restaurant", "Sans repas"],
    envoyer: "ENVOYER LA DEMANDE",
    envoiEnCours: "ENVOI…",
    optIn: "Recevoir la confirmation sur WhatsApp à ce numéro",
    emailLabel: "E-MAIL (FACULTATIF)",
    depositNote: (dep) => `Acompte de ${dep} € réglé sur place, déduit de votre note.`,
    resaSent: (nom, j, dt, m, h, wa, em) =>
      `${nom} · ${j} ${dt} ${m} à ${h}. Nous confirmons votre créneau sous 2 heures${em ? " par e-mail" : wa ? " par WhatsApp" : " par téléphone"}.`,
    errGeneric: "Envoi impossible pour le moment. Réessayez ou appelez-nous.",
    errFull: "Ce créneau vient de se remplir. Choisissez-en un autre.",
    errDuplicate: "Une demande existe déjà pour ce numéro sur ce créneau.",
    errContact: "Indiquez un téléphone (06 12 34 56 78) ou un e-mail complet (prenom@gmail.com).",
    errPhone: "Numéro de téléphone illisible (ex. 06 12 34 56 78).",
    slotFull: "COMPLET",
    verifier: "VÉRIFIER",
    review: {
      q1: "Tout est ",
      q2: "juste",
      intro: "Relisez vos informations avant d'envoyer la demande.",
      resa: "VOTRE RÉSERVATION",
      contact: "VOS COORDONNÉES",
      modifier: "Modifier",
      nom: "Nom",
      tel: "Téléphone",
      email: "E-mail",
      sendTo: "La confirmation sera envoyée à cette adresse.",
      noEmail: "Sans e-mail, vous ne recevrez pas de confirmation écrite. Ajoutez-en un si possible.",
      whatsapp: "Confirmation aussi demandée sur WhatsApp",
    },
    emailInvalid: "Adresse e-mail incomplète (ex. prenom@gmail.com).",
    emailSuggest: "Vouliez-vous dire",
  },
  en: {
    jours: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    mois: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    aff: ["Quiet", "Moderate", "Busy"],
    continuer: "CONTINUE",
    enCours: "PROCESSING PAYMENT…",
    payerAcompte: (d) => "PAY THE DEPOSIT — €" + d,
    payer: (a) => "PAY — €" + a,
    resaDone: (nom, pers, j, dt, m, h, dep) =>
      `${nom} · ${pers} people · ${j} ${dt} ${m} at ${h}. €${dep} deposit paid (demo) — it will be deducted from your bill on site. SMS confirmation in a few minutes.`,
    giftDone: (amt, pour, de) =>
      `The €${amt} card for ${pour}${de ? " (from " + de + ")" : ""} has just been sent by e-mail (demo) — an elegant PDF, valid 12 months.`,
    giftDest: (p) => (p ? "For " + p + " — sent instantly by e-mail" : "Sent instantly by e-mail"),
    devisDone: (t, p, avecRepas) =>
      `${t} · ${p} people · ${avecRepas ? "with meal" : "without meal"} — we will get back to you within 24h with a proposal and a quote.`,
    espaces: [
      { nom: "Women's area", d: "Tue 10am–10pm · Wed–Mon 9am–2:30pm" },
      { nom: "Men's area", d: "every day 3pm–10pm · closed Tuesdays" },
    ],
    payNames: ["Bank card", "Apple Pay", "PayPal"],
    payDs: ["Visa · Mastercard", "One-tap payment", "PayPal account"],
    recap: { rituel: "Ritual", espace: "Area", date: "Date", personnes: "People", acompte: "Online deposit (deducted on site)", reste: "Balance due on site", total: "TOTAL", femmes: "Women", hommes: "Men" },
    reste: (r, t) => `€${r} left to pay on site — total €${t}`,
    hintJour: "Pick a day first.",
    hintAff: "The indicator under each hour estimates how busy it is — pick quiet slots for a more serene experience.",
    pourDeux: (nom) => `${nom} for two`,
    reperes: (e, r, v) => `As a guide: €${e} baths entry · €${r} ritual with scrub and massage · €${v} ritual + meal.`,
    moments: ["Morning", "Lunchtime", "Afternoon", "Evening"],
    types: ["Hen party", "Birthday", "Team & Corporate", "Other"],
    repas: ["With a meal at the restaurant", "Without meal"],
    envoyer: "SEND REQUEST",
    envoiEnCours: "SENDING…",
    optIn: "Receive the confirmation on WhatsApp at this number",
    emailLabel: "E-MAIL (OPTIONAL)",
    depositNote: (dep) => `€${dep} deposit paid on site, deducted from your bill.`,
    resaSent: (nom, j, dt, m, h, wa, em) =>
      `${nom} · ${j} ${dt} ${m} at ${h}. We will confirm your slot within 2 hours${em ? " by e-mail" : wa ? " on WhatsApp" : " by phone"}.`,
    errGeneric: "We could not send your request. Try again or call us.",
    errFull: "This slot just filled up. Please pick another one.",
    errDuplicate: "A request already exists for this number on this slot.",
    errContact: "Enter a phone number (+33 6 12 34 56 78) or a full email (name@gmail.com).",
    errPhone: "Phone number not recognised (e.g. +33 6 12 34 56 78).",
    slotFull: "FULL",
    verifier: "REVIEW",
    review: {
      q1: "Is everything ",
      q2: "right",
      intro: "Please check your details before sending the request.",
      resa: "YOUR BOOKING",
      contact: "YOUR DETAILS",
      modifier: "Edit",
      nom: "Name",
      tel: "Phone",
      email: "E-mail",
      sendTo: "The confirmation will be sent to this address.",
      noEmail: "Without an e-mail you will not receive a written confirmation. Please add one if you can.",
      whatsapp: "Confirmation also requested on WhatsApp",
    },
    emailInvalid: "Incomplete e-mail address (e.g. name@gmail.com).",
    emailSuggest: "Did you mean",
  },
  ar: {
    jours: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
    mois: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
    aff: ["هادئ", "متوسط", "مزدحم"],
    continuer: "متابعة",
    enCours: "جارٍ الدفع…",
    payerAcompte: (d) => "ادفع العربون — " + d + " €",
    payer: (a) => "ادفع — " + a + " €",
    resaDone: (nom, pers, j, dt, m, h, dep) =>
      `${nom} · ${pers} أشخاص · ${j} ${dt} ${m} الساعة ${h}. تم دفع عربون ${dep} € (تجريبي) — سيُخصم من فاتورتك في المكان. تأكيد عبر رسالة نصية خلال دقائق.`,
    giftDone: (amt, pour, de) =>
      `بطاقة ${amt} € لـ ${pour}${de ? " (من طرف " + de + ")" : ""} أُرسلت للتو بالبريد الإلكتروني (تجريبي) — PDF أنيق صالح 12 شهرًا.`,
    giftDest: (p) => (p ? "لـ " + p + " — تُرسل فورًا بالبريد الإلكتروني" : "تُرسل فورًا بالبريد الإلكتروني"),
    devisDone: (t, p, avecRepas) =>
      `${t} · ${p} أشخاص · ${avecRepas ? "مع وجبة" : "بدون وجبة"} — نعود إليكم خلال 24 ساعة بعرض وسعر.`,
    espaces: [
      { nom: "قسم النساء", d: "الثلاثاء 10–22 · الأربعاء–الاثنين 9–14:30" },
      { nom: "قسم الرجال", d: "يوميًا 15–22 · مغلق الثلاثاء" },
    ],
    payNames: ["بطاقة بنكية", "Apple Pay", "PayPal"],
    payDs: ["Visa · Mastercard", "دفع بلمسة واحدة", "حساب PayPal"],
    recap: { rituel: "الطقس", espace: "القسم", date: "التاريخ", personnes: "الأشخاص", acompte: "العربون عبر الإنترنت (يُخصم في المكان)", reste: "المتبقي يُدفع في المكان", total: "المجموع", femmes: "النساء", hommes: "الرجال" },
    reste: (r, t) => `يتبقى ${r} € تُدفع في المكان — المجموع ${t} €`,
    hintJour: "اختر يومًا أولًا.",
    hintAff: "المؤشر تحت كل ساعة يقدّر الازدحام — اختر الأوقات الهادئة لتجربة أكثر سكينة.",
    pourDeux: (nom) => `${nom} لشخصين`,
    reperes: (e, r, v) => `للاسترشاد: ${e} € دخول الحمّامات · ${r} € الطقس مع التقشير والتدليك · ${v} € الطقس + وجبة.`,
    moments: ["صباحًا", "وقت الغداء", "بعد الظهر", "مساءً"],
    types: ["حفلة عزوبية", "عيد ميلاد", "فريق عمل وشركات", "أخرى"],
    repas: ["مع وجبة في المطعم", "بدون وجبة"],
    envoyer: "إرسال الطلب",
    envoiEnCours: "جارٍ الإرسال…",
    optIn: "استلام التأكيد عبر واتساب على هذا الرقم",
    emailLabel: "البريد الإلكتروني (اختياري)",
    depositNote: (dep) => `عربون ${dep} € يُدفع في المكان ويُخصم من فاتورتك.`,
    resaSent: (nom, j, dt, m, h, wa, em) =>
      `${nom} · ${j} ${dt} ${m} الساعة ${h}. سنؤكد موعدك خلال ساعتين${em ? " بالبريد الإلكتروني" : wa ? " عبر واتساب" : " هاتفيًا"}.`,
    errGeneric: "تعذّر الإرسال حاليًا. حاول مجددًا أو اتصل بنا.",
    errFull: "امتلأ هذا الموعد للتو. اختر موعدًا آخر.",
    errDuplicate: "يوجد طلب سابق بهذا الرقم على هذا الموعد.",
    errContact: "أدخل رقم هاتف (+33 6 12 34 56 78) أو بريدًا كاملًا (name@gmail.com).",
    errPhone: "رقم الهاتف غير مقروء (مثال: +33 6 12 34 56 78).",
    slotFull: "ممتلئ",
    verifier: "مراجعة",
    review: {
      q1: "هل كل شيء ",
      q2: "صحيح",
      intro: "راجع معلوماتك قبل إرسال الطلب.",
      resa: "حجزك",
      contact: "بياناتك",
      modifier: "تعديل",
      nom: "الاسم",
      tel: "الهاتف",
      email: "البريد الإلكتروني",
      sendTo: "سيتم إرسال التأكيد إلى هذا العنوان.",
      noEmail: "بدون بريد إلكتروني لن تتلقى تأكيدًا مكتوبًا. أضفه إن أمكن.",
      whatsapp: "طلب التأكيد أيضًا عبر واتساب",
    },
    emailInvalid: "عنوان البريد الإلكتروني غير مكتمل (مثال: name@gmail.com).",
    emailSuggest: "هل تقصد",
  },
};

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Traduit un texte français (retourne le texte tel quel s'il n'a pas de traduction). */
  t: (fr: string) => string;
  /** « ? » de la langue : espace insécable en français, « ؟ » en arabe. */
  q: string;
  b: Bundle;
};

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("fr");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
      if (saved && LANGS.includes(saved)) setLangState(saved);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    if (!LANGS.includes(l)) return;
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
  }, []);

  const t = useCallback(
    (fr: string) => {
      if (lang === "fr") return fr;
      const tr = PN[norm(fr)];
      if (!tr) {
        // Texte sans traduction : signalé en développement, affiché en français en ligne.
        if (process.env.NODE_ENV !== "production" && /\p{L}{2}/u.test(fr)) console.warn(`[i18n] sans traduction : ${fr}`);
        return fr;
      }
      const idx = lang === "en" ? 0 : 1;
      const lead = fr.match(/^\s*/)?.[0] ?? "";
      const trail = fr.match(/\s*$/)?.[0] ?? "";
      return lead + tr[idx] + trail;
    },
    [lang],
  );

  const value = useMemo<Ctx>(() => ({ lang, setLang, t, q: lang === "fr" ? "\u00a0?" : lang === "ar" ? "؟" : "?", b: B[lang] }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n doit être utilisé dans <I18nProvider>");
  return ctx;
}
