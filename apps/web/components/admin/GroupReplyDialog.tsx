"use client";

import { useEffect, useState } from "react";
import { GROUP_PRICE_PLACEHOLDER, GROUP_REPLY_ACTIONS, groupReplyDraft, groupWhatsappUrl, type GroupReplyAction, type GroupReplyChannel, type GroupRequest } from "@casbah/shared";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { useToast } from "./AdminShell";

const LABELS: Record<GroupReplyAction, string> = { in_progress: "Demande en cours", quoted: "Envoyer le devis", confirmed: "Confirmer", declined: "Refuser" };
const LANGUE = { fr: "français", en: "anglais", ar: "arabe" };

/** Réponse à une demande de devis : message prêt, modifiable, envoyé par e-mail ou ouvert dans WhatsApp. */
export default function GroupReplyDialog({ g, initial, onClose }: { g: GroupRequest; initial: GroupReplyAction; onClose: () => void }) {
  const toast = useToast();
  const [action, setAction] = useState(initial);
  const [draft, setDraft] = useState(() => groupReplyDraft(initial, g));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const choose = (a: GroupReplyAction) => {
    setAction(a);
    setDraft(groupReplyDraft(a, g));
    setError(null);
  };
  const missingPrice = draft.text.includes(GROUP_PRICE_PLACEHOLDER);
  const ready = !busy && !missingPrice && draft.text.trim().length >= 5 && draft.subject.trim().length >= 3;
  const whatsapp = groupWhatsappUrl(g, draft.text.trim());

  const send = async (channel: GroupReplyChannel) => {
    setBusy(true);
    setError(null);
    try {
      await adminApi.groupReply(g.id, { action, channel, ...(channel === "phone" ? {} : { subject: draft.subject.trim(), text: draft.text.trim() }) });
      toast(channel === "email" ? `E-mail envoyé à ${g.email}.` : channel === "whatsapp" ? "Noté. Pensez à appuyer sur Envoyer dans WhatsApp." : "Appel noté.");
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Envoi impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="adm-dialog adm-reply" role="dialog" aria-modal="true" aria-labelledby="adm-reply-title">
        <h3 id="adm-reply-title">
          Répondre au <em>client</em>
        </h3>
        <p className="sum">
          {g.name} · {g.persons} pers. · {g.email ?? g.phone}
        </p>
        <div className="presets" role="group" aria-label="Type de réponse">
          {GROUP_REPLY_ACTIONS.map((a) => (
            <button key={a} type="button" className={"chip" + (action === a ? " on" : "")} aria-pressed={action === a} onClick={() => choose(a)}>
              {LABELS[a]}
            </button>
          ))}
        </div>
        {g.email && (
          <label className="subj">
            <span>OBJET DE L'E-MAIL</span>
            <input type="text" dir="auto" value={draft.subject} maxLength={150} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
          </label>
        )}
        <textarea rows={9} dir="auto" value={draft.text} maxLength={3000} onChange={(e) => setDraft({ ...draft, text: e.target.value })} aria-label="Message au client" />
        {missingPrice && (g.email || whatsapp) && <p className="muted small">Remplacez {GROUP_PRICE_PLACEHOLDER} par votre prix pour pouvoir envoyer.</p>}
        {g.locale !== "fr" && (
          <details className="muted small">
            <summary>Ce client lit le site en {LANGUE[g.locale]}. Voir le message d'origine en français</summary>
            <p style={{ whiteSpace: "pre-line" }}>{groupReplyDraft(action, g, "fr").text}</p>
          </details>
        )}
        {!g.email && <p className="muted small">Ce client n'a pas laissé d'e-mail : {whatsapp ? "répondez-lui sur WhatsApp ou par téléphone." : "appelez-le, puis notez l'appel."}</p>}
        {error && (
          <div className="r-error" role="alert">
            {error}
          </div>
        )}
        <div className="btns">
          <button type="button" className="btn sm ghost" disabled={busy} onClick={onClose}>
            <span>RETOUR</span>
          </button>
          {g.phone && (
            <button type="button" className="btn sm ghost" disabled={busy} onClick={() => send("phone")}>
              <span>J'AI APPELÉ</span>
            </button>
          )}
          {whatsapp && (
            <button
              type="button"
              className={"btn sm" + (g.email ? " ghost" : "")}
              disabled={!ready}
              onClick={() => {
                window.open(whatsapp, "_blank", "noopener,noreferrer");
                void send("whatsapp");
              }}
            >
              <span>WHATSAPP</span>
            </button>
          )}
          {g.email && (
            <button type="button" className="btn sm" disabled={!ready} onClick={() => send("email")}>
              <span>{busy ? "ENVOI…" : "ENVOYER L'E-MAIL"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
