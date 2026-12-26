/**
 * Infos pratiques écrites par le marchand (Réglages). Tout est facultatif : une ligne vide n'est pas affichée sur le site.
 * Aucune valeur par défaut volontairement : ces informations doivent venir de l'établissement.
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

export const INFOS_VIDES: Infos = { linge: "", rendezVous: "", massage: "", adresse: "", voiture: "", transports: "", stationnement: "" };

export function resolveInfos(saved?: Partial<Infos> | null): Infos {
  return { ...INFOS_VIDES, ...saved };
}
