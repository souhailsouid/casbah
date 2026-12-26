/**
 * Infos pratiques écrites par le marchand (Réglages). Tout est facultatif : une ligne vide n'est pas affichée sur le site.
 * Seule l'adresse a une valeur par défaut (donnée par l'établissement) : le reste doit venir de lui.
 */
export interface Infos {
  /** Peignoir, serviette, mules : compris ou non. */
  linge: string;
  /** Soins avec ou sans rendez-vous. */
  rendezVous: string;
  /** Type de massage (dos, corps, galets chauds…). */
  massage: string;
  /** Numéro et rue ; la ville est ajoutée par le site. */
  adresse: string;
  voiture: string;
  transports: string;
  stationnement: string;
}

export const ADRESSE = "2A rue Denis Papin";
export const VILLE = "77680 Roissy-en-Brie";

export const DEFAULT_INFOS: Infos = { linge: "", rendezVous: "", massage: "", adresse: ADRESSE, voiture: "", transports: "", stationnement: "" };

export function resolveInfos(saved?: Partial<Infos> | null): Infos {
  // Une adresse vidée par erreur ne laisse pas le site sans adresse.
  return { ...DEFAULT_INFOS, ...saved, adresse: saved?.adresse || ADRESSE };
}
