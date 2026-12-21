"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { COLLECTIONS, RESTAURANT_ID, type Reservation, formatHour } from "@casbah/shared";
import { getFirebaseDb } from "@/lib/firebase-client";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import ReservationRow, { dateLabel } from "@/components/admin/ReservationRow";
import ReasonDialog, { DECLINE_PRESETS } from "@/components/admin/ReasonDialog";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import { useToast } from "@/components/admin/AdminShell";

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Pile : demandes en attente + agenda à venir, en temps réel (Firestore onSnapshot). */
export default function InboxPage() {
  const toast = useToast();
  const [pending, setPending] = useState<Reservation[] | null>(null);
  const [upcoming, setUpcoming] = useState<Reservation[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const col = collection(getFirebaseDb(), COLLECTIONS.reservations(RESTAURANT_ID));
    const toItems = (snap: { docs: { id: string; data: () => unknown }[] }) => snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reservation, "id">) }));
    const u1 = onSnapshot(
      query(col, where("status", "==", "pending"), orderBy("date"), orderBy("hour")),
      (s) => setPending(toItems(s)),
      (e) => setError("Temps réel indisponible : " + e.message),
    );
    const u2 = onSnapshot(
      query(col, where("status", "==", "confirmed"), where("date", ">=", todayLocal()), orderBy("date"), orderBy("hour")),
      (s) => setUpcoming(toItems(s)),
      (e) => setError("Temps réel indisponible : " + e.message),
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  const [declining, setDeclining] = useState<Reservation | null>(null);
  const [confirming, setConfirming] = useState<Reservation | null>(null);

  const confirm = async (r: Reservation) => {
    setBusyId(r.id);
    try {
      await adminApi.confirm(r.id);
      toast("Réservation confirmée, client prévenu.");
      setConfirming(null);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Action impossible.");
    } finally {
      setBusyId(null);
    }
  };

  const decline = async (r: Reservation, reason: string | undefined) => {
    setBusyId(r.id);
    try {
      await adminApi.decline(r.id, reason);
      toast("Demande refusée, client prévenu.");
      setDeclining(null);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Action impossible.");
    } finally {
      setBusyId(null);
    }
  };

  const today = todayLocal();
  const todayItems = upcoming?.filter((r) => r.date === today) ?? [];
  const laterItems = upcoming?.filter((r) => r.date > today) ?? [];
  const dl = declining ? dateLabel(declining.date) : null;
  const cl = confirming ? dateLabel(confirming.date) : null;

  const column = (title: string, items: Reservation[] | null, empty: string, actions: boolean) => (
    <section className="adm-col">
      <h2>
        {title} <span className="count">{items ? items.length : "…"}</span>
      </h2>
      <div className="adm-list">
        {items === null ? (
          <div className="adm-empty">Chargement…</div>
        ) : items.length === 0 ? (
          <div className="adm-empty">{empty}</div>
        ) : (
          items.map((r) =>
            actions ? (
              <ReservationRow key={r.id} r={r} busy={busyId === r.id} onConfirm={setConfirming} onDecline={setDeclining} />
            ) : (
              <ReservationRow key={r.id} r={r} />
            ),
          )
        )}
      </div>
    </section>
  );

  return (
    <div className="adm-board">
      <h1>
        La <em>pile</em>.
      </h1>
      {error && <div className="r-error">{error}</div>}

      <div className="adm-cols">
        {column("À TRAITER", pending, "Aucune demande en attente. Tout est à jour.", true)}
        {column("AUJOURD'HUI", upcoming ? todayItems : null, "Rien de confirmé pour aujourd'hui.", false)}
        {column("À VENIR", upcoming ? laterItems : null, "Aucune réservation confirmée à venir.", false)}
      </div>

      <ConfirmDialog
        open={confirming !== null}
        title={
          <>
            Confirmer la <em>réservation</em>
          </>
        }
        summary={confirming && cl ? `${confirming.customer.name} · ${cl.dow} ${cl.day} ${cl.month} à ${formatHour(confirming.hour)} · ${confirming.persons} pers.` : ""}
        body={confirming?.customer.email ? `Le client reçoit aussitôt l'e-mail de confirmation à ${confirming.customer.email}.` : "Ce client n'a pas laissé d'e-mail : pensez à le prévenir par téléphone ou WhatsApp."}
        confirmLabel="CONFIRMER ET PRÉVENIR"
        busy={confirming !== null && busyId === confirming.id}
        onClose={() => setConfirming(null)}
        onConfirm={() => confirming && confirm(confirming)}
      />

      <ReasonDialog
        open={declining !== null}
        title={
          <>
            Refuser la <em>demande</em>
          </>
        }
        summary={declining && dl ? `${declining.customer.name} · ${dl.dow} ${dl.day} ${dl.month} à ${formatHour(declining.hour)} · ${declining.persons} pers.` : ""}
        presets={DECLINE_PRESETS}
        note="Le motif est enregistré et transmis au client."
        confirmLabel="REFUSER LA DEMANDE"
        busy={declining !== null && busyId === declining.id}
        onClose={() => setDeclining(null)}
        onConfirm={(reason) => declining && decline(declining, reason)}
      />
    </div>
  );
}
