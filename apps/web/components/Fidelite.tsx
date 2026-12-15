"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { getLoyaltyProgram, isApiConfigured, type LoyaltyProgram } from "@/lib/api";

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
              {t("Revenez,")} <em>{t("on vous le rend")}</em>.
            </h2>
            <p className="chap-copy">
              {t("Un tampon à chaque visite, dans votre téléphone. Au bout de")} {p.stampsForReward} : {p.rewardLabel.toLowerCase()}.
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
