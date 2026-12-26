"use client";

import { useEffect, useState } from "react";
import { parsePrix, resolveMenu, type Menu, type MenuItem, type MenuSection } from "@casbah/shared";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/admin/AdminShell";

/* Brouillon : les prix restent du texte pendant la saisie (« 15,90 »). */
type DraftItem = Omit<MenuItem, "prix"> & { prix: string };
type DraftSection = Omit<MenuSection, "items"> & { items: DraftItem[] };
type Draft = { formule: Omit<Menu["formule"], "prix"> & { prix: string }; sections: DraftSection[] };

const texte = (n: number) => n.toFixed(2).replace(".", ",");
const toDraft = (m: Menu): Draft => ({
  formule: { ...m.formule, prix: texte(m.formule.prix) },
  sections: m.sections.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, prix: texte(i.prix) })) })),
});

/** Ligne laissée entièrement vide : ignorée à l'enregistrement. */
const vide = (i: DraftItem) => !i.nom.trim() && !i.prix.trim() && !i.note.trim();

/** Brouillon → carte, ou message expliquant ce qui manque. */
function toMenu(d: Draft): Menu | string {
  const prixFormule = parsePrix(d.formule.prix);
  if (!d.formule.titre.trim() || prixFormule === null) return "Formule déjeuner : il faut un titre et un prix (ex. 18,90).";
  const sections: MenuSection[] = [];
  for (const s of d.sections) {
    if (!s.titre.trim()) return "Une rubrique n'a pas de titre.";
    const items: MenuItem[] = [];
    for (const i of s.items) {
      if (vide(i)) continue;
      const prix = parsePrix(i.prix);
      if (!i.nom.trim()) return `${s.titre} : un plat n'a pas de nom.`;
      if (prix === null) return `« ${i.nom.trim()} » : prix à corriger (ex. 15,90).`;
      items.push({ nom: i.nom.trim(), prix, note: i.note.trim(), accueil: i.accueil });
    }
    sections.push({ id: s.id, titre: s.titre.trim(), sousTitre: s.sousTitre.trim(), items });
  }
  const f = d.formule;
  return {
    formule: { titre: f.titre.trim(), detail: f.detail.trim(), prix: prixFormule, supplement: f.supplement.trim(), supplementAccueil: f.supplementAccueil.trim() },
    sections,
  };
}

