import { formatHour } from "@casbah/shared";

const NBSP = " ";

/** 15.9 → « 15,90 € » en français, « €15.90 » en anglais, « 15.90 € » en arabe. */
export function prix(n: number, lang: string = "fr"): string {
  const s = n.toFixed(2);
  return lang === "en" ? `€${s}` : (lang === "fr" ? s.replace(".", ",") : s) + NBSP + "€";
}

/** 49 → « 49 € », « €49 » en anglais (montants ronds : forfaits, cartes cadeaux, acomptes). */
export function euros(n: number, lang: string = "fr"): string {
  return lang === "en" ? `€${n}` : n + NBSP + "€";
}

/** Tarif : « 27 € » si le montant est rond, « 19,90 € » sinon. */
export function tarif(n: number, lang: string = "fr"): string {
  return Number.isInteger(n) ? euros(n, lang) : prix(n, lang);
}

/** Plage horaire : « 9h00 — 14h30 » en français, « 09:00 — 14:30 » dans les autres langues. */
export function plage([debut, fin]: readonly [number, number], lang: string = "fr"): string {
  const h = (x: number) => (lang === "fr" ? `${Math.floor(x)}h${x % 1 ? "30" : "00"}` : formatHour(x, true));
  return `${h(debut)} — ${h(fin)}`;
}

/** Heure d'un créneau : 20.5 → « 20h30 » en français, « 20:30 » dans les autres langues. */
export function heure(h: number, lang: string = "fr"): string {
  return formatHour(h, lang !== "fr");
}
