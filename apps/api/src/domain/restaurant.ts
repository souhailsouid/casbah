import { COLLECTIONS, DEFAULT_OFFERS, DEFAULT_SETTINGS, RESTAURANT_ID, resolveInfos, resolveMenu, resolveOffers, resolveTarifs, type ForfaitId, type Offer, type Restaurant, type RestaurantSettings } from "@casbah/shared";
import { getDb } from "../infra/firestore/client.js";

const CACHE_TTL_MS = 60_000;
let cache: { value: Restaurant; expiresAt: number } | null = null;
/** Dernières offres connues : survivent à l'expiration du cache. */
let lastOffers: Offer[] | null = null;

/** Lit l'établissement (avec cache 60 s). Le crée avec les réglages par défaut s'il n'existe pas encore. */
export async function getRestaurant(force = false): Promise<Restaurant> {
  if (!force && cache && Date.now() < cache.expiresAt) return cache.value;
  const ref = getDb().collection(COLLECTIONS.RESTAURANTS).doc(RESTAURANT_ID);
  const snap = await ref.get();
  let value: Restaurant;
  if (snap.exists) {
    const data = snap.data() as Omit<Restaurant, "id">;
    value = { id: RESTAURANT_ID, ...data, settings: { ...DEFAULT_SETTINGS, ...data.settings }, offers: resolveOffers(data.offers), menu: resolveMenu(data.menu), tarifs: resolveTarifs(data.tarifs), infos: resolveInfos(data.infos) };
  } else {
    value = {
      id: RESTAURANT_ID,
      name: "La Casbah",
      notifyEmail: process.env.MERCHANT_EMAIL ?? "contact@example.com",
      settings: DEFAULT_SETTINGS,
      offers: DEFAULT_OFFERS,
      menu: resolveMenu(),
      tarifs: resolveTarifs(),
      infos: resolveInfos(),
      createdAt: new Date().toISOString(),
    };
    // Les offres, la carte, les tarifs et les infos ne sont écrites en base que lorsque le marchand les modifie.
    const { id: _id, offers: _offers, menu: _menu, tarifs: _tarifs, infos: _infos, ...doc } = value;
    await ref.set(doc);
  }
  cache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
  lastOffers = value.offers ?? null;
  return value;
}

export async function updateRestaurant(patch: Partial<Omit<Restaurant, "id" | "createdAt">> & { settings?: RestaurantSettings }): Promise<Restaurant> {
  const ref = getDb().collection(COLLECTIONS.RESTAURANTS).doc(RESTAURANT_ID);
  await ref.set(patch, { merge: true });
  cache = null;
  return getRestaurant(true);
}

/**
 * Offre en vigueur (titre, prix) lue dans le dernier établissement chargé, sinon l'offre par défaut.
 * Synchrone pour les gabarits de messages : `getRestaurant()` est toujours appelé avant sur ces parcours.
 */
export function currentOffer(id: ForfaitId): Offer {
  const list = cache?.value.offers ?? lastOffers ?? DEFAULT_OFFERS;
  return list.find((o) => o.id === id) ?? DEFAULT_OFFERS.find((o) => o.id === id)!;
}
