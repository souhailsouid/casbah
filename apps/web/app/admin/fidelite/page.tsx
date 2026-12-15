"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DEFAULT_LOYALTY, type LoyaltyCard, type LoyaltySettings } from "@casbah/shared";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/admin/AdminShell";

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "—");

/** Cartes de fidélité : recherche, création au comptoir. Le tampon se donne sur la fiche (scan du QR du client). */
export default function FidelitePage() {
  const toast = useToast();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<LoyaltyCard[] | null>(null);
  const [settings, setSettings] = useState<LoyaltySettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [reminders, setReminders] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi
      .restaurant()
      .then((r) => setSettings({ ...DEFAULT_LOYALTY, ...(r.loyalty ?? {}) }))
      .catch(() => setSettings(DEFAULT_LOYALTY));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      adminApi.loyalty
        .list(q.trim())
        .then((r) => {
          setItems(r.items);
          setError(null);
        })
        .catch((e: Error) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminApi.loyalty.create({ name: name.trim(), email: email.trim(), reminderOptIn: reminders });
      toast(res.created ? "Carte créée, lien envoyé au client par e-mail." : "Ce client a déjà une carte.");
      router.push(`/admin/fidelite/carte?c=${res.card.id}`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "Création impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>
        La carte de <em>fidélité</em>.
      </h1>
      {settings && !settings.enabled && (
        <div className="adm-empty">
          Le programme est fermé : il n'apparaît pas sur le site. Réglez la récompense puis ouvrez-le dans <Link href="/admin/reglages">Réglages</Link>.
        </div>
      )}
      {settings && (
        <p className="muted">
          {settings.stampsForReward} tampons = {settings.rewardLabel.toLowerCase()}. Pour tamponner : scannez le QR de la carte du client avec l'appareil photo, ou retrouvez-le ici.
        </p>
      )}

      <div className="adm-filters">
        <input placeholder="Nom, e-mail, téléphone ou code" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 280 }} />
      </div>

      {error && <div className="r-error">{error}</div>}
      {!items ? (
        <p className="muted">Chargement…</p>
      ) : items.length === 0 ? (
        <div className="adm-empty">{q ? "Aucune carte ne correspond." : "Aucune carte pour l'instant."}</div>
      ) : (
        <div className="adm-list">
          {items.map((c) => (
            <Link key={c.id} href={`/admin/fidelite/carte?c=${c.id}`} className="adm-row fid">
              <div className="who">
                <b>
                  {c.name}
                  {c.rewardsAvailable > 0 ? ` · ${c.rewardsAvailable} récompense${c.rewardsAvailable > 1 ? "s" : ""}` : ""}
                </b>
                <span>
                  {c.email} · {c.totalVisits} visite{c.totalVisits > 1 ? "s" : ""} · dernière : {fmt(c.lastVisitAt)}
                </span>
              </div>
              <div className="acts">
                <span className="muted">
                  {c.stamps} / {settings?.stampsForReward ?? "…"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <form className="adm-card" onSubmit={create}>
        <h2>CRÉER UNE CARTE AU COMPTOIR</h2>
        <p className="muted">Le client reçoit le lien de sa carte par e-mail. Une seule carte par e-mail.</p>
        <div className="adm-form">
          <div className="r-field">
            <label>PRÉNOM ET NOM</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </div>
          <div className="r-field">
            <label>E-MAIL</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
        </div>
        <label className="r-check">
          <input type="checkbox" checked={reminders} onChange={(e) => setReminders(e.target.checked)} />
          <span>Le client accepte un rappel par e-mail après une longue absence.</span>
        </label>
        <div>
          <button className="btn" type="submit" disabled={busy}>
            <span>{busy ? "CRÉATION…" : "CRÉER LA CARTE"}</span>
          </button>
        </div>
      </form>
    </>
  );
}
