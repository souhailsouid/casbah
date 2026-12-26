import { COLLECTIONS, RESTAURANT_ID, parseContact, type CreateGroupRequestInput, type GroupRequest } from "@casbah/shared";
import { getDb } from "../infra/firestore/client.js";
import { DomainError } from "./reservations.js";

export const groupRequests = () => getDb().collection(COLLECTIONS.groupRequests(RESTAURANT_ID));

/** Enregistre la demande. La clé d'idempotence sert d'identifiant : un second envoi du même formulaire ne crée rien. */
export async function createGroupRequest(input: CreateGroupRequestInput): Promise<{ request: GroupRequest; created: boolean }> {
  const contact = parseContact(input.contact);
  if (!contact) throw new DomainError("contact", "Téléphone ou e-mail illisible.", 400);
  const now = new Date().toISOString();
  const queued = { status: "queued" as const, attempts: 0 };
  const data: Omit<GroupRequest, "id"> = {
    type: input.type,
    persons: input.persons,
    repas: input.repas,
    ...(input.date ? { date: input.date } : {}),
    ...(input.moment ? { moment: input.moment } : {}),
    name: input.name,
    ...contact,
    locale: input.locale,
    status: "new",
    createdAt: now,
    updatedAt: now,
    mail: { merchant: queued, ...("email" in contact ? { customer: queued } : {}) },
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

export async function setGroupRequestStatus(id: string, status: GroupRequest["status"]): Promise<GroupRequest> {
  const ref = groupRequests().doc(id);
  if (!(await ref.get()).exists) throw new DomainError("not_found", "Demande introuvable.", 404);
  await ref.update({ status, updatedAt: new Date().toISOString() });
  return { id, ...((await ref.get()).data() as Omit<GroupRequest, "id">) };
}
