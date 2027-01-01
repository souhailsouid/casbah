"use client";

import { CONTACT } from "@/data/site";
import { useI18n } from "@/lib/i18n";
import { HorairesBains, HorairesRestaurant, TitreHoraires } from "./Horaires";
import { useSite } from "@/lib/site-context";

export default function Infos() {
  const { t } = useI18n();
  const { infos, openResa, openDrawer } = useSite();
  // Tant que le restaurant n'a pas donné son numéro (« [TÉLÉPHONE] »), le bouton d'appel n'apparaît pas.
  const telephone = /\d/.test(CONTACT.telephone) ? CONTACT.telephone : null;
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
          <h1 className="titre" data-rv>
            {t("Nous contacter")}
          </h1>
          <div className="contact-actions">
            <button type="button" className="btn" data-cur onClick={() => openResa(null)}>
              <span>{t("RÉSERVER LE HAMMAM")}</span>
            </button>
            <button type="button" className="btn ghost" data-cur onClick={() => openDrawer("devis")}>
              <span>{t("DEMANDER UN DEVIS")}</span>
            </button>
            {telephone && (
              <a className="btn ghost" href={`tel:${telephone.replace(/[^+\d]/g, "")}`} data-cur>
                <span dir="ltr">{telephone}</span>
              </a>
            )}
          </div>
        </div>
        <TitreHoraires />
        <div className="infos-grid">
          <HorairesBains />
          <HorairesRestaurant />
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
      </div>
    </section>
  );
}
