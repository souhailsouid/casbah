"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { LoyaltyCard, LoyaltyEventType, LoyaltySettings } from "@casbah/shared";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/admin/AdminShell";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import ReasonDialog from "@/components/admin/ReasonDialog";

const EVENT_LABEL: Record<LoyaltyEventType, string> = {
  signup: "Carte créée",
  stamp: "Tampon (visite)",
  referral_bonus: "Tampon offert (parrainage)",
  reward_unlocked: "Récompense débloquée",
  reward_used: "Récompense utilisée",
  correction: "Tampon retiré",
  reminder: "Rappel envoyé",
};
const when = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Dialog = null | "force" | "redeem" | "correct";

/** Fiche d'une carte : c'est la page qu'ouvre le scan du QR du client. */
function CarteFidelite() {
  const id = useSearchParams().get("c") ?? "";
  const toast = useToast();
  const [card, setCard] = useState<LoyaltyCard | null>(null);
  const [s, setS] = useState<LoyaltySettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = useCallback(() => setDialog(null), []);

  useEffect(() => {
    if (!id) return setError("Lien incomplet.");
    adminApi.loyalty
      .get(id)
      .then((r) => {
        setCard(r.card);
        setS(r.settings);
      })
      .catch((e: unknown) => setError(e instanceof ApiError && e.status === 404 ? "Carte introuvable." : "Impossible de charger la carte."));
  }, [id]);

  if (error) return <div className="r-error">{error}</div>;
  if (!card || !s) return <p className="muted">Chargement…</p>;

  const run = async (fn: () => Promise<{ card: LoyaltyCard }>, ok: (c: LoyaltyCard) => string) => {
    setBusy(true);
    try {
      const r = await fn();
      setCard(r.card);
      toast(ok(r.card));
      setDialog(null);
    } catch (e) {
      if (e instanceof ApiError && e.code === "too_soon") setDialog("force");
      else {
        toast(e instanceof ApiError ? e.message : "Action impossible.");
        setDialog(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const stamp = (force = false) =>
    run(
      () => adminApi.loyalty.stamp(card.id, force),
      (c) => (c.rewardsAvailable > card.rewardsAvailable ? `Tampon ajouté. ${s.rewardLabel} débloquée !` : `Tampon ajouté (${c.stamps}/${s.stampsForReward}).`),
    );

  const resend = async () => {
    setBusy(true);
    try {
      await adminApi.loyalty.resend(card.id);
      toast(`Carte renvoyée à ${card.email}.`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  };

  const summary = `${card.name} · ${card.stamps}/${s.stampsForReward} tampons`;
  return (
    <>
      <Link href="/admin/fidelite" className="muted">
        ← Toutes les cartes
      </Link>
      <h1>
        <em>{card.name}</em>
      </h1>

      {card.rewardsAvailable > 0 && (
        <div className="adm-fid-reward">
          <b>{s.rewardLabel}</b> · {card.rewardsAvailable} disponible{card.rewardsAvailable > 1 ? "s" : ""}
        </div>
      )}

      <div className="adm-card">
        <div className="adm-fid-stamps" aria-label={`${card.stamps} tampons sur ${s.stampsForReward}`}>
          {Array.from({ length: s.stampsForReward }, (_, i) => (
            <span key={i} className={i < card.stamps ? "on" : ""} />
          ))}
        </div>
        <div className="adm-fid-big">
          <button className="btn" type="button" disabled={busy} onClick={() => stamp(false)}>
            <span>{busy ? "…" : "AJOUTER UN TAMPON"}</span>
          </button>
          {card.rewardsAvailable > 0 && (
            <button className="btn ghost" type="button" disabled={busy} onClick={() => setDialog("redeem")}>
              <span>RÉCOMPENSE UTILISÉE</span>
            </button>
          )}
        </div>
      </div>

      <div className="adm-card">
        <h2>CLIENT</h2>
        <div className="adm-kv">
          <span>E-mail</span>
          <b>{card.email}</b>
          <span>Visites</span>
          <b>{card.totalVisits}</b>
          <span>Récompenses</span>
          <b>
            {card.rewardsUsed} utilisée{card.rewardsUsed > 1 ? "s" : ""}
          </b>
          <span>Dernière visite</span>
          <b>{card.lastVisitAt ? when(card.lastVisitAt) : "—"}</b>
          <span>Rappels</span>
          <b>{card.reminderOptIn ? "acceptés" : "non"}</b>
          <span>Code parrainage</span>
          <b>{card.referralCode}</b>
          <span>Parrainé</span>
          <b>{card.referredBy ? (card.referralBonusGiven ? "oui, bonus versé" : "oui, bonus à la 1re visite") : "non"}</b>
          <span>Inscription</span>
          <b>
            {when(card.createdAt)} ({card.source === "admin" ? "au comptoir" : "sur le site"})
          </b>
        </div>
        <div className="adm-fid-big">
          <button className="btn sm ghost" type="button" disabled={busy} onClick={resend}>
            <span>RENVOYER LA CARTE PAR E-MAIL</span>
          </button>
          <button className="btn sm ghost" type="button" disabled={busy || card.stamps < 1} onClick={() => setDialog("correct")}>
            <span>RETIRER UN TAMPON</span>
          </button>
        </div>
      </div>

      <div className="adm-card">
        <h2>HISTORIQUE</h2>
        <div className="adm-log">
          {[...card.history].reverse().map((h, i) => (
            <div className="item" key={i}>
              <div>
                {EVENT_LABEL[h.type]}
                {h.note ? <small>{h.note}</small> : null}
              </div>
              <small>{when(h.at)}</small>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={dialog === "force"}
        title="Déjà tamponnée"
        summary={summary}
        body={`Un tampon a été ajouté il y a moins de ${s.minMinutesBetweenStamps} min. S'agit-il bien d'une nouvelle visite ?`}
        confirmLabel="AJOUTER QUAND MÊME"
        busy={busy}
        onClose={close}
        onConfirm={() => stamp(true)}
      />
      <ConfirmDialog
        open={dialog === "redeem"}
        title="Récompense utilisée"
        summary={summary}
        body={`${s.rewardLabel} est remise au client maintenant.`}
        confirmLabel="CONFIRMER"
        busy={busy}
        onClose={close}
        onConfirm={() => run(() => adminApi.loyalty.redeem(card.id), () => "Récompense marquée comme utilisée.")}
      />
      <ReasonDialog
        open={dialog === "correct"}
        title="Retirer un tampon"
        summary={summary}
        presets={["Tampon ajouté par erreur", "Mauvais client"]}
        note="Le motif reste dans l'historique de la carte (non envoyé au client)."
        confirmLabel="RETIRER"
        busy={busy}
        onClose={close}
        onConfirm={(reason) => run(() => adminApi.loyalty.correct(card.id, reason ?? "Tampon ajouté par erreur"), () => "Tampon retiré.")}
      />
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CarteFidelite />
    </Suspense>
  );
}
