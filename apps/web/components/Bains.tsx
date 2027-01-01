"use client";

import Link from "next/link";
import { tarifsVisibles } from "@casbah/shared";
import { useI18n } from "@/lib/i18n";
import { useSite } from "@/lib/site-context";
import { TEMPERATURES } from "@/data/site";
import { euros } from "@/lib/format";
import { HorairesBains, TitreHoraires } from "./Horaires";
import { Fleche } from "./Icons";

export default function Bains() {
  const { t, lang } = useI18n();
  const { openResa, forfaits, infos, tarifs } = useSite();
  const details = [
    { titre: "PEIGNOIR, SERVIETTE & MULES", texte: infos.linge },
    { titre: "RENDEZ-VOUS", texte: infos.rendezVous },
    { titre: "LE MASSAGE", texte: infos.massage },
  ].filter((x) => x.texte);

  return (
    <section id="bains">
        <div className="ctn">
          <div className="chap-head">
            <h1 className="titre" data-rv>
              {t("Le ")}
              <em>{t("hammam")}</em>.
            </h1>
          </div>

          <div className="temps" data-rv>
            {TEMPERATURES.map((tp) => (
              <div className="temp" key={tp.label}>
                <div className="n">
                  <span data-count={tp.valeur}>0</span>
                  <sup>°C</sup>
                </div>
                <div className="l">{t(tp.label)}</div>
                <div className="d">{t(tp.detail)}</div>
              </div>
            ))}
          </div>

          <div className="forfaits">
            {forfaits.map((f, i) => (
              <article
                key={f.id}
                className={"forfait" + (f.star ? " star" : "")}
                data-rv
                data-cur
                style={{ "--d": `${i * 0.12}s` } as React.CSSProperties}
                role="button"
                tabIndex={0}
                aria-label={`${t("RÉSERVER")} ${t(f.titre)}`}
                onClick={() => openResa(f.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openResa(f.id);
                  }
                }}
              >
                {f.star && <div className="tag">{t("LE PLUS CHOISI")}</div>}
                <div className="num">{f.num}</div>
                <h3>{t(f.titre)}</h3>
                <p className="desc">{t(f.description)}</p>
                <ul>
                  {f.inclus.map((l, k) => (
                    <li key={k}>{t(l)}</li>
                  ))}
                </ul>
                <div className="foot">
                  <div className="prix">
                    {euros(f.prix, lang)} <small>{t("/ pers.")}</small>
                  </div>
                  <div className="duree">{f.duree}</div>
                </div>
                <span className="resa">
                  {t("RÉSERVER")} <Fleche />
                </span>
              </article>
            ))}
          </div>
          {details.length > 0 && (
            <dl className="bains-details">
              {details.map((x) => (
                <div key={x.titre}>
                  <dt>{t(x.titre)}</dt>
                  <dd>{t(x.texte)}</dd>
                </div>
              ))}
            </dl>
          )}
          {tarifsVisibles(tarifs) && (
            <Link className="btn ghost voir-tarifs" href="/tarifs" data-cur>
              <span>{t("VOIR TOUS LES TARIFS")}</span>
            </Link>
          )}
          <div className="bloc-horaires">
            <TitreHoraires />
            <div className="infos-grid">
              <HorairesBains />
            </div>
          </div>
          <p className="bains-note" data-rv>
            {t("Massages & soins à la carte sur place — gommage 15 €, massage relaxant à partir de 35 €.")}
          </p>
        </div>
    </section>
  );
}
