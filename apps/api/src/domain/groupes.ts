import { COLLECTIONS, RESTAURANT_ID, parseContact, type CreateGroupRequestInput, type GroupReply, type GroupRequest } from "@casbah/shared";
import { FieldValue } from "firebase-admin/firestore";
import { getDb } from "../infra/firestore/client.js";
import { DomainError } from "./reservations.js";

export const groupRequests = () => getDb().collection(COLLECTIONS.groupRequests(RESTAURANT_ID));

/** Enregistre la demande. La clé d'idempotence sert d'identifiant : un second envoi du même formulaire ne crée rien. */
export async function createGroupRequest(input: CreateGroupRequestInput): Promise<{ request: GroupRequest; created: boolean }> {
  const legacy: { phone?: string; email?: string } = (input.contact && parseContact(input.contact)) || {};
  const phone = input.phone ?? legacy.phone;
  const email = input.email ?? legacy.email;
  if (!phone && !email) throw new DomainError("contact", "Téléphone ou e-mail illisible.", 400);
  const now = new Date().toISOString();
  const queued = { status: "queued" as const, attempts: 0 };
  const data: Omit<GroupRequest, "id"> = {
    type: input.type,
    persons: input.persons,
    repas: input.repas,
    ...(input.date ? { date: input.date } : {}),
    ...(input.moment ? { moment: input.moment } : {}),
    name: input.name,
    ...(phone ? { phone, ...(input.phone ? { whatsappOptIn: input.whatsappOptIn } : {}) } : {}),
    ...(email ? { email } : {}),
    locale: input.locale,
    status: "new",
    createdAt: now,
    updatedAt: now,
    mail: { merchant: queued, ...(email ? { customer: queued } : {}) },
    mailPending: true,
  };
  const ref = groupRequests().doc(input.idempotencyKey);
  const existing = await getDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return snap.data() as Omit<GroupRequest, "id">;
    tx.set(ref, data);
    return null;
  });
  return { request: { id: ref.id, ...(existing ?? data) }, created: !existing };
}

export async function getGroupRequest(id: string): Promise<GroupRequest> {
  const snap = await groupRequests().doc(id).get();
  if (!snap.exists) throw new DomainError("not_found", "Demande introuvable.", 404);
  return { id, ...(snap.data() as Omit<GroupRequest, "id">) };
}

/** Note la réponse envoyée et donne son statut à la demande. */
export async function recordGroupReply(id: string, reply: GroupReply): Promise<GroupRequest> {
  await groupRequests().doc(id).update({ status: reply.action, replies: FieldValue.arrayUnion(reply), updatedAt: reply.at });
  return getGroupRequest(id);
}

export async function setGroupRequestStatus(id: string, status: GroupRequest["status"]): Promise<GroupRequest> {
  const ref = groupRequests().doc(id);
  if (!(await ref.get()).exists) throw new DomainError("not_found", "Demande introuvable.", 404);
  await ref.update({ status, updatedAt: new Date().toISOString() });
  return { id, ...((await ref.get()).data() as Omit<GroupRequest, "id">) };
}
