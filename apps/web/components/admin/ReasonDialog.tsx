"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Fenêtre de motif (refus, annulation) aux couleurs de la charte, à la place de window.prompt.
 * Le motif est facultatif ; il est enregistré dans l'historique de la réservation et transmis au client.
 */
export default function ReasonDialog({
  open,
  title,
  summary,
  presets,
  note,
  confirmLabel,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: React.ReactNode;
  /** Rappel de la réservation concernée (client, date, heure). */
  summary: string;
  presets: string[];
  note: string;
  confirmLabel: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (reason: string | undefined) => void;
}) {
  const [reason, setReason] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    setReason("");
    const t = setTimeout(() => area.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy, onClose]);

  if (!open) return null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(reason.trim() || undefined);
  };

  return (
    <div className="adm-modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form className="adm-dialog" role="dialog" aria-modal="true" aria-labelledby="adm-dialog-title" onSubmit={submit}>
        <h3 id="adm-dialog-title">{title}</h3>
        <p className="sum">{summary}</p>

        <div className="presets" role="group" aria-label="Motifs fréquents">
          {presets.map((p) => (
            <button key={p} type="button" className={"chip" + (reason === p ? " on" : "")} onClick={() => setReason(p)}>
              {p}
            </button>
          ))}
        </div>

        <label className="lbl" htmlFor="adm-reason">
          MOTIF <small>(facultatif)</small>
        </label>
        <textarea id="adm-reason" ref={area} rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Écrivez quelques mots pour le client…" />
        <div className="meta">
          <span>{note}</span>
          <span>{reason.length}/300</span>
        </div>

        <div className="btns">
          <button type="button" className="btn sm ghost" disabled={busy} onClick={onClose}>
            <span>RETOUR</span>
          </button>
          <button type="submit" className="btn sm danger" disabled={busy}>
            <span>{busy ? "ENVOI…" : confirmLabel}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export const DECLINE_PRESETS = ["Créneau complet", "Fermeture exceptionnelle", "Espace privatisé pour un groupe", "Merci de nous appeler pour convenir d'un autre créneau"];
export const CANCEL_PRESETS = ["Fermeture exceptionnelle", "Problème technique au hammam", "À la demande du client"];
