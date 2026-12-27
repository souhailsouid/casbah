// Refuse la construction du site si un texte public n'a pas sa traduction anglaise et arabe.
// Couvre : t("…"), fill(t("…")), les libellés des pages fidélité et annulation, et les contenus par défaut (offres, carte, récompense).
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as shared from "@casbah/shared";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (p) => readFileSync(join(web, p), "utf8");
const norm = (s) => s.replace(/\u00a0/g, " ").trim();
const connus = new Map(Object.entries(JSON.parse(lire("data/traductions.json"))).map(([k, v]) => [norm(k), v]));
const manquants = new Map();
const verifier = (texte, source) => {
  const k = norm(texte);
  if (!/\p{L}{2}/u.test(k)) return;
  const v = connus.get(k);
  // Un article seul (« Le », « Votre »…) peut être vide dans une langue : il est alors collé au mot suivant.
  const vide = v?.length === 2 && v.some((x) => !x.trim());
  if (v?.length !== 2 || (vide && !/^(Le|La|Les|L'|Nos|Votre)$/.test(k))) manquants.set(k, source);
};

const composants = readdirSync(join(web, "components")).filter((f) => f.endsWith(".tsx")).map((f) => `components/${f}`);
const pages = ["app/fidelite/page.tsx", "app/annulation/page.tsx"];
for (const f of [...composants, ...pages]) {
  for (const m of lire(f).matchAll(/\bt\(\s*("(?:[^"\\\n]|\\.)*")/g)) verifier(JSON.parse(m[1]), f);
}
// Textes passés à t() par une variable : libellés « nom / titre » des composants, phrases des deux pages.
for (const f of composants) for (const m of lire(f).matchAll(/\b(?:nom|titre): "([^"\\\n]+)"/g)) verifier(m[1], f);
for (const f of pages) for (const m of lire(f).matchAll(/"(\p{Lu}[^"\\\n]* [^"\\\n]*)"/gu)) if (m[1] !== "La Casbah") verifier(m[1], f);

const textes = (v) => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(textes) : v && typeof v === "object" ? Object.entries(v).filter(([k]) => k !== "id").flatMap(([, x]) => textes(x)) : []);
for (const nom of ["DEFAULT_OFFERS", "DEFAULT_MENU", "DEFAULT_TARIFS"]) {
  if (!shared[nom]) throw new Error(`${nom} introuvable dans @casbah/shared`);
  for (const s of textes(shared[nom])) verifier(s, nom);
}
verifier(shared.DEFAULT_LOYALTY.rewardLabel, "DEFAULT_LOYALTY");

if (manquants.size) {
  console.error(`${manquants.size} texte(s) sans traduction anglaise ou arabe (à ajouter dans data/traductions.json) :`);
  for (const [k, f] of manquants) console.error(`  - ${k}   [${f}]`);
  process.exit(1);
}
console.log(`Traductions complètes (${connus.size} textes en anglais et en arabe).`);
