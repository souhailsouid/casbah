import type { Locale } from "./types.js";

/** Demande de devis groupes / CSE envoyée depuis le site. L'ordre suit celui des boutons du formulaire. */
export const GROUP_TYPES = ["evjf", "anniversaire", "entreprise", "autre"] as const;
export const GROUP_MOMENTS = ["matin", "midi", "apres-midi", "soir"] as const;
export type GroupType = (typeof GROUP_TYPES)[number];
export type GroupMoment = (typeof GROUP_MOMENTS)[number];

export const GROUP_TYPE_LABELS_FR: Record<GroupType, string> = { evjf: "EVJF", anniversaire: "Anniversaire", entreprise: "Équipe & CSE", autre: "Autre" };
export const GROUP_MOMENT_LABELS_FR: Record<GroupMoment, string> = { matin: "En matinée", midi: "Le midi", "apres-midi": "L'après-midi", soir: "En soirée" };

export const GROUP_MIN_PERSONS = 8;
export const GROUP_MAX_PERSONS = 60;

/** Suivi d'un e-mail lié à la demande. */
export interface GroupMail {
  status: "queued" | "sent" | "failed";
  attempts: number;
  error?: string | null;
}

export interface GroupRequest {
  id: string;
  type: GroupType;
  persons: number;
  repas: boolean;
  /** YYYY-MM-DD, facultative. */
  date?: string;
  moment?: GroupMoment;
  name: string;
  /** E.164. Au moins l'un des deux (téléphone, e-mail) est toujours présent. */
  phone?: string;
  email?: string;
  locale: Locale;
  /** new = à traiter, done = traitée par le restaurant. */
  status: "new" | "done";
  createdAt: string;
  updatedAt: string;
  mail: { merchant: GroupMail; customer?: GroupMail };
  /** Vrai tant qu'un e-mail reste à envoyer (relancé par le cron). */
  mailPending: boolean;
}
