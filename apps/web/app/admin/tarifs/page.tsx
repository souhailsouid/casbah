"use client";

import { useEffect, useState } from "react";
import { parsePrix, resolveTarifs, tarifsVisibles, type TarifFormule, type TarifLigne, type TarifRubrique, type Tarifs } from "@casbah/shared";
import { adminApi } from "@/lib/admin-api";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/admin/AdminShell";

/* Brouillon : les prix restent du texte pendant la saisie (« 19,90 ») ; prix null = intertitre. */
type DraftFormule = Omit<TarifFormule, "prix"> & { prix: string };
type DraftLigne = Omit<TarifLigne, "prix"> & { prix: string | null };
type DraftRubrique = Omit<TarifRubrique, "lignes"> & { lignes: DraftLigne[] };
type Draft = { formules: DraftFormule[]; rubriques: DraftRubrique[] };

const MAX_FORMULES = 12;
const MAX_RUBRIQUES = 12;
const MAX_LIGNES = 60;

const texte = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));
const toDraft = (t: Tarifs): Draft => ({
  formules: t.formules.map((f) => ({ ...f, prix: texte(f.prix) })),
  rubriques: t.rubriques.map((r) => ({ ...r, lignes: r.lignes.map((l) => ({ ...l, prix: l.prix === null ? null : texte(l.prix) })) })),
});

/** Lignes laissées entièrement vides : ignorées à l'enregistrement. */
const formuleVide = (f: DraftFormule) => !f.nom.trim() && !f.prix.trim() && !f.detail.trim() && !f.note.trim();
const ligneVide = (l: DraftLigne) => !l.nom.trim() && !l.prix?.trim();

/** Brouillon → tarifs, ou message expliquant ce qui manque. */
function toTarifs(d: Draft): Tarifs | string {
  const formules: TarifFormule[] = [];
  for (const f of d.formules) {
    if (formuleVide(f)) continue;
    const prix = parsePrix(f.prix);
    if (!f.nom.trim()) return "Une formule n'a pas de nom.";
    if (prix === null) return `« ${f.nom.trim()} » : prix à corriger (ex. 55 ou 19,90).`;
    formules.push({ nom: f.nom.trim(), prix, detail: f.detail.trim(), note: f.note.trim() });
  }
  const rubriques: TarifRubrique[] = [];
  for (const r of d.rubriques) {
    const pleines = r.lignes.filter((l) => !ligneVide(l));
    if (!r.titre.trim() && !pleines.length) continue;
    if (!r.titre.trim()) return "Une rubrique n'a pas de titre.";
    const lignes: TarifLigne[] = [];
    for (const l of pleines) {
      if (!l.nom.trim()) return `${r.titre} : une ligne n'a pas de nom.`;
      const prix = l.prix === null ? null : parsePrix(l.prix);
      if (l.prix !== null && prix === null) return `« ${l.nom.trim()} » : prix à corriger (ex. 30 ou 19,90).`;
      lignes.push({ nom: l.nom.trim(), prix, des: prix !== null && l.des });
    }
    rubriques.push({ id: r.id, titre: r.titre.trim(), lignes });
  }
  return { formules, rubriques };
}

function deplacer<T>(list: T[], n: number, by: -1 | 1): T[] {
  const next = [...list];
  const [x] = next.splice(n, 1);
  next.splice(n + by, 0, x!);
  return next;
}
const sans = <T,>(list: T[], n: number) => list.filter((_, j) => j !== n);
const avec = <T,>(list: T[], n: number, patch: Partial<T>) => list.map((x, j) => (j === n ? { ...x, ...patch } : x));

/** Monter, descendre, supprimer. */
function Outils({ nom, n, total, onMove, onRemove }: { nom: string; n: number; total: number; onMove: (by: -1 | 1) => void; onRemove: () => void }) {
  return (
    <div className="tools">
      <button type="button" title="Monter" aria-label={`Monter ${nom}`} disabled={n === 0} onClick={() => onMove(-1)}>
        ↑
      </button>
      <button type="button" title="Descendre" aria-label={`Descendre ${nom}`} disabled={n === total - 1} onClick={() => onMove(1)}>
        ↓
      </button>
      <button type="button" title="Supprimer" aria-label={`Supprimer ${nom}`} onClick={onRemove}>
        ×
      </button>
    </div>
  );
}

