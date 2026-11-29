"use client";

import { useEffect, useRef } from "react";

/**
 * Fenêtre de confirmation aux couleurs de la charte (remplace window.confirm), pour les actions
 * sans motif : confirmer une demande (un e-mail part au client), marquer « non venue ».
 */
export default function ConfirmDialog({
  open,
  title,
  summary,
  body,
  confirmLabel,
  tone = "ok",
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: React.ReactNode;
  summary: string;
  body: string;
  confirmLabel: string;
  tone?: "ok" | "danger";
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => btn.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy, onClose]);

  if (!open) return null;
  return (
    <div className="adm-modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="adm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="adm-confirm-title" aria-describedby="adm-confirm-body">
        <h3 id="adm-confirm-title">{title}</h3>
        <p className="sum">{summary}</p>
        <p id="adm-confirm-body" className="body">
          {body}
        </p>
        <div className="btns">
          <button type="button" className="btn sm ghost" disabled={busy} onClick={onClose}>
            <span>RETOUR</span>
          </button>
          <button ref={btn} type="button" className={"btn sm" + (tone === "danger" ? " danger" : "")} disabled={busy} onClick={onConfirm}>
            <span>{busy ? "ENVOI…" : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
