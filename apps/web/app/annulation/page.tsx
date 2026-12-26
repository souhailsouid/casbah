"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ApiError, cancelReservation, getCancelInfo, type CancelInfo } from "@/lib/api";
import { heure } from "@/lib/format";
import { dateLongue, fill, I18nProvider, useI18n } from "@/lib/i18n";
import { PorteCoche } from "@/components/Icons";

function Annulation() {
  const params = useSearchParams();
  const { t, q, lang } = useI18n();
  const quand = (date: string, hour: number) => {
    const [y, m, d] = date.split("-").map(Number) as [number, number, number];
    return fill(t("{jour} à {heure}"), { jour: dateLongue(new Date(y, m - 1, d), lang, { weekday: "long", day: "numeric", month: "long" }), heure: heure(hour, lang) });
  };
  const id = params.get("id") ?? "";
  const token = params.get("token") ?? "";
  const [info, setInfo] = useState<CancelInfo | null>(null);
  /** Clé française, traduite à l'affichage. */
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!id || !token) {
      setError("Lien incomplet.");
      return;
    }
    getCancelInfo(id, token)
      .then(setInfo)
      .catch((e: unknown) => setError(e instanceof ApiError && e.status === 404 ? "Ce lien d'annulation n'est plus valide." : "Impossible de charger la réservation."));
  }, [id, token]);

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      await cancelReservation(id, token);
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiError && e.code === "too_late" ? "Il est trop tard pour annuler en ligne. Appelez-nous." : e instanceof ApiError && e.code === "invalid_transition" ? "Cette réservation n'est plus active." : "Annulation impossible pour le moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="simple">
      <div className="card">
        <span className="brand-line">LA CASBAH · HAMMAM · SPA · RESTAURANT</span>
        {done ? (
          <>
            <PorteCoche />
            <h1>
              {t("Réservation ")}
              <em>{t("annulée")}</em>.
            </h1>
            <p>{t("Merci de nous avoir prévenus. À bientôt à La Casbah.")}</p>
            <a className="btn" href="../#bains">
              <span>{t("RÉSERVER UN AUTRE CRÉNEAU")}</span>
            </a>
          </>
        ) : info ? (
          <>
            <h1>
              {t("Annuler votre ")}
              <em>{t("réservation")}</em>{q}
            </h1>
            <div className="r-recap">
              <div className="row">
                <span>{t("Nom")}</span>
                <b>{info.name}</b>
              </div>
              <div className="row">
                <span>{t("Rituel")}</span>
                <b>{t(info.forfait)}</b>
              </div>
              <div className="row">
                <span>{t("Date")}</span>
                <b>{quand(info.date, info.hour)}</b>
              </div>
              <div className="row">
                <span>{t("Personnes")}</span>
                <b>{info.persons}</b>
              </div>
            </div>
            {info.canCancel ? (
              <>
                <p className="r-hint">{fill(t("Annulation gratuite jusqu'à {n} h avant le créneau. Passé ce délai, appelez-nous."), { n: info.cancelDeadlineHours })}</p>
                <button className={"btn" + (busy ? " busy" : "")} type="button" onClick={cancel} disabled={busy}>
                  <span>{busy ? t("ANNULATION…") : t("CONFIRMER L'ANNULATION")}</span>
                </button>
              </>
            ) : (
              <p className="r-hint">{t("Cette réservation n'est plus active.")}</p>
            )}
            {error && <div className="r-error">{t(error)}</div>}
          </>
        ) : (
          <>
            <h1>{t("Votre réservation")}</h1>
            {error ? <div className="r-error">{t(error)}</div> : <p className="r-hint">{t("Chargement…")}</p>}
          </>
        )}
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <I18nProvider>
        <Annulation />
      </I18nProvider>
    </Suspense>
  );
}
