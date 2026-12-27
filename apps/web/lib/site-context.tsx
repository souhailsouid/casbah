"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { FORFAITS_PAR_DEFAUT, montantsCadeau, toForfaits, type Forfait, type ForfaitId } from "@/data/site";
import { DEFAULT_MENU, DEFAULT_INFOS, DEFAULT_TARIFS, resolveInfos, resolveMenu, resolveTarifs, type Infos, type Menu, type Tarifs } from "@casbah/shared";
import { fetchInfos, fetchMenu, fetchOffers, fetchTarifs, isApiConfigured } from "@/lib/api";

export type DrawerId = "resa" | "gift" | "devis" | "carte";

type Ctx = {
  open: DrawerId | null;
  openDrawer: (id: DrawerId) => void;
  closeDrawer: () => void;
  /** Forfait présélectionné dans le tiroir de réservation. */
  forfait: ForfaitId | null;
  openResa: (forfait?: ForfaitId | null) => void;
  /** Montant sélectionné sur la carte cadeau (section Offrir → tiroir). */
  giftAmt: number;
  setGiftAmt: (n: number) => void;
  lightbox: boolean;
  setLightbox: (v: boolean) => void;
  /** Les 3 offres (valeurs par défaut, puis celles réglées par le marchand une fois chargées). */
  forfaits: Forfait[];
  /** La carte du restaurant (carte par défaut, puis celle réglée par le marchand). */
  menu: Menu;
  /** Tarifs et formules (grille d'exemple, puis ceux réglés par le marchand). */
  tarifs: Tarifs;
  /** Infos pratiques écrites par le marchand (lignes vides = non affichées). */
  infos: Infos;
};

const SiteContext = createContext<Ctx | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<DrawerId | null>(null);
  const [forfait, setForfait] = useState<ForfaitId | null>(null);
  const [forfaits, setForfaits] = useState<Forfait[]>(FORFAITS_PAR_DEFAUT);
  const [giftAmt, setGiftAmt] = useState(() => FORFAITS_PAR_DEFAUT.find((f) => f.id === "evasion")!.prix);
  const [menu, setMenu] = useState<Menu>(DEFAULT_MENU);
  const [tarifs, setTarifs] = useState<Tarifs>(DEFAULT_TARIFS);
  const [infos, setInfos] = useState<Infos>(DEFAULT_INFOS);
  const [lightbox, setLightbox] = useState(false);

  const openDrawer = useCallback((id: DrawerId) => setOpen(id), []);
  const closeDrawer = useCallback(() => setOpen(null), []);
  const openResa = useCallback((f?: ForfaitId | null) => {
    if (f) setForfait(f);
    setOpen("resa");
  }, []);

  // Offres réglées par le marchand. En cas d'échec (API absente ou ancienne), on garde les valeurs par défaut.
  useEffect(() => {
    if (!isApiConfigured()) return;
    let cancelled = false;
    fetchOffers()
      .then((res) => {
        if (cancelled || !Array.isArray(res.offers)) return;
        const next = toForfaits(res.offers);
        setForfaits(next);
        // Le montant de carte cadeau présélectionné suit le prix de l'évasion.
        setGiftAmt((cur) => (montantsCadeau(next).some((m) => m.montant === cur) ? cur : next.find((f) => f.id === "evasion")!.prix));
      })
      .catch(() => {});
    fetchInfos()
      .then((res) => {
        if (!cancelled) setInfos(resolveInfos(res.infos));
      })
      .catch(() => {});
    fetchMenu()
      .then((res) => {
        if (!cancelled && res.menu) setMenu(resolveMenu(res.menu));
      })
      .catch(() => {});
    fetchTarifs()
      .then((res) => {
        if (!cancelled && res.tarifs) setTarifs(resolveTarifs(res.tarifs));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Bloque le défilement de la page quand un tiroir est ouvert.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Échap : ferme la lightbox, sinon le tiroir ouvert.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (lightbox) setLightbox(false);
      else setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const value = useMemo<Ctx>(
    () => ({ open, openDrawer, closeDrawer, forfait, openResa, giftAmt, setGiftAmt, lightbox, setLightbox, forfaits, menu, tarifs, infos }),
    [open, openDrawer, closeDrawer, forfait, openResa, giftAmt, lightbox, forfaits, menu, tarifs, infos],
  );
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): Ctx {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite doit être utilisé dans <SiteProvider>");
  return ctx;
}
