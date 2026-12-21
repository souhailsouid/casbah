"use client";

import { useEffect, useState } from "react";
import { FORFAITS, type Reservation, formatHour } from "@casbah/shared";
import { dateLabel } from "./ReservationRow";
import ConfirmDialog from "./ConfirmDialog";
import { useToast } from "./AdminShell";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";

type TemplateId = "annulation" | "autre_creneau" | "rappel" | "libre";

const LABELS: Record<TemplateId, string> = {
  annulation: "Annulation par le restaurant",
  autre_creneau: "Proposer un autre créneau",
  rappel: "Rappel avant la visite",
  libre: "Message libre",
};

/** Modèle proposé par défaut selon l'état de la réservation. */
function defaultTemplate(r: Reservation): TemplateId {
  if (r.status === "cancelled") return "annulation";
  if (r.status === "declined") return "autre_creneau";
  if (r.status === "confirmed") return "rappel";
  return "libre";
}

/** Dernier motif saisi (refus ou annulation), pour pré-remplir le message. */
function lastReason(r: Reservation): string | undefined {
  return [...(r.history ?? [])].reverse().find((h) => h.to === r.status)?.reason;
}

function buildText(id: TemplateId, r: Reservation): string {
  const prenom = r.customer.name.trim().split(/\s+/)[0] ?? r.customer.name;
  const l = dateLabel(r.date);
  const quand = `${l.dow} ${l.day} ${l.month} à ${formatHour(r.hour)}`;
  const motif = lastReason(r);
  const signature = "\n\nL'équipe de La Casbah\nhttps://la-casbah.eu";
  switch (id) {
    case "annulation":
      return `Bonjour ${prenom},\n\nNous sommes désolés : nous sommes contraints d'annuler votre réservation du ${quand}${motif ? ` (${motif})` : ""}.\nToutes nos excuses pour ce contretemps. Nous serions ravis de vous accueillir à une autre date : vous pouvez reprendre un créneau sur notre site ou nous répondre directement.${signature}`;
    case "autre_creneau":
      return `Bonjour ${prenom},\n\nVotre créneau du ${quand} n'est malheureusement pas disponible${motif ? ` (${motif})` : ""}.\nPouvons-nous vous proposer un autre moment ? Répondez simplement à ce message avec vos disponibilités.${signature}`;
    case "rappel":
      return `Bonjour ${prenom},\n\nNous vous attendons le ${quand} pour ${FORFAITS[r.forfait].nom} (${r.persons} pers.). Pensez à votre maillot de bain, et à arriver 10 minutes en avance.\nÀ très bientôt !${signature}`;
    default:
      return `Bonjour ${prenom},\n\n${signature.trimStart()}`;
  }
}

const SUBJECTS: Record<TemplateId, string> = {
  annulation: "Annulation de votre réservation",
  autre_creneau: "Votre demande de réservation",
  rappel: "À très bientôt à La Casbah",
  libre: "Votre réservation",
};

function buildSubject(id: TemplateId, r: Reservation): string {
  const l = dateLabel(r.date);
  return `${SUBJECTS[id]} — ${l.dow} ${l.day} ${l.month} à ${formatHour(r.hour)}`;
}

/**
 * Contacter le client hors notifications automatiques : messages prêts à l'emploi, modifiables.
 * E-mail : envoyé par l'API (Resend, depuis reservations@la-casbah.eu, réponse vers le restaurant), journalisé dans la fiche.
 * WhatsApp et appel : ouverts sur l'appareil du marchand (l'API WhatsApp n'est pas encore configurée).
 */
export default function ContactCustomer({ r, onSent }: { r: Reservation; onSent?: () => void }) {
  const toast = useToast();
  const [tpl, setTpl] = useState<TemplateId>(() => defaultTemplate(r));
  const [text, setText] = useState(() => buildText(defaultTemplate(r), r));
  const [subjectText, setSubjectText] = useState(() => buildSubject(defaultTemplate(r), r));
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    try {
      await adminApi.message(r.id, subjectText.trim(), text.trim());
      toast(`E-mail envoyé à ${r.customer.email}.`);
      setAsking(false);
      onSent?.();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setSending(false);
    }
  };

  // Statut changé (ex. annulation) : on repropose le modèle adapté.
  useEffect(() => {
    const t = defaultTemplate(r);
    setTpl(t);
    setText(buildText(t, r));
    setSubjectText(buildSubject(t, r));
  }, [r]);

  const phoneDigits = r.customer.phone.replace(/[^\d]/g, "");

  return (
    <div className="adm-contact">
      <h2>CONTACTER LE CLIENT</h2>
      <div className="presets" role="group" aria-label="Modèles de message">
        {(Object.keys(LABELS) as TemplateId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={"chip" + (tpl === id ? " on" : "")}
            onClick={() => {
              setTpl(id);
              setText(buildText(id, r));
              setSubjectText(buildSubject(id, r));
            }}
          >
            {LABELS[id]}
          </button>
        ))}
      </div>
      {r.customer.email && (
        <label className="subj">
          <span>OBJET DE L'E-MAIL</span>
          <input type="text" value={subjectText} maxLength={150} onChange={(e) => setSubjectText(e.target.value)} />
        </label>
      )}
      <textarea rows={7} value={text} maxLength={3000} onChange={(e) => setText(e.target.value)} aria-label="Message au client" />
      <p className="muted small">
        {r.customer.email
          ? `E-mail : envoyé directement depuis reservations@la-casbah.eu, aux couleurs de La Casbah ; si le client répond, la réponse arrive sur l'adresse du restaurant. WhatsApp : s'ouvre sur votre appareil avec le message pré-rempli.`
          : "Ce client n'a pas laissé d'e-mail : contactez-le par WhatsApp ou par téléphone."}
      </p>
      <div className="btns">
        {r.customer.email && (
          <button type="button" className="btn sm" disabled={sending || subjectText.trim().length < 3 || text.trim().length < 5} onClick={() => setAsking(true)}>
            <span>ENVOYER PAR E-MAIL</span>
          </button>
        )}
        <a className={"btn sm" + (r.customer.email ? " ghost" : "")} href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          <span>WHATSAPP</span>
        </a>
        <a className="btn sm ghost" href={`tel:${r.customer.phone}`}>
          <span>APPELER</span>
        </a>
      </div>

      <ConfirmDialog
        open={asking}
        title={
          <>
            Envoyer l'<em>e-mail</em>
          </>
        }
        summary={`À ${r.customer.name} · ${r.customer.email ?? ""}`}
        body={`Objet : « ${subjectText.trim()} ». Le message part immédiatement depuis reservations@la-casbah.eu et apparaîtra dans les notifications de la fiche.`}
        confirmLabel="ENVOYER"
        busy={sending}
        onClose={() => setAsking(false)}
        onConfirm={send}
      />
    </div>
  );
}
