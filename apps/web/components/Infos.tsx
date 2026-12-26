"use client";

import { CONTACT } from "@/data/site";
import { plage } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useSite } from "@/lib/site-context";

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

export default function Infos() {
  const { t, lang } = useI18n();
  const { infos } = useSite();
  const acces = [
    { titre: "EN VOITURE", texte: infos.voiture },
    { titre: "EN TRANSPORTS", texte: infos.transports },
    { titre: "OÙ SE GARER", texte: infos.stationnement },
  ].filter((x) => x.texte);
  const plan = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${infos.adresse}, ${CONTACT.ville}`)}`;
  return (
    <section id="infos">
      <div className="ctn">
        <div className="chap-head">
          <div className="eyebrow" data-rv>
            <span className="rule" />
            <span>{t("INFOS PRATIQUES")}</span>
          </div>
          <h2 data-rv style={{ "--d": ".1s", fontSize: "clamp(32px, 4vw, 52px)" } as React.CSSProperties}>
            {t("Nos ")}
            <em>{t("horaires")}</em>.
          </h2>
        </div>
        <div className="infos-grid">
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
        </div>
        {(infos.adresse || acces.length > 0) && (
          <div className="acces" id="acces">
            <h3>
              {t("Nous ")}
              <em>{t("trouver")}</em>.
            </h3>
            {infos.adresse && (
              <div className="acces-adresse">
                <address>
                  {infos.adresse}
                  <br />
                  {CONTACT.ville}
                </address>
                <a className="btn ghost" href={plan} target="_blank" rel="noopener noreferrer" data-cur>
                  <span>{t("OUVRIR LE PLAN")}</span>
                </a>
              </div>
            )}
            {acces.length > 0 && (
              <dl className="bains-details">
                {acces.map((x) => (
                  <div key={x.titre}>
                    <dt>{t(x.titre)}</dt>
                    <dd>{t(x.texte)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}
        <p className="demo-note">{t("Site de démonstration — prix, avis et horaires fictifs, à valider avec l'établissement.")}</p>
      </div>
    </section>
  );
}
