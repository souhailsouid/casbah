"use client";

import type { GroupReplyInput, GroupRequest, LoyaltyCard, LoyaltySettings, NotificationLog, Reservation, Restaurant } from "@casbah/shared";
import { API_URL, ApiError } from "./api";
import { getFirebaseAuth } from "./firebase-client";

/** Appel API authentifié (ID token Firebase en Bearer). Repris du wrapper de Flow. */
export async function adminFetch<T>(path: string, init?: RequestInit & { forceTokenRefresh?: boolean }): Promise<T> {
  const user = getFirebaseAuth().currentUser;
  const token = user ? await user.getIdToken(init?.forceTokenRefresh ?? false) : null;
  const { forceTokenRefresh: _f, headers, ...rest } = init ?? {};
  const res = await fetch(`${API_URL}/admin${path}`, {
    ...rest,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(headers as Record<string, string>),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    throw new ApiError(body.error ?? `Erreur ${res.status}`, res.status, body.code);
  }
  return res.json() as Promise<T>;
}

export const adminApi = {
  me: () => adminFetch<{ uid: string; email?: string; restaurantId?: string }>("/me"),
  inbox: () => adminFetch<{ today: string; pending: Reservation[]; upcoming: Reservation[] }>("/inbox"),
  list: (q: string) => adminFetch<{ items: Reservation[] }>(`/reservations?${q}`),
  get: (id: string) => adminFetch<{ reservation: Reservation; notifications: NotificationLog[] }>(`/reservations/${id}`),
  confirm: (id: string) => adminFetch<{ reservation: Reservation }>(`/reservations/${id}/confirm`, { method: "POST", body: "{}" }),
  decline: (id: string, reason?: string) => adminFetch<{ reservation: Reservation }>(`/reservations/${id}/decline`, { method: "POST", body: JSON.stringify({ reason }) }),
  cancel: (id: string, reason?: string) => adminFetch<{ reservation: Reservation }>(`/reservations/${id}/cancel`, { method: "POST", body: JSON.stringify({ reason }) }),
  message: (id: string, subject: string, text: string) =>
    adminFetch<{ notification: NotificationLog }>(`/reservations/${id}/message`, { method: "POST", body: JSON.stringify({ subject, text }) }),
  noShow: (id: string) => adminFetch<{ reservation: Reservation }>(`/reservations/${id}/no-show`, { method: "POST", body: "{}" }),
  restaurant: () => adminFetch<Restaurant>("/restaurant"),
  updateRestaurant: (patch: Partial<Restaurant>) => adminFetch<Restaurant>("/restaurant", { method: "PUT", body: JSON.stringify(patch) }),
  groupStatus: (id: string, status: GroupRequest["status"]) =>
    adminFetch<{ request: GroupRequest }>(`/groupes/${encodeURIComponent(id)}/status`, { method: "POST", body: JSON.stringify({ status }) }),
  groupReply: (id: string, body: GroupReplyInput) =>
    adminFetch<{ request: GroupRequest }>(`/groupes/${encodeURIComponent(id)}/reply`, { method: "POST", body: JSON.stringify(body) }),
  loyalty: {
    list: (q = "") => adminFetch<{ items: LoyaltyCard[] }>(`/loyalty/cards${q ? `?q=${encodeURIComponent(q)}` : ""}`),
    get: (id: string) => adminFetch<{ card: LoyaltyCard; settings: LoyaltySettings }>(`/loyalty/cards/${encodeURIComponent(id)}`),
    create: (body: { name: string; email: string; phone?: string; reminderOptIn: boolean }) =>
      adminFetch<{ card: LoyaltyCard; created: boolean }>("/loyalty/cards", { method: "POST", body: JSON.stringify(body) }),
    stamp: (id: string, force = false) =>
      adminFetch<{ card: LoyaltyCard; unlocked: number; referrerBonus: boolean }>(`/loyalty/cards/${encodeURIComponent(id)}/stamp`, { method: "POST", body: JSON.stringify({ force }) }),
    redeem: (id: string) => adminFetch<{ card: LoyaltyCard }>(`/loyalty/cards/${encodeURIComponent(id)}/redeem`, { method: "POST", body: "{}" }),
    correct: (id: string, reason: string) => adminFetch<{ card: LoyaltyCard }>(`/loyalty/cards/${encodeURIComponent(id)}/correct`, { method: "POST", body: JSON.stringify({ reason }) }),
    resend: (id: string) => adminFetch<{ ok: true }>(`/loyalty/cards/${encodeURIComponent(id)}/resend`, { method: "POST", body: "{}" }),
  },
};
