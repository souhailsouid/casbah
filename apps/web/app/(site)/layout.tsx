"use client";

import type { ReactNode } from "react";
import { I18nProvider } from "@/lib/i18n";
import { SiteProvider } from "@/lib/site-context";
import Loader from "@/components/Loader";
import Effects from "@/components/Effects";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import ResaDrawer from "@/components/ResaDrawer";
import GiftDrawer from "@/components/GiftDrawer";
import DevisDrawer from "@/components/DevisDrawer";
import CarteDrawer from "@/components/CarteDrawer";

/** Cadre commun aux pages du site : menu, pied de page et tiroirs restent en place d'une page à l'autre. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <SiteProvider>
        <Loader />
        <Effects />
        <Nav />
        <main>{children}</main>
        <Footer />
        <ResaDrawer />
        <GiftDrawer />
        <DevisDrawer />
        <CarteDrawer />
      </SiteProvider>
    </I18nProvider>
  );
}
