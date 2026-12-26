"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import type { LoyaltyCardView, LoyaltyEventType } from "@casbah/shared";
import { ApiError, getLoyaltyCard, getLoyaltyProgram, isApiConfigured, setLoyaltyReminders, signupLoyalty, type LoyaltyProgram } from "@/lib/api";
import { dateLongue, fill, I18nProvider, useI18n } from "@/lib/i18n";
import { isEmailPlausible, suggestEmail } from "@/lib/email-check";

/** Lien de la carte gardé sur l'appareil : revenir sur /fidelite rouvre la carte. Confort seulement. */
const STORAGE_KEY = "casbah-fidelite";
type Saved = { c: string; t: string };
const loadSaved = (): Saved | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
};
const save = (s: Saved | null) => {
  try {
    if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* navigation privée : sans importance */
  }
};

const EVENT_LABEL: Record<LoyaltyEventType, string> = {
  signup: "Carte créée",
  stamp: "Visite · un tampon",
  referral_bonus: "Parrainage · un tampon offert",
  reward_unlocked: "Récompense débloquée",
  reward_used: "Récompense utilisée",
  correction: "Correction",
  reminder: "Petit rappel envoyé",
};

/** « Un rituel offert » → « un rituel offert » au milieu d'une phrase. */
const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function Fidelite() {
  const params = useSearchParams();
  const { t } = useI18n();
  const [card, setCard] = useState<{ c: string; t: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = params.get("c");
    const token = params.get("t");
    if (c && token) {
      save({ c, t: token });
      setCard({ c, t: token });
    } else if (!params.get("parrain")) {
      setCard(loadSaved());
    }
    setReady(true);
  }, [params]);

  if (!ready) return null;
  return (
    <main className="simple">
      <div className="card fid">
        <span className="brand-line">LA CASBAH · {t("CARTE DE FIDÉLITÉ")}</span>
        {card ? (
          <CardView id={card.c} token={card.t} stopReminders={params.get("rappels") === "non"} onLost={() => { save(null); setCard(null); }} />
        ) : (
          <Signup refCode={params.get("parrain") ?? undefined} onCreated={(c, token) => {
            save({ c, t: token });
            window.history.replaceState(null, "", `?c=${encodeURIComponent(c)}&t=${encodeURIComponent(token)}`);
            setCard({ c, t: token });
          }} />
        )}
      </div>
    </main>
  );
}

function Signup({ refCode, onCreated }: { refCode?: string; onCreated: (c: string, t: string) => void }) {
  const { t, q, b, lang } = useI18n();
  const [program, setProgram] = useState<LoyaltyProgram | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [reminders, setReminders] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (!isApiConfigured()) return setLoadError(true);
    getLoyaltyProgram().then(setProgram).catch(() => setLoadError(true));
  }, []);

  if (loadError || (program && !program.enabled)) {
    return (
      <>
        <h1>
          {t("La carte de fidélité arrive ")}
          <em>{t("bientôt")}</em>.
        </h1>
        <p className="r-hint">{t("Revenez nous voir : elle sera ouverte avec le hammam.")}</p>
        <a className="btn ghost" href="./">
          <span>{t("DÉCOUVRIR LA CASBAH")}</span>
        </a>
      </>
    );
  }
  if (!program) return <p className="r-hint">{t("Chargement…")}</p>;

  if (sentTo) {
    return (
      <>
        <h1>
          {t("Vous avez déjà une ")}
          <em>{t("carte")}</em>.
        </h1>
        <p>
          {t("Nous venons de vous la renvoyer à ")}
          <b dir="ltr">{sentTo}</b>. {t("Ouvrez l'e-mail sur votre téléphone pour la retrouver.")}
        </p>
      </>
    );
  }

  const suggestion = email.includes("@") ? suggestEmail(email) : null;
  const canSend = name.trim().length >= 2 && isEmailPlausible(email.trim()) && !busy;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setBusy(true);
    setError(null);
    try {
      const res = await signupLoyalty({ name: name.trim(), email: email.trim(), reminderOptIn: reminders, ref: refCode, locale: lang, ...(website ? { website } : {}) });
      if (res.status === "created") onCreated(res.id, res.token);
      else setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? t("Trop de tentatives, réessayez dans quelques minutes.") : t("Inscription impossible pour le moment."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="fid-form">
      <h1>
        {t("Votre carte de ")}
        <em>{t("fidélité")}</em>.
      </h1>
      <p>
        {fill(t("Un tampon à chaque visite. Au bout de {n} :"), { n: program.stampsForReward })} <b>{minuscule(t(program.rewardLabel))}</b>.
      </p>
      {refCode && program.referralEnabled && <p className="r-hint">{t("Vous venez de la part d'un ami : vous gagnez tous les deux un tampon à votre première visite.")}</p>}
      <div className="r-field">
        <label htmlFor="f-nom">{t("VOTRE PRÉNOM ET NOM")}</label>
        <input id="f-nom" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder={t("Prénom Nom")} required />
      </div>
      <div className="r-field">
        <label htmlFor="f-email">{t("E-MAIL (VOTRE CARTE Y SERA ENVOYÉE)")}</label>
        <input id="f-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="prenom@email.fr" required />
      </div>
      {suggestion && (
        <button type="button" className="r-suggest" onClick={() => setEmail(suggestion)}>
          {b.emailSuggest} <b>{suggestion}</b>{q}
        </button>
      )}
      <label className="r-check">
        <input type="checkbox" checked={reminders} onChange={(e) => setReminders(e.target.checked)} />
        <span>{fill(t("M'envoyer un petit rappel par e-mail si je ne suis pas venu depuis {n} semaines (désactivable à tout moment)."), { n: program.reminderWeeks })}</span>
      </label>
      {/* Pot de miel : invisible pour les humains. */}
      <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
      {error && <div className="r-error">{error}</div>}
      <button className={"btn" + (busy ? " busy" : "")} type="submit" disabled={!canSend}>
        <span>{busy ? t("CRÉATION…") : t("CRÉER MA CARTE")}</span>
      </button>
      <p className="r-hint">{t("Nous n'utilisons votre e-mail que pour votre carte. Aucune publicité.")}</p>
    </form>
  );
}

