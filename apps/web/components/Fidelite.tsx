"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { getLoyaltyProgram, isApiConfigured, type LoyaltyProgram } from "@/lib/api";

/** « Après 9 visites, profitez d'un rituel signature offert. » — la récompense est celle réglée dans l'admin. */
function apres(visites: number, recompense: string): string {
  const r = recompense.trim().replace(/\.$/, "");
  const bas = r.charAt(0).toLowerCase() + r.slice(1);
  const de = /^[aeiouyhàâéèêîôù]/i.test(bas) ? "d'" : "de ";
  return `Après ${visites} visites, profitez ${de}${bas}.`;
}

/** Bandeau « carte de fidélité » de l'accueil. N'apparaît que si le restaurant a ouvert le programme dans /admin. */
export default function Fidelite() {
  const { t } = useI18n();
  const [p, setP] = useState<LoyaltyProgram | null>(null);

  useEffect(() => {
    if (!isApiConfigured()) return;
    getLoyaltyProgram()
      .then(setP)
      .catch(() => setP(null));
  }, []);

  if (!p?.enabled) return null;
  return (
    <section id="fidelite">
      <div className="ctn">
        <div className="groupes-band">
          <div className="t">
            <div className="eyebrow">
              <span className="rule" />
              <span>{t("CARTE DE FIDÉLITÉ")}</span>
            </div>
            <h2 style={{ fontSize: "clamp(30px, 3.6vw, 46px)" }}>
              {t("Les belles habitudes méritent d'être ")}
              <em>{t("récompensées")}</em>.
            </h2>
            <p className="chap-copy">
              {t("Collectionnez les moments de bien-être, nous récompensons votre fidélité.")}
              <br />
              {apres(p.stampsForReward, p.rewardLabel)}
              {p.referralEnabled ? ` ${t("Et quand un ami vient grâce à vous, un tampon offert à chacun.")}` : ""}
            </p>
          </div>
          <a className="btn ghost" href="fidelite" data-mag data-cur>
            <span>{t("CRÉER MA CARTE")}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
