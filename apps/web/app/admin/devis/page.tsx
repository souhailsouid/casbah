"use client";

import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { COLLECTIONS, GROUP_MOMENT_LABELS_FR, GROUP_STATUS_LABELS_FR, GROUP_TYPE_LABELS_FR, RESTAURANT_ID, type GroupReplyAction, type GroupReplyChannel, type GroupRequest, type GroupStatus } from "@casbah/shared";
import { getFirebaseDb } from "@/lib/firebase-client";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/admin/AdminShell";
import GroupReplyDialog from "@/components/admin/GroupReplyDialog";
import { dateLabel } from "@/components/admin/ReservationRow";

const recu = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

const PAR: Record<GroupReplyChannel, string> = { email: "par e-mail", whatsapp: "sur WhatsApp", phone: "par téléphone" };
const EN_COURS: GroupStatus[] = ["in_progress", "quoted"];

/** Demandes de devis groupes / CSE, en temps réel. */
export default function DevisPage() {
  const toast = useToast();
  const [items, setItems] = useState<GroupRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replying, setReplying] = useState<{ g: GroupRequest; action: GroupReplyAction } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(
        query(collection(getFirebaseDb(), COLLECTIONS.groupRequests(RESTAURANT_ID)), orderBy("createdAt", "desc"), limit(200)),
        (s) => setItems(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GroupRequest, "id">) }))),
        (e) => setError("Demandes indisponibles : " + e.message),
      ),
    [],
  );

  const setStatus = async (g: GroupRequest, status: "new" | "done") => {
    setBusyId(g.id);
    try {
      await adminApi.groupStatus(g.id, status);
      toast(status === "done" ? "Demande classée, sans message au client." : "Demande remise à traiter.");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Action impossible.");
    } finally {
      setBusyId(null);
    }
  };

  const bloc = (titre: string, list: GroupRequest[], vide: string) => (
    <section className="adm-sec">
      <h2>
        {titre} · {list.length}
      </h2>
      <div className="adm-list">
        {list.length === 0 && <div className="adm-empty">{vide}</div>}
        {list.map((g) => {
          const last = g.replies?.at(-1);
          const open = g.status === "new" || EN_COURS.includes(g.status);
          const l = g.date ? dateLabel(g.date) : null;
          return (
            <div key={g.id} className={"adm-row" + (g.status === "new" ? " pending" : "")}>
              <div className="when">
                <small>{l ? `${l.dow} ${l.month} ${g.date!.slice(0, 4)}` : "date"}</small>
                <b>{l ? l.day : "?"}</b>
              </div>
              <div className="who">
                <b>
                  {g.name} · {g.persons} pers.
                </b>
                <span>
                  {GROUP_TYPE_LABELS_FR[g.type]} · {g.repas ? "avec repas" : "sans repas"}
                  {g.moment ? ` · ${GROUP_MOMENT_LABELS_FR[g.moment].toLowerCase()}` : ""}
                </span>
                <span>
                  {g.phone && <a href={`tel:${g.phone}`}>{g.phone}</a>}
                </span>
                <span>
                  {g.email ? <a href={`mailto:${g.email}`}>{g.email}</a> : "Pas d'e-mail laissé"}
                </span>
                <span>Reçue le {recu(g.createdAt)}</span>
                {g.status !== "new" && (
                  <span className={"decision" + (g.status === "confirmed" || g.status === "declined" ? ` ${g.status}` : "")}>
                    {GROUP_STATUS_LABELS_FR[g.status]}
                    {last && g.status !== "done" ? ` · ${PAR[last.channel]} le ${recu(last.at)}` : ""}
                  </span>
                )}
                {g.mail.merchant.status === "failed" && <span className="decision declined">L'e-mail d'alerte n'est pas parti : cette demande n'est visible qu'ici.</span>}
                {g.mail.customer?.status === "failed" && <span className="decision declined">L'accusé de réception au client n'est pas parti : vérifiez son adresse.</span>}
              </div>
              <div className="acts">
                {open ? (
                  <>
                    <button className="btn sm" type="button" onClick={() => setReplying({ g, action: g.status === "quoted" ? "confirmed" : "quoted" })}>
                      <span>{g.status === "quoted" ? "CONFIRMER" : "RÉPONDRE"}</span>
                    </button>
                    <button className="btn sm ghost" type="button" onClick={() => setReplying({ g, action: "declined" })}>
                      <span>REFUSER</span>
                    </button>
                    <button className="btn sm ghost" type="button" disabled={busyId === g.id} onClick={() => setStatus(g, "done")}>
                      <span>CLASSER SANS MESSAGE</span>
                    </button>
                  </>
                ) : (
                  <button className="btn sm ghost" type="button" disabled={busyId === g.id} onClick={() => setStatus(g, "new")}>
                    <span>REMETTRE À TRAITER</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <>
      <div>
        <h1>
          Les <em>devis</em>.
        </h1>
        <p className="muted">Demandes de groupes et de CSE envoyées depuis le site. « Répondre » prépare un message pour le client : demande en cours, devis, confirmation ou refus.</p>
      </div>
      {error && <div className="r-error">{error}</div>}
      {items === null ? (
        !error && <p className="muted">Chargement…</p>
      ) : (
        <>
          {bloc("À TRAITER", items.filter((g) => g.status === "new"), "Aucune demande en attente.")}
          {bloc("EN COURS", items.filter((g) => EN_COURS.includes(g.status)), "Aucun devis en attente de réponse.")}
          {bloc("TERMINÉES", items.filter((g) => g.status !== "new" && !EN_COURS.includes(g.status)), "Aucune demande terminée pour l'instant.")}
        </>
      )}
      {replying && <GroupReplyDialog key={replying.g.id + replying.action} g={replying.g} initial={replying.action} onClose={() => setReplying(null)} />}
    </>
  );
}
