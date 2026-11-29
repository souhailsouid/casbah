/**
 * Réservations fictives pour voir /admin en situation (pile, aujourd'hui, historique).
 * Passe par le code métier (créneaux, capacité, historique). N'envoie rien : les notifications
 * ne partent que depuis les routes HTTP, pas depuis ce script.
 * Tous les clients s'appellent « TEST … » et ont un numéro +33 6 00 00 00 xx.
 *
 *   pnpm exec tsx --env-file=$HOME/.casbah/api.env scripts/seed-demo.ts           → crée les exemples
 *   pnpm exec tsx --env-file=$HOME/.casbah/api.env scripts/seed-demo.ts --clean   → les supprime (places libérées)
 *
 * Toujours lancer --clean avant de recréer : l'anti-doublon bloque les demandes en attente,
 * mais pas les exemples déjà confirmés, refusés ou annulés.
 */
import { randomUUID } from "node:crypto";
import { COLLECTIONS, RESTAURANT_ID, type ReservationStatus } from "@casbah/shared";
import { initializeFirebase } from "../src/infra/auth/firebase-admin.js";
import { getDb } from "../src/infra/firestore/client.js";
import { createReservation, transition, DomainError } from "../src/domain/reservations.js";

initializeFirebase();
const TAG = "TEST";
const col = () => getDb().collection(COLLECTIONS.reservations(RESTAURANT_ID));

/** Date locale (Paris) décalée de n jours, au format AAAA-MM-JJ. */
function day(offset: number): string {
  const d = new Date(Date.now() + offset * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);
}
/** Prochain jour (à partir de demain) qui n'est pas un mardi, ou qui l'est si `tuesday`. */
function nextDay(fromOffset: number, tuesday = false): string {
  for (let i = fromOffset; i < fromOffset + 14; i++) {
    const wd = new Date(day(i) + "T12:00:00").getDay();
    if ((wd === 2) === tuesday) return day(i);
  }
  throw new Error("aucun jour trouvé");
}

async function clean() {
  const snap = await col().get();
  let n = 0;
  for (const doc of snap.docs) {
    const r = doc.data() as { status: ReservationStatus; customer?: { name?: string } };
    if (!r.customer?.name?.startsWith(TAG)) continue;
    if (r.status === "pending" || r.status === "confirmed") {
      await transition(doc.id, "cancelled", "system", "nettoyage des exemples").catch(() => undefined);
    }
    await doc.ref.delete();
    n++;
  }
  console.log(`${n} réservation(s) d'exemple supprimée(s).`);
}

type Ex = {
  name: string; forfait: "entree" | "rituel" | "evasion"; espace: "femmes" | "hommes";
  persons: number; date: string; hour: number; notes?: string;
  then?: { to: ReservationStatus; reason?: string };
};

async function seed() {
  const today = day(0);
  const hourNow = parseInt(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date()), 10);
  const todayIsTuesday = new Date(today + "T12:00:00").getDay() === 2;
  const examples: Ex[] = [
    // À traiter (pending)
    { name: `${TAG} Samira B.`, forfait: "rituel", espace: "femmes", persons: 2, date: nextDay(1), hour: 10, notes: "Anniversaire de ma sœur" },
    { name: `${TAG} Karim L.`, forfait: "evasion", espace: "hommes", persons: 3, date: nextDay(1), hour: 17 },
    { name: `${TAG} Inès M.`, forfait: "entree", espace: "femmes", persons: 1, date: nextDay(2, true), hour: 15 },
    { name: `${TAG} Youssef A.`, forfait: "rituel", espace: "hommes", persons: 2, date: nextDay(3), hour: 19, notes: "Première visite" },
    // Confirmées (dont aujourd'hui si un créneau reste ouvert ce soir côté hommes)
    ...(!todayIsTuesday && hourNow < 20
      ? [{ name: `${TAG} Nadia et Omar`, forfait: "evasion" as const, espace: "hommes" as const, persons: 2, date: today, hour: 20, then: { to: "confirmed" as const } }]
      : []),
    { name: `${TAG} Lina K.`, forfait: "rituel", espace: "femmes", persons: 4, date: nextDay(1), hour: 11, then: { to: "confirmed" } },
    // Historique
    { name: `${TAG} Mehdi R.`, forfait: "entree", espace: "hommes", persons: 2, date: nextDay(2), hour: 16, then: { to: "declined", reason: "Créneau réservé pour un groupe" } },
    { name: `${TAG} Sarah D.`, forfait: "evasion", espace: "femmes", persons: 2, date: nextDay(3), hour: 12, then: { to: "cancelled" } },
  ];

  let i = 10;
  for (const ex of examples) {
    i++;
    try {
      const { reservation } = await createReservation({
        forfait: ex.forfait, espace: ex.espace, persons: ex.persons, date: ex.date, hour: ex.hour,
        customer: { name: ex.name, phone: `+336000000${i}`, whatsappOptIn: false, locale: "fr" },
        notes: ex.notes, idempotencyKey: randomUUID(),
      });
      let status = reservation.status;
      if (ex.then) {
        const by = ex.then.to === "cancelled" ? "customer" : "admin:seed";
        status = (await transition(reservation.id, ex.then.to, by, ex.then.reason)).status;
      }
      console.log(`✓ ${ex.name.padEnd(22)} ${ex.date} ${String(ex.hour).padStart(2)}h ${ex.espace.padEnd(7)} → ${status}`);
    } catch (e) {
      console.log(`✗ ${ex.name} (${ex.date} ${ex.hour}h) : ${e instanceof DomainError ? e.message : String(e)}`);
    }
  }
}

if (process.argv.includes("--clean")) await clean();
else await seed();
process.exit(0);
