"use client";

import { tarifsVisibles } from "@casbah/shared";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useSite } from "@/lib/site-context";
import { CONTACT, INSTAGRAM_URL } from "@/data/site";
import { Losange } from "./Icons";

export default function Footer() {
  const { t } = useI18n();
  const { openResa, infos, tarifs } = useSite();

  return (
    <footer>
      <div className="ctn">
        <div className="foot-mark" aria-hidden="true">
          LA CASBAH
        </div>
        <div className="foot-lockup" aria-hidden="true">
          <span>HAMMAM · SPA</span>
          <div className="lk">
            <i />
            <Losange size={11} />
            <i />
          </div>
          <em>Restaurant</em>
        </div>
        <div className="foot-grid">
          <div className="foot-col">
            <span className="l">{t("LE LIEU")}</span>
            <span>{infos.adresse}</span>
            <span>{CONTACT.ville}</span>
            {/\d/.test(CONTACT.telephone) && <span dir="ltr">{CONTACT.telephone}</span>}
          </div>
          <div className="foot-col">
            <span className="l">{t("DÉCOUVRIR")}</span>
            <Link href="/hammam" data-cur>
              {t("Le hammam")}
            </Link>
            <Link href="/restaurant" data-cur>
              {t("Le restaurant")}
            </Link>
            {tarifsVisibles(tarifs) && (
              <Link href="/tarifs" data-cur>
                {t("Tarifs")}
              </Link>
            )}
            <Link href="/offrir" data-cur>
              {t("Cartes cadeaux")}
            </Link>
          </div>
          <div className="foot-col">
            <span className="l">{t("RÉSERVER")}</span>
            <a
              href="/hammam"
              data-cur
              onClick={(e) => {
                e.preventDefault();
                openResa(null);
              }}
            >
              {t("Choisir un créneau")}
            </a>
            <Link href="/groupes" data-cur>
              {t("Groupes")}
            </Link>
            <Link href="/contact" data-cur>
              {t("Nous contacter")}
            </Link>
          </div>
          <div className="foot-col">
            <span className="l">{t("SUIVEZ-NOUS")}</span>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" data-cur>
              Instagram
            </a>
            <a href="#hero" data-cur>
              Facebook
            </a>
          </div>
        </div>
        <div className="foot-base">
          <span className="rule" />
          <span>{t("LA CASBAH — PLUS QU'UN REPAS, UNE EXPÉRIENCE.")}</span>
          <span className="rule" />
        </div>
        <p className="demo-note">{t("Site de démonstration — prix, avis et horaires fictifs, à valider avec l'établissement.")}</p>
      </div>
    </footer>
  );
}
