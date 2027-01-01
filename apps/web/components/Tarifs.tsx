"use client";

import { rangeesFormules, tarifsVisibles } from "@casbah/shared";
import { useI18n, fill } from "@/lib/i18n";
import { useSite } from "@/lib/site-context";
import { tarif } from "@/lib/format";

/** Tarifs et formules : réglés dans l'admin (page Tarifs). Rien à afficher = section absente. */
export default function Tarifs() {
  const { t, lang } = useI18n();
  const { tarifs } = useSite();
  const { formules } = tarifs;
  const rubriques = tarifs.rubriques.filter((r) => r.lignes.length > 0);
  if (!tarifsVisibles(tarifs)) return null;

  let rempli = 0;
  const cases = rangeesFormules(formules.length).map((span) => {
    const debut = rempli % 6 === 0;
    rempli += span;
    return { span, debut };
  });

  return (
    <section id="tarifs">
      <div className="ctn">
        <div className="chap-head">
          <h1 className="titre" data-rv>
            {t("Tarifs et ")}
            <em>{t("formules")}</em>.
          </h1>
        </div>

        {formules.length > 0 && (
          <div className="t-formules">
            {formules.map((f, i) => (
              <article className={"t-formule" + (cases[i]!.debut ? " debut" : "")} key={i} style={{ "--span": cases[i]!.span } as React.CSSProperties}>
                <h3>{t(f.nom)}</h3>
                <div className="px">{tarif(f.prix, lang)}</div>
                {f.detail && <p>{t(f.detail)}</p>}
                {f.note && <p className="note">{t(f.note)}</p>}
              </article>
            ))}
          </div>
        )}

        {rubriques.length > 0 && (
          <div className="t-rubriques">
            {rubriques.map((r) => (
              <div className="t-rubrique" key={r.id}>
                <h3>{t(r.titre)}</h3>
                {r.lignes.map((x, i) =>
                  x.prix === null ? (
                    <h4 key={i}>{t(x.nom)}</h4>
                  ) : (
                    <div className="t-ligne" key={i}>
                      <span>{t(x.nom)}</span>
                      <b>{x.des ? fill(t("dès {prix}"), { prix: tarif(x.prix, lang) }) : tarif(x.prix, lang)}</b>
                    </div>
                  ),
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
