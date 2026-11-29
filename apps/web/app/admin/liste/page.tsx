"use client";

import { useEffect, useMemo, useState } from "react";
import type { Reservation, ReservationStatus } from "@casbah/shared";
import { adminApi } from "@/lib/admin-api";
import ReservationRow from "@/components/admin/ReservationRow";

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const TABS: { key: ReservationStatus | "all"; label: string }[] = [
  { key: "all", label: "Toutes" },
  { key: "pending", label: "En attente" },
  { key: "confirmed", label: "Confirmées" },
  { key: "declined", label: "Refusées" },
  { key: "cancelled", label: "Annulées" },
  { key: "no_show", label: "Non venues" },
  { key: "completed", label: "Terminées" },
];

/** Historique : toutes les réservations d'une période (date de visite), par statut, avec motif et auteur des décisions. */
export default function ListePage() {
  const [tab, setTab] = useState<ReservationStatus | "all">("all");
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 30 * 86400000)));
  const [to, setTo] = useState(() => iso(new Date(Date.now() + 60 * 86400000)));
  const [items, setItems] = useState<Reservation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setItems(null);
    adminApi
      .list(new URLSearchParams({ from, to, limit: "200" }).toString())
      .then((r) => setItems(r.items))
      .catch((e: Error) => setError(e.message));
  }, [from, to]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: items?.length ?? 0 };
    for (const r of items ?? []) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [items]);

  // Activité la plus récente en premier (dernière décision ou création).
  const shown = useMemo(
    () => (items ?? []).filter((r) => tab === "all" || r.status === tab).sort((a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt)),
    [items, tab],
  );

  return (
    <>
      <h1>
        L'<em>historique</em>.
      </h1>
      <div className="adm-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={"adm-tab " + t.key + (tab === t.key ? " on" : "")} onClick={() => setTab(t.key)}>
            {t.label} <span className="n">{items ? counts[t.key] ?? 0 : "…"}</span>
          </button>
        ))}
      </div>
      <div className="adm-filters">
        <span className="muted">Date de visite du</span>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <span className="muted">au</span>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {error && <div className="r-error">{error}</div>}
      <div className="adm-list">
        {items === null ? (
          <div className="adm-empty">Chargement…</div>
        ) : shown.length === 0 ? (
          <div className="adm-empty">Rien dans cette catégorie sur cette période.</div>
        ) : (
          shown.map((r) => <ReservationRow key={r.id} r={r} showDecision />)
        )}
      </div>
    </>
  );
}
