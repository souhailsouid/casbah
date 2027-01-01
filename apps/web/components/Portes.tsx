"use client";

import Link from "next/link";
import { fill, useI18n } from "@/lib/i18n";
import { useSite } from "@/lib/site-context";
import { euros, prix } from "@/lib/format";
import { Fleche } from "./Icons";

/** Les entrées de l'accueil : une porte par activité, visible sans faire défiler. */
export default function Portes() {
  const { t, lang } = useI18n();
  const { forfaits, menu } = useSite();
  const portes = [
    { href: "/hammam", titre: "Le hammam", texte: fill(t("dès {prix}"), { prix: euros(Math.min(...forfaits.map((f) => f.prix)), lang) }) },
    { href: "/restaurant", titre: "Le restaurant", texte: fill(t("formule à {prix}"), { prix: prix(menu.formule.prix, lang) }) },
    { href: "/offrir", titre: "Cartes cadeaux", texte: t("Hammam, dîner, ou les deux") },
    { href: "/groupes", titre: "Groupes", texte: t("Devis sous 24 h") },
  ];
  return (
    <div className="portes">
      {portes.map((p) => (
        <Link key={p.href} href={p.href} className="porte-lien" data-cur>
          <span className="n">{t(p.titre)}</span>
          <span className="d">{p.texte}</span>
          <Fleche />
        </Link>
      ))}
    </div>
  );
}