/** La carte du restaurant : plats, descriptions, prix, et sélection de la page d'accueil. */
export default function CartePage() {
  const toast = useToast();
  const [d, setD] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi
      .restaurant()
      .then((r) => setD(toDraft(resolveMenu(r.menu))))
      .catch((e: Error) => setError(e.message));
  }, []);

  // Prévient avant de fermer l'onglet avec des changements non enregistrés.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (error) return <div className="r-error">{error}</div>;
  if (!d) return <p className="muted">Chargement…</p>;

  const change = (next: Draft) => {
    setD(next);
    setDirty(true);
  };
  const setFormule = (patch: Partial<Draft["formule"]>) => change({ ...d, formule: { ...d.formule, ...patch } });
  const setSection = (k: number, patch: Partial<DraftSection>) => change({ ...d, sections: d.sections.map((s, j) => (j === k ? { ...s, ...patch } : s)) });
  const setItem = (k: number, n: number, patch: Partial<DraftItem>) =>
    setSection(k, { items: d.sections[k]!.items.map((i, j) => (j === n ? { ...i, ...patch } : i)) });
  const move = (k: number, n: number, by: -1 | 1) => {
    const items = [...d.sections[k]!.items];
    const [it] = items.splice(n, 1);
    items.splice(n + by, 0, it!);
    setSection(k, { items });
  };

  const save = async () => {
    const menu = toMenu(d);
    if (typeof menu === "string") {
      toast(menu);
      return;
    }
    setBusy(true);
    try {
      const updated = await adminApi.updateRestaurant({ menu });
      if (!updated.menu) {
        toast("Carte non enregistrée : le serveur doit d'abord être mis à jour.");
        return;
      }
      setD(toDraft(updated.menu));
      setDirty(false);
      toast("Carte enregistrée. Visible sur le site d'ici une minute.");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  };

  const f = d.formule;
  return (
    <>
      <div>
        <h1>
          La <em>carte</em>.
        </h1>
        <p className="muted">Noms, descriptions et prix du restaurant. Cochez « Accueil » pour présenter un plat sur la page d'accueil. Une rubrique sans plat n'est pas affichée.</p>
      </div>

      <div className="adm-card">
        <h2>FORMULE DÉJEUNER</h2>
        <div className="adm-sec-h">
          <label className="adm-field">
            Titre
            <input value={f.titre} maxLength={60} onChange={(e) => setFormule({ titre: e.target.value })} />
          </label>
          <label className="adm-field">
            Description
            <input value={f.detail} maxLength={120} onChange={(e) => setFormule({ detail: e.target.value })} />
          </label>
          <label className="adm-field">
            Prix (€)
            <input value={f.prix} inputMode="decimal" aria-invalid={parsePrix(f.prix) === null} onChange={(e) => setFormule({ prix: e.target.value })} />
          </label>
          <label className="adm-field">
            Supplément, sur la page d'accueil
            <input value={f.supplementAccueil} maxLength={120} onChange={(e) => setFormule({ supplementAccueil: e.target.value })} />
          </label>
          <label className="adm-field">
            Supplément, dans la carte complète
            <input value={f.supplement} maxLength={120} onChange={(e) => setFormule({ supplement: e.target.value })} />
          </label>
        </div>
      </div>

      {d.sections.map((s, k) => (
        <div className="adm-card" key={s.id}>
          <h2>{s.titre || "RUBRIQUE"}</h2>
          <div className="adm-sec-h">
            <label className="adm-field">
              Titre de la rubrique
              <input value={s.titre} maxLength={60} onChange={(e) => setSection(k, { titre: e.target.value })} />
            </label>
            <label className="adm-field">
              Description de la rubrique (facultatif)
              <input value={s.sousTitre} maxLength={140} onChange={(e) => setSection(k, { sousTitre: e.target.value })} />
            </label>
          </div>
          <div>
            {s.items.map((i, n) => (
              <div className="adm-plat" key={n}>
                <label className="adm-field w">
                  Nom
                  <input value={i.nom} maxLength={80} onChange={(e) => setItem(k, n, { nom: e.target.value })} />
                </label>
                <label className="adm-field w">
                  Description (facultatif)
                  <input value={i.note} maxLength={140} onChange={(e) => setItem(k, n, { note: e.target.value })} />
                </label>
                <label className="adm-field p">
                  Prix (€)
                  <input value={i.prix} inputMode="decimal" placeholder="15,90" aria-invalid={!vide(i) && parsePrix(i.prix) === null} onChange={(e) => setItem(k, n, { prix: e.target.value })} />
                </label>
                <label className="home">
                  <input type="checkbox" checked={i.accueil} onChange={(e) => setItem(k, n, { accueil: e.target.checked })} />
                  Accueil
                </label>
                <div className="tools">
                  <button type="button" title="Monter" aria-label={`Monter ${i.nom}`} disabled={n === 0} onClick={() => move(k, n, -1)}>
                    ↑
                  </button>
                  <button type="button" title="Descendre" aria-label={`Descendre ${i.nom}`} disabled={n === s.items.length - 1} onClick={() => move(k, n, 1)}>
                    ↓
                  </button>
                  <button type="button" title="Retirer" aria-label={`Retirer ${i.nom}`} onClick={() => setSection(k, { items: s.items.filter((_, j) => j !== n) })}>
                    ×
                  </button>
                </div>
              </div>
            ))}
            <button type="button" className="adm-add" disabled={s.items.length >= 40} onClick={() => setSection(k, { items: [...s.items, { nom: "", prix: "", note: "", accueil: false }] })}>
              + Ajouter un plat
            </button>
          </div>
        </div>
      ))}

      <div className="adm-save">
        <button className="btn" type="button" disabled={busy || !dirty} onClick={save}>
          <span>{busy ? "ENREGISTREMENT…" : "ENREGISTRER LA CARTE"}</span>
        </button>
        {dirty && <span className="muted">Changements non enregistrés.</span>}
      </div>
    </>
  );
}
