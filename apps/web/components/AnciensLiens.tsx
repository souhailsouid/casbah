"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Les e-mails déjà envoyés et les liens partagés pointent vers « /#bains », « /#infos »… : on ouvre la page correspondante. */
const PAGES: Record<string, string> = {
  "#bains": "/hammam",
  "#tarifs": "/tarifs",
  "#table": "/restaurant",
  "#offrir": "/offrir",
  "#groupes": "/groupes",
  "#infos": "/contact",
  "#acces": "/contact#acces",
};

export default function AnciensLiens() {
  const router = useRouter();
  useEffect(() => {
    const ouvrir = () => {
      const page = PAGES[window.location.hash];
      if (page) router.replace(page);
    };
    ouvrir();
    window.addEventListener("hashchange", ouvrir);
    return () => window.removeEventListener("hashchange", ouvrir);
  }, [router]);
  return null;
}
