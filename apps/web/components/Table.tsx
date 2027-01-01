"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useSite } from "@/lib/site-context";
import { selectionAccueil } from "@casbah/shared";
import { prix } from "@/lib/format";
import { Fleche } from "./Icons";
import { HorairesRestaurant } from "./Horaires";

export default function Table() {
  const { t, lang } = useI18n();
  const { openDrawer, menu } = useSite();
  const { formule } = menu;

  return (
    <section id="table">
      <div className="ctn">
        <div className="grid">
          <div>
            <div className="chap-head" style={{ marginBottom: 0 }}>
              <h1 className="titre" data-rv>
                {t("La table aux saveurs ")}
                <em>{t("d'Orient")}</em>.
              </h1>
              <p className="chap-copy" data-rv style={{ "--d": ".2s" } as React.CSSProperties}>
                {t("Brochettes, tagines mijotés, couscous le vendredi. On y vient enveloppé dans son peignoir après le hammam — ou juste pour la table.")}
              </p>
            </div>
            <div className="formule" data-rv style={{ "--d": ".3s" } as React.CSSProperties}>
              <div className="l">
                <small>{t(formule.titre)}</small>
                <div>{t(formule.detail)}</div>
                {formule.supplementAccueil && <div style={{ fontSize: 12, marginTop: 4, color: "#8A6A24" }}>{t(formule.supplementAccueil)}</div>}
              </div>
              <div className="p">{prix(formule.prix, lang)}</div>
            </div>
            <button
              type="button"
              data-cur
              data-rv
              onClick={() => openDrawer("carte")}
              style={{ "--d": ".4s", display: "flex", alignItems: "center", gap: 10, background: "none", border: 0, padding: 0, marginTop: 26, cursor: "pointer" } as React.CSSProperties}
            >
              <span style={{ fontFamily: "'Figtree', sans-serif", fontSize: 14, fontWeight: 600, letterSpacing: ".08em", color: "var(--or)" }}>
                {t("VOIR TOUTE LA CARTE")}
              </span>
              <Fleche />
            </button>
            <div className="table-infos">
              <HorairesRestaurant />
              <Link className="btn ghost" href="/contact#acces" data-cur>
                <span>{t("NOUS TROUVER")}</span>
              </Link>
            </div>
          </div>
          <div className="carte" data-rv style={{ "--d": ".2s" } as React.CSSProperties}>
            <div className="head">{t("NOS SPÉCIALITÉS")}</div>
            {selectionAccueil(menu).map(({ item: p, section }, i) => (
              <div className="plat" data-cur key={i}>
                <span className="n">
                  {t(p.nom)}
                  {/vendredi/i.test(section.sousTitre) && <span className="note"> {t("— le vendredi")}</span>}
                </span>
                <span className="dots" />
                <span className="px">{prix(p.prix, lang)}</span>
              </div>
            ))}
            <div className="foot">
              <span>{t("FAIT MAISON")}</span>
              <span className="rule" />
              <span>{t("PRODUITS DE QUALITÉ")}</span>
              <span className="rule" />
              <span>{t("MOMENTS DE PARTAGE")}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
