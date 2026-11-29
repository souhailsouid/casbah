"use client";

import { useEffect, useMemo, useState } from "react";
import { FORFAITS, type Reservation } from "@casbah/shared";
import { dateLabel } from "./ReservationRow";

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
  const quand = `${l.dow} ${l.day} ${l.month} à ${r.hour}h00`;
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

/**
 * Contacter le client hors notifications automatiques : messages prêts à l'emploi, modifiables,
 * envoyés depuis le téléphone ou la messagerie du marchand (WhatsApp, e-mail, appel). Rien n'est envoyé par l'API.
 */
export default function ContactCustomer({ r }: { r: Reservation }) {
  const [tpl, setTpl] = useState<TemplateId>(() => defaultTemplate(r));
  const [text, setText] = useState(() => buildText(defaultTemplate(r), r));

  // Statut changé (ex. annulation) : on repropose le modèle adapté.
  useEffect(() => {
    const t = defaultTemplate(r);
    setTpl(t);
    setText(buildText(t, r));
  }, [r]);

  const phoneDigits = r.customer.phone.replace(/[^\d]/g, "");
  const subject = useMemo(() => {
    const l = dateLabel(r.date);
    return `La Casbah — votre réservation du ${l.dow} ${l.day} ${l.month} à ${r.hour}h00`;
  }, [r]);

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
            }}
          >
            {LABELS[id]}
          </button>
        ))}
      </div>
      <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message au client" />
      <p className="muted small">Le message s'ouvre dans WhatsApp ou votre messagerie : vous pouvez encore le modifier avant de l'envoyer.</p>
      <div className="btns">
        <a className="btn sm" href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          <span>WHATSAPP</span>
        </a>
        {r.customer.email && (
          <a className="btn sm ghost" href={`mailto:${r.customer.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`}>
            <span>E-MAIL</span>
          </a>
        )}
        <a className="btn sm ghost" href={`tel:${r.customer.phone}`}>
          <span>APPELER</span>
        </a>
      </div>
    </div>
  );
}
