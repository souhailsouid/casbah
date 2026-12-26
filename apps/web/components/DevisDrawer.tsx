"use client";

import { useRef, useState } from "react";
import { GROUP_MOMENTS, GROUP_TYPES, parseContact } from "@casbah/shared";
import { useI18n } from "@/lib/i18n";
import { useSite } from "@/lib/site-context";
import { createGroupRequest, isApiConfigured } from "@/lib/api";
import { suggestEmail } from "@/lib/email-check";
import Drawer, { Field, Opt } from "./Drawer";
import { PorteCoche } from "./Icons";

/** Date du jour au format AAAA-MM-JJ (heure locale) : on ne propose pas de date passée. */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function DevisDrawer() {
  const { t, q, b, lang } = useI18n();
  const { open, closeDrawer } = useSite();
  const isOpen = open === "devis";
  const live = isApiConfigured();

  const [type, setType] = useState<number | null>(null);
  const [pers, setPers] = useState(10);
  const [repas, setRepas] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [moment, setMoment] = useState<number | null>(null);
  const [nom, setNom] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Clé d'idempotence : la même tant que l'envoi n'a pas réussi (pas de doublon si l'on reclique). */
  const idemKey = useRef("");

  /** « 2027-01-16 » → « sam 16 janv. 2027 » dans la langue du site. */
  const dateLabel = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
    const dt = new Date(y, m - 1, d);
    return `${b.jours[dt.getDay()]} ${d} ${b.mois[m - 1]} ${y}`;
  };

  const ok = type !== null && repas !== null && nom.trim().length > 1 && contact.trim().length > 5;
  const suggestion = contact.includes("@") ? suggestEmail(contact) : null;

  const submit = async () => {
    if (!ok || busy) return;
    setError(null);
    if (!parseContact(contact)) {
      setError(b.errContact);
      return;
    }
    if (!live) {
      setDone(true);
      return;
    }
    setBusy(true);
    try {
      if (!idemKey.current) idemKey.current = crypto.randomUUID();
      await createGroupRequest({
        type: GROUP_TYPES[type!]!,
        persons: pers,
        repas: repas === 0,
        date: date || undefined,
        moment: moment !== null ? GROUP_MOMENTS[moment] : undefined,
        name: nom.trim(),
        contact: contact.trim(),
        locale: lang,
        idempotencyKey: idemKey.current,
        website: website || undefined,
      });
      idemKey.current = "";
      setDone(true);
    } catch {
      setError(b.errGeneric);
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    closeDrawer();
    if (done) {
      setType(null);
      setPers(10);
      setRepas(null);
      setDate("");
      setMoment(null);
      setNom("");
      setContact("");
      setDone(false);
      setError(null);
    }
  };

  return (
    <Drawer
      id="gdevis"
      open={isOpen}
      onClose={close}
      label={t("Groupes & CSE")}
      titre={t("Groupes & CSE").toUpperCase()}
      foot={
        !done && (
          <div className="r-foot">
            <button className={"btn" + (ok && !busy ? "" : " off")} type="button" style={{ flexGrow: 1 }} disabled={busy} onClick={submit}>
              <span>{busy ? b.envoiEnCours : t("RECEVOIR MON DEVIS SOUS 24 H")}</span>
            </button>
          </div>
        )
      }
    >
      {done ? (
        <div className="r-done on">
          <PorteCoche />
          <div className="t">
            {t("Demande ")}
            <em>{t("reçue")}</em>.
          </div>
          <p>{b.devisDone(b.types[type ?? 0], pers, repas === 0)}</p>
          {date && (
            <p className="r-hint">
              {t("DATE SOUHAITÉE")} : {dateLabel(date)}
              {moment !== null ? ` · ${b.moments[moment]!.toLowerCase()}` : ""}
            </p>
          )}
        </div>
      ) : (
        <div className="rstep on">
          <div className="r-q">
            {t("Votre ")}
            <em>{t("événement")}</em>.
          </div>
          <div className="r-opts" style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {b.types.map((x, i) => (
              <Opt key={x} sel={type === i} onClick={() => setType(i)} nom={<span style={{ fontSize: 17 }}>{x}</span>} style={{ padding: "12px 18px" }} />
            ))}
          </div>
          <div className="r-count">
            <button type="button" aria-label={t("Moins de personnes")} onClick={() => setPers(Math.max(8, pers - 1))}>
              −
            </button>
            <b>{pers}</b>
            <button type="button" aria-label={t("Plus de personnes")} onClick={() => setPers(Math.min(60, pers + 1))}>
              +
            </button>
            <span className="r-hint">{t("personnes (8 minimum pour privatiser)")}</span>
          </div>
          <div className="r-opts" style={{ flexDirection: "row", gap: 10 }}>
            {b.repas.map((x, i) => (
              <Opt key={x} sel={repas === i} onClick={() => setRepas(i)} nom={<span style={{ fontSize: 16 }}>{x}</span>} style={{ padding: "12px 18px" }} />
            ))}
          </div>
          <div className="r-field">
            <label htmlFor="d-date">{t("DATE SOUHAITÉE")}</label>
            <input id="d-date" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="r-sub">{t("MOMENT DE LA JOURNÉE")}</div>
          <div className="r-opts" role="group" aria-label={t("MOMENT DE LA JOURNÉE")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {b.moments.map((x, i) => (
              <Opt key={x} sel={moment === i} onClick={() => setMoment(moment === i ? null : i)} nom={<span style={{ fontSize: 16 }}>{x}</span>} style={{ padding: "12px 18px" }} />
            ))}
          </div>
          <Field id="d-nom" label={t("VOTRE NOM (OU ENTREPRISE / CSE)")} placeholder={t("Prénom Nom — Société")} value={nom} onChange={setNom} />
          <Field id="d-contact" label={t("TÉLÉPHONE OU E-MAIL")} placeholder="06 12 34 56 78" value={contact} onChange={setContact} />
          {suggestion && (
            <button type="button" className="r-suggest" onClick={() => setContact(suggestion)}>
              {b.emailSuggest} <b>{suggestion}</b>{q}
            </button>
          )}
          {/* Pot de miel : invisible pour les visiteurs, rempli par les robots. */}
          <input tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />
          {error && (
            <div className="r-error" role="alert">
              {error}
            </div>
          )}
          {!live && <div className="r-hint">{t("Démo — aucune demande réelle n'est envoyée. En production : devis sous 24 h.")}</div>}
        </div>
      )}
    </Drawer>
  );
}
