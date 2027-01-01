"use client";

import { plage } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

/** Horaires jour par jour. `hommes: null` = espace hommes fermé ce jour-là. */
type Plage = readonly [number, number];
const F: Plage = [9, 14.5];
const H: Plage = [15, 22];
const JOURS: { nom: string; femmes: Plage; hommes: Plage | null }[] = [
  { nom: "Lundi", femmes: F, hommes: H },
  { nom: "Mardi", femmes: [10, 22], hommes: null },
  { nom: "Mercredi", femmes: F, hommes: H },
  { nom: "Jeudi", femmes: F, hommes: H },
  { nom: "Vendredi", femmes: F, hommes: H },
  { nom: "Samedi", femmes: F, hommes: H },
  { nom: "Dimanche", femmes: F, hommes: H },
];

/** Les deux colonnes « femmes » et « hommes » du hammam. */
export function HorairesBains() {
  const { t, lang } = useI18n();
  return (
    <>
      <div className="info" data-rv>
        <div className="l">{t("FEMMES")}</div>
        {JOURS.map((j) => (
          <div className="row" key={j.nom}>
            <b>{t(j.nom)}</b>
            <span>{plage(j.femmes, lang)}</span>
          </div>
        ))}
      </div>
      <div className="info" data-rv style={{ "--d": ".1s" } as React.CSSProperties}>
        <div className="l">{t("HOMMES")}</div>
        {JOURS.map((j) => (
          <div className="row" key={j.nom}>
            <b>{t(j.nom)}</b>
            {j.hommes ? <span>{plage(j.hommes, lang)}</span> : <span className="ferme">{t("Fermé")}</span>}
          </div>
        ))}
      </div>
    </>
  );
}

export function HorairesRestaurant() {
  const { t } = useI18n();
  return (
    <div className="info" data-rv style={{ "--d": ".2s" } as React.CSSProperties}>
      <div className="l">{t("RESTAURANT")}</div>
      <div className="row">
        <b>{t("Midi & soir")}</b>
        <span>{t("7j / 7")}</span>
      </div>
      <div className="row">
        <b>{t("Formule déjeuner")}</b>
        <span>{t("lun — ven")}</span>
      </div>
    </div>
  );
}

/** Titre « Nos horaires. » commun aux pages. */
export function TitreHoraires() {
  const { t } = useI18n();
  return (
    <h2 className="sous-titre">
      {t("Nos ")}
      <em>{t("horaires")}</em>.
    </h2>
  );
}
