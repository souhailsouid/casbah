"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { tarifsVisibles } from "@casbah/shared";
import { useI18n, type Lang } from "@/lib/i18n";
import { useSite } from "@/lib/site-context";
import { Porte } from "./Icons";

const LIENS = [
  { href: "/hammam", nom: "Le hammam" },
  { href: "/restaurant", nom: "Le restaurant" },
  { href: "/tarifs", nom: "Tarifs" },
  { href: "/offrir", nom: "Cartes cadeaux" },
  { href: "/groupes", nom: "Groupes" },
  { href: "/contact", nom: "Contact" },
];

export default function Nav() {
  const { t, lang, setLang } = useI18n();
  const { openResa, tarifs } = useSite();
  const page = usePathname();
  const liens = LIENS.filter((l) => l.href !== "/tarifs" || tarifsVisibles(tarifs));
  const [solid, setSolid] = useState(false);
  const [hide, setHide] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    let lastY = 0;
    const onScroll = () => {
      const y = window.scrollY;
      setSolid(y > 40);
      setHide(y > 300 && y > lastY);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menu ? "hidden" : "";
  }, [menu]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <nav id="nav" className={(solid ? "solid " : "") + (hide ? "hide" : "")}>
        <Link className="brand" href="/" aria-label="La Casbah — accueil">
          <Porte size={24} />
          <span className="word">
            <b>LA CASBAH</b>
            <small>{t("HAMMAM · SPA · RESTAURANT")}</small>
          </span>
        </Link>
        <div className="links">
          {liens.map((l) => (
            <Link key={l.href} href={l.href} aria-current={page === l.href ? "page" : undefined} data-cur>
              {t(l.nom)}
            </Link>
          ))}
        </div>
        <div className="nav-right">
          <select id="lang-sel" aria-label={t("Langue / Language")} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="fr">FR</option>
            <option value="en">EN</option>
            <option value="ar">AR</option>
          </select>
          <a
            className="btn sm"
            href="/hammam"
            data-mag
            data-cur
            onClick={(e) => {
              e.preventDefault();
              openResa(null);
            }}
          >
            <span>{t("RÉSERVER")}</span>
          </a>
          <button id="burger" aria-label={t("Ouvrir le menu")} aria-expanded={menu} onClick={() => setMenu(true)}>
            <i />
            <i />
            <i />
          </button>
        </div>
      </nav>

      <div id="menu" className={menu ? "open" : ""} aria-hidden={!menu}>
        <button className="close" aria-label={t("Fermer le menu")} onClick={() => setMenu(false)}>
          ×
        </button>
        {[{ href: "/", nom: "Accueil" }, ...liens].map((l) => (
          <Link key={l.href} href={l.href} aria-current={page === l.href ? "page" : undefined} onClick={() => setMenu(false)}>
            {t(l.nom)}
          </Link>
        ))}
        <button
          type="button"
          className="btn"
          onClick={() => {
            setMenu(false);
            openResa(null);
          }}
        >
          <span>{t("RÉSERVER")}</span>
        </button>
      </div>
    </>
  );
}
