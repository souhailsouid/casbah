"use client";

import { useEffect, useState } from "react";
import { DEFAULT_LOYALTY, OFFER_MAX_FEATURES, OFFER_MIN_FEATURES, resolveInfos, resolveOffers, type Espace, type Infos, type LoyaltySettings, type Offer, type Restaurant, type RestaurantSettings } from "@casbah/shared";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/admin/AdminShell";

const DAYS: { i: 0 | 1 | 2 | 3 | 4 | 5 | 6; l: string }[] = [
  { i: 1, l: "Lundi" },
  { i: 2, l: "Mardi" },
  { i: 3, l: "Mercredi" },
  { i: 4, l: "Jeudi" },
  { i: 5, l: "Vendredi" },
  { i: 6, l: "Samedi" },
  { i: 0, l: "Dimanche" },
];

const MINUTES = [0, 15, 30, 45];

/** Heure d'un créneau : une liste pour l'heure, une pour les minutes (quart d'heure). Valeur en heures décimales (20.5 = 20h30). */
function TimeSelect({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const total = Math.round(value * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const minutes = MINUTES.includes(m) ? MINUTES : [...MINUTES, m].sort((a, b) => a - b);
  return (
    <span className="adm-time">
      <select aria-label={`${label}, heure`} value={h} onChange={(e) => onChange(+e.target.value + m / 60)}>
        {Array.from({ length: 24 }, (_, i) => (
          <option key={i} value={i}>
            {i} h
          </option>
        ))}
      </select>
      <select aria-label={`${label}, minutes`} value={m} onChange={(e) => onChange(h + +e.target.value / 60)}>
        {minutes.map((x) => (
          <option key={x} value={x}>
            {String(x).padStart(2, "0")}
          </option>
        ))}
      </select>
    </span>
  );
}

const INFOS_CHAMPS: { k: keyof Infos; l: string; ex: string; max: number }[] = [
  { k: "linge", l: "Peignoir, serviette et mules", ex: "Indiquez s'ils sont compris, en location ou à apporter", max: 240 },
  { k: "rendezVous", l: "Avec ou sans rendez-vous", ex: "Indiquez quels soins demandent un rendez-vous", max: 240 },
  { k: "massage", l: "Type de massage", ex: "Dos, corps, galets chauds…", max: 240 },
  { k: "adresse", l: "Adresse (numéro et rue)", ex: "La ville est ajoutée automatiquement", max: 120 },
  { k: "voiture", l: "Venir en voiture", ex: "Axe principal, sortie, repère", max: 240 },
  { k: "transports", l: "Venir en transports", ex: "Ligne, arrêt, temps à pied", max: 240 },
  { k: "stationnement", l: "Où se garer", ex: "Parking, places dans la rue", max: 240 },
];

const OFFER_LABELS: Record<Offer["id"], string> = { entree: "OFFRE N° I", rituel: "OFFRE N° II · LE PLUS CHOISI", evasion: "OFFRE N° III" };

/** Offres de la page d'accueil, horaires, capacités, fermetures, coordonnées de notification. */
export default function ReglagesPage() {
  const toast = useToast();
  const [r, setR] = useState<Restaurant | null>(null);
  const [s, setS] = useState<RestaurantSettings | null>(null);
  const [l, setL] = useState<LoyaltySettings>(DEFAULT_LOYALTY);
  const [o, setO] = useState<Offer[]>(resolveOffers());
  const [infos, setInfos] = useState<Infos>(resolveInfos());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi
      .restaurant()
      .then((x) => {
        setR(x);
        setS(x.settings);
        setL({ ...DEFAULT_LOYALTY, ...(x.loyalty ?? {}) });
        setO(resolveOffers(x.offers));
        setInfos(resolveInfos(x.infos));
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <div className="r-error">{error}</div>;
  if (!r || !s) return <p className="muted">Chargement…</p>;

  const hoursFor = (esp: Espace, day: 0 | 1 | 2 | 3 | 4 | 5 | 6): [number, number] | null => {
    if ((s.hours[esp].closedDays ?? []).includes(day)) return null;
    return s.hours[esp].byDay[day] ?? s.hours[esp].default;
  };
  const setHours = (esp: Espace, day: 0 | 1 | 2 | 3 | 4 | 5 | 6, value: [number, number] | null) => {
    const h = { ...s.hours[esp], byDay: { ...s.hours[esp].byDay }, closedDays: [...(s.hours[esp].closedDays ?? [])] };
    if (value === null) {
      if (!h.closedDays.includes(day)) h.closedDays.push(day);
    } else {
      h.closedDays = h.closedDays.filter((d) => d !== day);
      h.byDay[day] = value;
    }
    setS({ ...s, hours: { ...s.hours, [esp]: h } });
  };

  const setOffer = (id: Offer["id"], patch: Partial<Offer>) => setO(o.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const setFeature = (of: Offer, k: number, value: string) => setOffer(of.id, { inclus: of.inclus.map((x, j) => (j === k ? value : x)) });

  const save = async () => {
    // Offres : lignes vides retirées, puis contrôle avant envoi (message clair plutôt qu'un refus du serveur).
    const offers = o.map((x) => ({ ...x, titre: x.titre.trim(), description: x.description.trim(), duree: x.duree.trim(), inclus: x.inclus.map((y) => y.trim()).filter(Boolean) }));
    const bad = offers.find((x) => x.titre.length < 2 || x.inclus.length < OFFER_MIN_FEATURES || !Number.isInteger(x.prix) || x.prix < 0);
    if (bad) {
      toast(`Offre « ${bad.titre || OFFER_LABELS[bad.id]} » : un titre, un prix en euros entiers et au moins ${OFFER_MIN_FEATURES} caractéristiques.`);
      return;
    }
    setBusy(true);
    try {
      const updated = await adminApi.updateRestaurant({ name: r.name, phone: r.phone || undefined, notifyEmail: r.notifyEmail, notifyWhatsapp: r.notifyWhatsapp ?? "", settings: s, loyalty: l, offers, infos });
      setR(updated);
      setS(updated.settings);
      setL({ ...DEFAULT_LOYALTY, ...(updated.loyalty ?? {}) });
      if (updated.offers) setO(resolveOffers(updated.offers));
      if (updated.infos) setInfos(resolveInfos(updated.infos));
      toast(updated.infos ? "Réglages enregistrés." : "Réglages enregistrés, sauf les infos pratiques : le serveur doit d'abord être mis à jour.");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>
        Les <em>réglages</em>.
      </h1>

      <div className="adm-card">
        <h2>ÉTABLISSEMENT & NOTIFICATIONS</h2>
        <div className="adm-form">
          <div className="r-field">
            <label>NOM</label>
            <input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} />
          </div>
          <div className="r-field">
            <label>E-MAIL DE NOTIFICATION</label>
            <input type="email" value={r.notifyEmail} onChange={(e) => setR({ ...r, notifyEmail: e.target.value })} />
          </div>
          <div className="r-field">
            <label>WHATSAPP MARCHAND (E.164, FACULTATIF)</label>
            <input placeholder="+33612345678" value={r.notifyWhatsapp ?? ""} onChange={(e) => setR({ ...r, notifyWhatsapp: e.target.value })} />
          </div>
          <div className="r-field">
            <label>TÉLÉPHONE AFFICHÉ (E.164)</label>
            <input placeholder="+33160000000" value={r.phone ?? ""} onChange={(e) => setR({ ...r, phone: e.target.value })} />
          </div>
        </div>
      </div>

      <div className="adm-card">
        <h2>LES 3 OFFRES DE LA PAGE D'ACCUEIL</h2>
        <p className="muted">
          Titre, phrase d'accroche, prix et caractéristiques ({OFFER_MIN_FEATURES} à {OFFER_MAX_FEATURES} lignes par offre). Le prix sert aussi au total des réservations.
        </p>
        <div className="adm-offers">
          {o.map((of) => (
            <fieldset key={of.id} className="adm-offer">
              <legend>{OFFER_LABELS[of.id]}</legend>
              <div className="r-field">
                <label htmlFor={`o-titre-${of.id}`}>TITRE</label>
                <input id={`o-titre-${of.id}`} value={of.titre} maxLength={60} onChange={(e) => setOffer(of.id, { titre: e.target.value })} />
              </div>
              <div className="r-field">
                <label htmlFor={`o-desc-${of.id}`}>DESCRIPTION (UNE PHRASE COURTE)</label>
                <input id={`o-desc-${of.id}`} value={of.description} maxLength={90} onChange={(e) => setOffer(of.id, { description: e.target.value })} />
              </div>
              <div className="adm-offer-row">
                <div className="r-field">
                  <label htmlFor={`o-prix-${of.id}`}>PRIX PAR PERSONNE (€)</label>
                  <input id={`o-prix-${of.id}`} type="number" inputMode="numeric" min={0} max={999} step={1} value={of.prix} onChange={(e) => setOffer(of.id, { prix: +e.target.value })} />
                </div>
                <div className="r-field">
                  <label htmlFor={`o-duree-${of.id}`}>DURÉE AFFICHÉE</label>
                  <input id={`o-duree-${of.id}`} value={of.duree} maxLength={12} placeholder="2H30" onChange={(e) => setOffer(of.id, { duree: e.target.value })} />
                </div>
              </div>
              <div className="r-field">
                <label>CARACTÉRISTIQUES ({of.inclus.length} / {OFFER_MAX_FEATURES})</label>
                {of.inclus.map((line, k) => (
                  <div className="adm-feature" key={k}>
                    <input aria-label={`${of.titre}, caractéristique ${k + 1}`} value={line} maxLength={80} onChange={(e) => setFeature(of, k, e.target.value)} />
                    <button
                      type="button"
                      aria-label={`Retirer la caractéristique ${k + 1}`}
                      title="Retirer"
                      disabled={of.inclus.length <= OFFER_MIN_FEATURES}
                      onClick={() => setOffer(of.id, { inclus: of.inclus.filter((_, j) => j !== k) })}
                    >
                      ×
                    </button>
                  </div>
                ))}
                {of.inclus.length < OFFER_MAX_FEATURES && (
                  <button type="button" className="adm-add" onClick={() => setOffer(of.id, { inclus: [...of.inclus, ""] })}>
                    + Ajouter une caractéristique
                  </button>
                )}
              </div>
            </fieldset>
          ))}
        </div>
      </div>

      <div className="adm-card">
        <h2>INFOS PRATIQUES</h2>
        <p className="muted">Les trois premières lignes s'affichent sous les offres, les autres sous les horaires. Une ligne vide n'apparaît pas sur le site.</p>
        <div className="adm-sec-h">
          {INFOS_CHAMPS.map((c) => (
            <label className="adm-field" key={c.k}>
              {c.l}
              <input value={infos[c.k]} maxLength={c.max} placeholder={c.ex} onChange={(e) => setInfos({ ...infos, [c.k]: e.target.value })} />
            </label>
          ))}
        </div>
      </div>

      <div className="adm-card">
        <h2>RÈGLES DE RÉSERVATION</h2>
        <div className="adm-form">
          <div className="r-field">
            <label>CAPACITÉ PAR CRÉNEAU · FEMMES</label>
            <input type="number" min={0} value={s.capacityPerSlot.femmes} onChange={(e) => setS({ ...s, capacityPerSlot: { ...s.capacityPerSlot, femmes: +e.target.value } })} />
          </div>
          <div className="r-field">
            <label>CAPACITÉ PAR CRÉNEAU · HOMMES</label>
            <input type="number" min={0} value={s.capacityPerSlot.hommes} onChange={(e) => setS({ ...s, capacityPerSlot: { ...s.capacityPerSlot, hommes: +e.target.value } })} />
          </div>
          <div className="r-field">
            <label>PERSONNES MAX. PAR RÉSERVATION</label>
            <input type="number" min={1} max={20} value={s.maxPersonsPerBooking} onChange={(e) => setS({ ...s, maxPersonsPerBooking: +e.target.value })} />
          </div>
          <div className="r-field">
            <label>HORIZON DE RÉSERVATION (JOURS)</label>
            <input type="number" min={1} max={120} value={s.bookingHorizonDays} onChange={(e) => setS({ ...s, bookingHorizonDays: +e.target.value })} />
          </div>
          <div className="r-field">
            <label>ANNULATION GRATUITE JUSQU'À (HEURES AVANT)</label>
            <input type="number" min={0} max={168} value={s.cancelDeadlineHours} onChange={(e) => setS({ ...s, cancelDeadlineHours: +e.target.value })} />
          </div>
          <div className="r-field">
            <label>FERMETURES EXCEPTIONNELLES (AAAA-MM-JJ, VIRGULES)</label>
            <input
              value={s.closedDates.join(", ")}
              onChange={(e) => setS({ ...s, closedDates: e.target.value.split(",").map((x) => x.trim()).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)) })}
            />
          </div>
        </div>
      </div>

      <div className="adm-card">
        <h2>HORAIRES (PREMIER ET DERNIER CRÉNEAU)</h2>
        <p className="muted">Un créneau par heure à partir du premier ; le dernier créneau est toujours proposé, même à la demi-heure (ex. 20 h 30).</p>
        <div className="adm-hours">
          {(["femmes", "hommes"] as Espace[]).map((esp) => (
            <table key={esp}>
              <thead>
                <tr>
                  <td colSpan={4} style={{ color: "var(--or)", letterSpacing: ".2em", fontSize: 11 }}>
                    {esp.toUpperCase()}
                  </td>
                </tr>
              </thead>
              <tbody>
                <tr className="adm-hours-h">
                  <td />
                  <td />
                  <td>premier créneau</td>
                  <td>dernier créneau</td>
                </tr>
                {DAYS.map(({ i, l }) => {
                  const h = hoursFor(esp, i);
                  return (
                    <tr key={i}>
                      <td>{l}</td>
                      <td>
                        <input type="checkbox" checked={h !== null} onChange={(e) => setHours(esp, i, e.target.checked ? s.hours[esp].default : null)} /> ouvert
                      </td>
                      <td>{h && <TimeSelect label={`${esp}, ${l}, premier créneau`} value={h[0]} onChange={(v) => setHours(esp, i, [v, h[1]])} />}</td>
                      <td>{h && <TimeSelect label={`${esp}, ${l}, dernier créneau`} value={h[1]} onChange={(v) => setHours(esp, i, [h[0], v])} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}
        </div>
      </div>

      <div className="adm-card">
        <h2>CARTE DE FIDÉLITÉ</h2>
        <label className="r-check">
          <input type="checkbox" checked={l.enabled} onChange={(e) => setL({ ...l, enabled: e.target.checked })} />
          <span>Programme ouvert (visible sur le site, inscriptions possibles)</span>
        </label>
        <div className="adm-form">
          <div className="r-field">
            <label>TAMPONS POUR UNE RÉCOMPENSE</label>
            <input type="number" min={2} max={50} value={l.stampsForReward} onChange={(e) => setL({ ...l, stampsForReward: +e.target.value })} />
          </div>
          <div className="r-field">
            <label>RÉCOMPENSE (TEXTE MONTRÉ AU CLIENT)</label>
            <input value={l.rewardLabel} maxLength={120} onChange={(e) => setL({ ...l, rewardLabel: e.target.value })} placeholder="Une entrée aux bains offerte" />
          </div>
          <div className="r-field">
            <label>RAPPEL APRÈS (SEMAINES SANS VISITE)</label>
            <input type="number" min={1} max={52} value={l.reminderWeeks} onChange={(e) => setL({ ...l, reminderWeeks: +e.target.value })} />
          </div>
          <div className="r-field">
            <label>DÉLAI MINIMAL ENTRE DEUX TAMPONS (MIN)</label>
            <input type="number" min={0} max={1440} value={l.minMinutesBetweenStamps} onChange={(e) => setL({ ...l, minMinutesBetweenStamps: +e.target.value })} />
          </div>
        </div>
        <label className="r-check">
          <input type="checkbox" checked={l.reminderEnabled} onChange={(e) => setL({ ...l, reminderEnabled: e.target.checked })} />
          <span>Rappel automatique par e-mail (seulement aux clients qui l'ont accepté, une fois par absence)</span>
        </label>
        <label className="r-check">
          <input type="checkbox" checked={l.referralEnabled} onChange={(e) => setL({ ...l, referralEnabled: e.target.checked })} />
          <span>Parrainage : un tampon pour le parrain et un pour l'ami à sa première visite</span>
        </label>
      </div>

      <div>
        <button className="btn" type="button" disabled={busy} onClick={save}>
          <span>{busy ? "ENREGISTREMENT…" : "ENREGISTRER"}</span>
        </button>
      </div>
    </>
  );
}