function CardView({ id, token, stopReminders, onLost }: { id: string; token: string; stopReminders: boolean; onLost: () => void }) {
  const { t, lang } = useI18n();
  const [view, setView] = useState<LoyaltyCardView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState<string>("");
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const lost = useRef(onLost);
  // Lue dans l'effet de chargement sans le relancer au changement de langue.
  const tr = useRef(t);
  tr.current = t;
  lost.current = onLost;

  useEffect(() => {
    getLoyaltyCard(id, token)
      .then(async (v) => {
        if (stopReminders && v.reminderOptIn) {
          await setLoyaltyReminders(id, token, false);
          v = { ...v, reminderOptIn: false };
          setNotice(tr.current("C'est noté : vous ne recevrez plus de rappels. Votre carte reste active."));
        }
        setView(v);
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 404) {
          lost.current();
          return;
        }
        setError(tr.current("Impossible de charger votre carte pour le moment."));
      });
    // Le QR ne contient que l'adresse de la fiche côté accueil (accès réservé au personnel connecté), jamais le jeton du client.
    QRCode.toString(`${window.location.origin}/admin/fidelite/carte?c=${encodeURIComponent(id)}`, { type: "svg", margin: 1, color: { dark: "#130D07", light: "#F1E8D4" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [id, token, stopReminders]);

  if (error) return <div className="r-error">{error}</div>;
  if (!view) return <p className="r-hint">{t("Chargement de votre carte…")}</p>;

  const referral = view.referralCode ? `${window.location.origin}/fidelite?parrain=${view.referralCode}` : null;
  const share = async () => {
    if (!referral) return;
    const text = t("Je t'invite à La Casbah (hammam, spa et restaurant). Avec ce lien, on gagne chacun un tampon sur notre carte de fidélité :");
    try {
      if (navigator.share) await navigator.share({ title: "La Casbah", text, url: referral });
      else {
        await navigator.clipboard.writeText(`${text} ${referral}`);
        setCopied(true);
      }
    } catch {
      /* partage annulé */
    }
  };
  const toggleReminders = async () => {
    try {
      const r = await setLoyaltyReminders(id, token, !view.reminderOptIn);
      setView({ ...view, reminderOptIn: r.reminderOptIn });
      setNotice(r.reminderOptIn ? t("Rappels activés.") : t("Rappels désactivés."));
    } catch {
      setNotice(t("Changement impossible pour le moment."));
    }
  };

  const remaining = view.stampsForReward - view.stamps;
  const progress = fill(view.stamps > 1 || (view.stamps === 0 && lang !== "fr") ? t("{n} tampons sur {m}") : t("{n} tampon sur {m}"), { n: view.stamps, m: view.stampsForReward });
  return (
    <>
      <h1>
        {t("La carte de ")}
        <em>{view.firstName}</em>.
      </h1>
      {notice && <p className="r-hint">{notice}</p>}
      {view.rewardsAvailable > 0 && (
        <div className="fid-reward">
          <b>{t(view.rewardLabel)}</b>
          <span>{view.rewardsAvailable > 1 ? fill(t("{n} récompenses vous attendent : montrez cette carte à l'accueil."), { n: view.rewardsAvailable }) : t("vous attend : montrez cette carte à l'accueil.")}</span>
        </div>
      )}
      <div className="fid-stamps" role="img" aria-label={progress}>
        {Array.from({ length: view.stampsForReward }, (_, i) => (
          <span key={i} className={i < view.stamps ? "on" : ""}>{i < view.stamps ? "◆" : i + 1}</span>
        ))}
      </div>
      <p>
        {progress} · {fill(t("encore {n} avant :"), { n: remaining })} {minuscule(t(view.rewardLabel))}.
      </p>
      {qr && (
        <div className="fid-qr">
          <div dangerouslySetInnerHTML={{ __html: qr }} />
          <small>{t("À montrer à l'accueil à chaque visite.")}</small>
        </div>
      )}
      <p className="r-hint">{t("Astuce : ajoutez cette page à l'écran d'accueil de votre téléphone (menu Partager → « Sur l'écran d'accueil »).")}</p>
      {referral && (
        <div className="fid-ref">
          <b>{t("Parrainez un ami")}</b>
          <span>{t("À sa première visite, vous gagnez chacun un tampon.")}</span>
          <button className="btn ghost sm" type="button" onClick={share}>
            <span>{copied ? t("LIEN COPIÉ") : t("PARTAGER MON LIEN")}</span>
          </button>
        </div>
      )}
      <label className="r-check">
        <input type="checkbox" checked={view.reminderOptIn} onChange={toggleReminders} />
        <span>{fill(t("Petit rappel par e-mail après {n} semaines sans visite."), { n: view.reminderWeeks })}</span>
      </label>
      {view.history.length > 0 && (
        <ul className="fid-hist">
          {[...view.history].reverse().map((h, i) => (
            <li key={i}>
              <span>{t(EVENT_LABEL[h.type])}</span>
              <small>{dateLongue(new Date(h.at), lang)}</small>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <I18nProvider>
        <Fidelite />
      </I18nProvider>
    </Suspense>
  );
}