/** Tarifs et formules du spa, des soins et du salon. */
export default function TarifsPage() {
  const toast = useToast();
  const [d, setD] = useState<Draft | null>(null);
  const [saved, setSaved] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi
      .restaurant()
      .then((r) => {
        const draft = toDraft(resolveTarifs(r.tarifs));
        setD(draft);
        setSaved(draft);
      })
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

  const change = (patch: Partial<Draft>) => {
    setD({ ...d, ...patch });
    setDirty(true);
  };
  const setFormules = (formules: DraftFormule[]) => change({ formules });
  const setRubriques = (rubriques: DraftRubrique[]) => change({ rubriques });
  const setLignes = (k: number, lignes: DraftLigne[]) => setRubriques(avec(d.rubriques, k, { lignes }));

  const save = async () => {
    const tarifs = toTarifs(d);
    if (typeof tarifs === "string") {
      toast(tarifs);
      return;
    }
    setBusy(true);
    try {
      const updated = await adminApi.updateRestaurant({ tarifs });
      if (!updated.tarifs) {
        toast("Tarifs non enregistrés : le serveur doit d'abord être mis à jour.");
        return;
      }
      const draft = toDraft(updated.tarifs);
      setD(draft);
      setSaved(draft);
      setDirty(false);
      toast(tarifsVisibles(updated.tarifs) ? "Tarifs enregistrés. Visibles sur le site d'ici une minute." : "Tarifs enregistrés. La section est masquée sur le site.");
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div>
        <h1>
          Les <em>tarifs</em>.
        </h1>
        <p className="muted">Formules, soins et salon affichés dans la section « Tarifs et formules » du site. Rien ne change en ligne tant que vous n'avez pas enregistré.</p>
      </div>

      <div className="adm-card">
        <h2>FORMULES</h2>
        <div>
          {d.formules.map((f, n) => (
            <div className="adm-ligne adm-formule" key={n}>
              <label className="adm-field">
                Nom
                <input value={f.nom} maxLength={60} onChange={(e) => setFormules(avec(d.formules, n, { nom: e.target.value }))} />
              </label>
              <label className="adm-field p">
                Prix (€)
                <input value={f.prix} inputMode="decimal" placeholder="55" aria-invalid={!formuleVide(f) && parsePrix(f.prix) === null} onChange={(e) => setFormules(avec(d.formules, n, { prix: e.target.value }))} />
              </label>
              <Outils nom={f.nom || "la formule"} n={n} total={d.formules.length} onMove={(by) => setFormules(deplacer(d.formules, n, by))} onRemove={() => setFormules(sans(d.formules, n))} />
              <label className="adm-field w">
                Ce qui est compris
                <input value={f.detail} maxLength={160} onChange={(e) => setFormules(avec(d.formules, n, { detail: e.target.value }))} />
              </label>
              <label className="adm-field w">
                Précision en petit (facultatif)
                <input value={f.note} maxLength={120} onChange={(e) => setFormules(avec(d.formules, n, { note: e.target.value }))} />
              </label>
            </div>
          ))}
          <button type="button" className="adm-add" disabled={d.formules.length >= MAX_FORMULES} onClick={() => setFormules([...d.formules, { nom: "", prix: "", detail: "", note: "" }])}>
            + Ajouter une formule
          </button>
        </div>
      </div>

      {d.rubriques.map((r, k) => (
        <div className="adm-card" key={r.id}>
          <div className="adm-head">
            <h2>{r.titre ? r.titre.toUpperCase() : "NOUVELLE RUBRIQUE"}</h2>
            <button type="button" className="adm-link" onClick={() => setRubriques(sans(d.rubriques, k))}>
              Supprimer la rubrique
            </button>
          </div>
          <label className="adm-field">
            Titre de la rubrique
            <input value={r.titre} maxLength={60} onChange={(e) => setRubriques(avec(d.rubriques, k, { titre: e.target.value }))} />
          </label>
          <div>
            {r.lignes.map((l, n) => (
              <div className={"adm-ligne" + (l.prix === null ? " titre" : "")} key={n}>
                <label className="adm-field">
                  {l.prix === null ? "Intertitre" : "Nom"}
                  <input value={l.nom} maxLength={80} onChange={(e) => setLignes(k, avec(r.lignes, n, { nom: e.target.value }))} />
                </label>
                {l.prix !== null && (
                  <>
                    <label className="adm-field">
                      Prix (€)
                      <input value={l.prix} inputMode="decimal" placeholder="30" aria-invalid={!ligneVide(l) && parsePrix(l.prix) === null} onChange={(e) => setLignes(k, avec(r.lignes, n, { prix: e.target.value }))} />
                    </label>
                    <label className="home" title="Affiche « dès » devant le prix">
                      <input type="checkbox" checked={l.des} onChange={(e) => setLignes(k, avec(r.lignes, n, { des: e.target.checked }))} />
                      « dès »
                    </label>
                  </>
                )}
                <Outils nom={l.nom || "la ligne"} n={n} total={r.lignes.length} onMove={(by) => setLignes(k, deplacer(r.lignes, n, by))} onRemove={() => setLignes(k, sans(r.lignes, n))} />
              </div>
            ))}
            <div className="adm-adds">
              <button type="button" className="adm-add" disabled={r.lignes.length >= MAX_LIGNES} onClick={() => setLignes(k, [...r.lignes, { nom: "", prix: "", des: false }])}>
                + Ajouter un tarif
              </button>
              <button type="button" className="adm-add" disabled={r.lignes.length >= MAX_LIGNES} onClick={() => setLignes(k, [...r.lignes, { nom: "", prix: null, des: false }])}>
                + Ajouter un intertitre
              </button>
            </div>
          </div>
        </div>
      ))}

      <button
        type="button"
        className="adm-add"
        disabled={d.rubriques.length >= MAX_RUBRIQUES}
        onClick={() => setRubriques([...d.rubriques, { id: `r-${Date.now()}`, titre: "", lignes: [{ nom: "", prix: "", des: false }] }])}
      >
        + Ajouter une rubrique
      </button>

      <div className="adm-save">
        <button className="btn" type="button" disabled={busy || !dirty} onClick={save}>
          <span>{busy ? "ENREGISTREMENT…" : "ENREGISTRER LES TARIFS"}</span>
        </button>
        {dirty && (
          <>
            <span className="muted">Changements non enregistrés.</span>
            <button
              type="button"
              className="adm-link"
              disabled={busy}
              onClick={() => {
                setD(saved);
                setDirty(false);
              }}
            >
              Annuler les changements
            </button>
          </>
        )}
      </div>
    </>
  );
}
