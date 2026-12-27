import type { AvailabilityDay, CreateGroupRequestInput, CreateReservationInput, Infos, Menu, Offer, Tarifs } from "@casbah/shared";

/** URL de l'API (NEXT_PUBLIC_API_URL). Absente = le site reste en mode démo (réservations simulées). */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const isApiConfigured = () => API_URL.length > 0;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...(init?.headers as Record<string, string>) },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    throw new ApiError(body.error ?? `Erreur ${res.status}`, res.status, body.code);
  }
  return res.json() as Promise<T>;
}

export function fetchAvailability(espace: "femmes" | "hommes", days = 12) {
  return request<{ espace: string; maxPersons: number; days: AvailabilityDay[] }>(`/availability?espace=${espace}&days=${days}`);
}

/** Les 3 offres réglées par le marchand (absent sur une ancienne API : le site garde ses valeurs par défaut). */
export function fetchOffers() {
  return request<{ offers: Offer[] }>("/offers");
}

/** Tarifs et formules réglés par le marchand (même repli que les offres). */
export function fetchTarifs() {
  return request<{ tarifs: Tarifs }>("/tarifs");
}

/** La carte réglée par le marchand (même repli que les offres). */
export function fetchMenu() {
  return request<{ menu: Menu }>("/menu");
}

/** Infos pratiques écrites par le marchand. */
export function fetchInfos() {
  return request<{ infos: Infos }>("/infos");
}

export function createReservation(body: CreateReservationInput) {
  return request<{ id: string; status: string; depositDue: number; priceTotal: number }>("/reservations", { method: "POST", body: JSON.stringify(body) });
}

/** Demande de devis groupes / CSE. */
export function createGroupRequest(body: CreateGroupRequestInput) {
  return request<{ ok: true }>("/groupes", { method: "POST", body: JSON.stringify(body) });
}

export interface CancelInfo {
  id: string;
  status: string;
  date: string;
  hour: number;
  persons: number;
  forfait: string;
  espace: "femmes" | "hommes";
  name: string;
  canCancel: boolean;
  cancelDeadlineHours: number;
}

export function getCancelInfo(id: string, token: string) {
  return request<CancelInfo>(`/reservations/${encodeURIComponent(id)}/cancel/${encodeURIComponent(token)}`);
}

export function cancelReservation(id: string, token: string) {
  return request<{ id: string; status: string }>(`/reservations/${encodeURIComponent(id)}/cancel/${encodeURIComponent(token)}`, { method: "POST" });
}

/* ---------- Carte de fidélité ---------- */

export interface LoyaltyProgram {
  enabled: boolean;
  stampsForReward: number;
  rewardLabel: string;
  referralEnabled: boolean;
  reminderWeeks: number;
}

export function getLoyaltyProgram() {
  return request<LoyaltyProgram>("/loyalty/program");
}

export function signupLoyalty(body: { name: string; email: string; phone?: string; reminderOptIn: boolean; ref?: string; locale?: "fr" | "en" | "ar"; website?: string }) {
  return request<{ status: "created"; id: string; token: string } | { status: "exists" }>("/loyalty/cards", { method: "POST", body: JSON.stringify(body) });
}

export function getLoyaltyCard(id: string, token: string) {
  return request<import("@casbah/shared").LoyaltyCardView>(`/loyalty/cards/${encodeURIComponent(id)}/${encodeURIComponent(token)}`);
}

export function setLoyaltyReminders(id: string, token: string, optIn: boolean) {
  return request<{ reminderOptIn: boolean }>(`/loyalty/cards/${encodeURIComponent(id)}/${encodeURIComponent(token)}/reminders`, { method: "POST", body: JSON.stringify({ optIn }) });
}
