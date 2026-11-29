/**
 * Vérification légère de l'e-mail saisi dans le tiroir de réservation.
 * - format plausible (une @, un domaine avec un point) ;
 * - suggestion pour les fautes de frappe sur les domaines courants (gmial.com → gmail.com).
 * Ne détecte pas une faute dans la partie avant l'@ (ex. prénom mal tapé) : c'est le rôle de l'écran de relecture.
 */

const DOMAINS = [
  "gmail.com", "googlemail.com", "hotmail.com", "hotmail.fr", "outlook.com", "outlook.fr", "live.fr", "live.com",
  "yahoo.com", "yahoo.fr", "icloud.com", "me.com", "orange.fr", "wanadoo.fr", "free.fr", "sfr.fr", "laposte.net",
  "bbox.fr", "aol.com", "proton.me", "protonmail.com",
];

export function isEmailPlausible(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim());
}

function distance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length]![b.length]!;
}

/** Adresse corrigée si le domaine ressemble fortement à un domaine courant, sinon null. */
export function suggestEmail(email: string): string | null {
  const v = email.trim().toLowerCase();
  const at = v.lastIndexOf("@");
  if (at < 1 || at === v.length - 1) return null;
  const local = v.slice(0, at);
  const domain = v.slice(at + 1);
  if (DOMAINS.includes(domain)) return null;
  if (!domain.includes(".")) {
    const m = DOMAINS.find((d) => d.startsWith(domain + "."));
    return m ? `${local}@${m}` : null;
  }
  let best: string | null = null;
  let bestD = Infinity;
  for (const d of DOMAINS) {
    const dist = distance(domain, d);
    if (dist < bestD) {
      bestD = dist;
      best = d;
    }
  }
  // 1 à 2 fautes sur un domaine assez long (gmial.com, gmail.con, hotmial.fr…).
  if (best && bestD <= 2 && domain.length >= 5) return `${local}@${best}`;
  return null;
}
