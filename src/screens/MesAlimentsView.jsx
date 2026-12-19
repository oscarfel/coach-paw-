import { useEffect, useState } from "react";
import { Apple, Check, ChevronDown, Plus, ScanLine, Search, X } from "lucide-react";
import { GlisserSupprimer } from "../components/GlisserSupprimer";
import { ScannerCodeBarres } from "../components/ScannerCodeBarres";
import { Card, Field, SectionHead, SqueletteListe } from "../components/ui";
import { CATEGORIES_ALIMENT, ajouterAlimentAuCoach, categorieAliment, categorieSuggeree, supprimerAlimentPerso } from "../lib/aliments";
import { produitParCodeBarres } from "../lib/produits";
import { ROW_STYLE, inputStyle } from "../lib/styles";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

// Base d'aliments personnelle du coach : valeurs pour 100 g. Ces aliments apparaissent
// dans la recherche d'aliments du coach ET de tous ses clients (MealCard, source
// « Aliments du coach »), en plus de CIQUAL et Open Food Facts.
export function MesAlimentsView({ coachId, fireToast }) {
  const vide = { nom: "", kcal: "", prot: "", gluc: "", lip: "", fibres: "", sucres: "", portion_g: "", categorie: "", sodium: "", potassium: "", calcium: "", fer: "", magnesium: "", vitamine_d: "" };
  const [dossier, setDossier] = useState("tous");
  const [plusValeurs, setPlusValeurs] = useState(false);
  const [aliments, setAliments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erreurTable, setErreurTable] = useState(false);
  const [form, setForm] = useState(vide);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [filtre, setFiltre] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [scanOuvert, setScanOuvert] = useState(false);
  const [rechercheProduit, setRechercheProduit] = useState(false);

  // Aliments perso du coach (scannés ou ajoutés à la main dans Nutrition) : visibles par lui seul.
  const [perso, setPerso] = useState([]);
  const [transfert, setTransfert] = useState(false);
  const [voirPerso, setVoirPerso] = useState(false);
  const [choisis, setChoisis] = useState([]); // ids des aliments perso cochés
  const basculerChoix = (id) => setChoisis((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const chargerPerso = () => supabase.from("aliments_scannes").select("*").eq("profil_id", coachId).order("nom", { ascending: true }).then((r) => setPerso(r.error ? [] : r.data || []));
  useEffect(() => { if (coachId) chargerPerso(); }, [coachId]);
  const transfererPerso = async () => {
    const aDeplacer = perso.filter((a) => choisis.includes(a.id));
    if (!aDeplacer.length) return;
    setTransfert(true);
    let deplaces = 0, refus = null;
    try {
      for (const a of aDeplacer) {
        const res = await ajouterAlimentAuCoach(coachId, { ...a, vitamineD: a.vitamine_d }, categorieSuggeree(a));
        // Déjà présent chez le coach : on garde la fiche coach et on retire juste la copie perso
        if (!res.ok && !/déjà/.test(res.message)) continue;
        const sup = await supprimerAlimentPerso(a.id);
        if (sup.ok) deplaces++; else refus = sup.message;
      }
    } finally {
      setTransfert(false);
    }
    if (refus) fireToast(refus);
    else fireToast(`${deplaces} aliment${deplaces > 1 ? "s" : ""} déplacé${deplaces > 1 ? "s" : ""} dans tes aliments`, "green");
    setChoisis([]);
    chargerPerso();
    load();
  };

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("aliments_coach").select("*").eq("coach_id", coachId).order("nom", { ascending: true });
    if (error) {
      console.error("Chargement aliments coach :", error);
      setErreurTable(true);
      setAliments([]);
    } else {
      setErreurTable(false);
      setAliments(data || []);
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, [coachId]);

  const num = (v) => {
    const n = parseFloat(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // micro-nutriments : stockés en grammes (comme le reste de l'appli), saisis en mg / µg
  const mg = (v) => { const n = num(v); return n == null ? 0 : n / 1000; };
  const versMg = (g) => (g ? Math.round(Number(g) * 1000 * 10) / 10 : "");
  const ouvrirNouveau = () => { setForm({ ...vide, categorie: dossier !== "tous" ? dossier : "" }); setEditId(null); setPlusValeurs(false); setShowForm(true); };
  const versForm = (a) => ({
    nom: a.nom || "", kcal: a.kcal ?? "", prot: a.prot ?? "", gluc: a.gluc ?? "", lip: a.lip ?? "",
    fibres: a.fibres || "", sucres: a.sucres || "", portion_g: a.portion_g ?? "", categorie: categorieAliment(a),
    sodium: versMg(a.sodium), potassium: versMg(a.potassium), calcium: versMg(a.calcium), fer: versMg(a.fer), magnesium: versMg(a.magnesium),
    vitamine_d: a.vitamine_d ? Math.round(Number(a.vitamine_d) * 1e6 * 10) / 10 : "",
  });
  const aDesMicros = (a) => !!(a.fibres || a.sodium || a.potassium || a.calcium || a.fer || a.magnesium || a.vitamine_d);
  const ouvrirEdition = (a) => {
    setForm(versForm(a));
    setEditId(a.id);
    setPlusValeurs(aDesMicros(a));
    setShowForm(true);
  };

  // Scan dans « Nouvel aliment » : remplit le formulaire, à vérifier avant d'ajouter
  const surScan = async (codeBarre) => {
    setScanOuvert(false);
    setRechercheProduit(true);
    let p = null;
    try { p = await produitParCodeBarres(codeBarre, coachId, { garder: false }); } catch (err) { console.error("Scan aliment :", err); }
    setRechercheProduit(false);
    if (!p) { fireToast("Produit inconnu : recopie les valeurs de l'étiquette"); return; }
    const r = (v) => Math.round((Number(v) || 0) * 10) / 10;
    const a = { ...p, kcal: Math.round(p.kcal), prot: r(p.prot), gluc: r(p.gluc), lip: r(p.lip), fibres: r(p.fibres), sucres: r(p.sucres), vitamine_d: p.vitamineD, portion_g: p.poidsPortionSuggere };
    setForm({ ...versForm(a), categorie: "" }); // dossier proposé d'après les macros
    setPlusValeurs(aDesMicros(a));
    fireToast("Produit trouvé : vérifie puis ajoute", "green");
  };

  const enregistrer = async () => {
    if (!form.nom.trim()) { fireToast("Donne un nom à l'aliment"); return; }
    const prot = num(form.prot) || 0, gluc = num(form.gluc) || 0, lip = num(form.lip) || 0;
    let kcal = num(form.kcal);
    if (kcal == null) kcal = Math.round(prot * 4 + gluc * 4 + lip * 9);
    if (!kcal && !prot && !gluc && !lip) { fireToast("Renseigne au moins les calories ou les macros"); return; }
    const ligne = {
      coach_id: coachId,
      nom: form.nom.trim(),
      kcal, prot, gluc, lip,
      fibres: num(form.fibres) || 0,
      sucres: num(form.sucres) || 0,
      portion_g: num(form.portion_g),
    };
    const complet = {
      ...ligne,
      categorie: form.categorie || categorieSuggeree({ kcal, prot, gluc, lip }),
      sodium: mg(form.sodium), potassium: mg(form.potassium), calcium: mg(form.calcium), fer: mg(form.fer), magnesium: mg(form.magnesium),
      vitamine_d: num(form.vitamine_d) ? num(form.vitamine_d) / 1e6 : 0,
    };
    setSaving(true);
    try {
      const ecrire = (l) => (editId ? supabase.from("aliments_coach").update(l).eq("id", editId) : supabase.from("aliments_coach").insert(l));
      let { error } = await ecrire(complet);
      if (error && /column|schema cache/i.test(error.message || "")) {
        ({ error } = await ecrire(ligne)); // colonnes pas encore créées : on enregistre l'essentiel
        if (!error) fireToast("Enregistré sans dossier ni minéraux : lance le script SQL « aliments dossiers »");
      }
      if (error) throw error;
      fireToast(editId ? "Aliment modifié" : "Aliment ajouté", "green");
      setShowForm(false);
      setForm(vide);
      setEditId(null);
      load();
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement aliment");
    } finally {
      setSaving(false);
    }
  };

  const supprimer = async (a) => {
    if (!(await demanderConfirmation(`Veux-tu vraiment supprimer « ${a.nom} » ?`))) return;
    const { error } = await supabase.from("aliments_coach").delete().eq("id", a.id);
    if (error) { fireToast("Erreur suppression"); return; }
    setAliments((prev) => prev.filter((x) => x.id !== a.id));
  };

  const fmt = (n) => (Math.round((Number(n) || 0) * 10) / 10).toString().replace(".", ",");
  const liste = aliments.filter((a) => (!filtre.trim() || a.nom.toLowerCase().includes(filtre.trim().toLowerCase())) && (dossier === "tous" || categorieAliment(a) === dossier));
  const compte = (k) => aliments.filter((a) => categorieAliment(a) === k).length;
  const dossierActif = CATEGORIES_ALIMENT.find((c) => c.key === dossier);
  const btnPrimaire = { background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14.5 };

  return (
    <div style={{ textAlign: "left" }}>
      <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 14 }}>
        Les aliments que tu ajoutes ici apparaissent dans la recherche d'aliments, pour toi et tous tes clients. Valeurs pour 100 g.
      </div>

      {erreurTable && (
        <Card style={{ marginBottom: 14, border: "1.5px solid rgba(255,93,108,0.7)" }}>
          <div style={{ fontSize: 13.5, color: C.red, fontWeight: 700 }}>La table « aliments_coach » n'existe pas encore dans Supabase.</div>
          <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 4 }}>Exécute le script SQL fourni dans l'éditeur SQL de Supabase, puis recharge la page.</div>
        </Card>
      )}

      <button onClick={ouvrirNouveau} style={{ ...btnPrimaire, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 14 }}>
        <Plus size={17} /> Ajouter un aliment
      </button>

      {perso.length > 0 && (
        <Card style={{ marginBottom: 14, border: "1.5px solid rgba(245,184,51,0.55)" }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{perso.length} aliment{perso.length > 1 ? "s" : ""} perso</div>
          <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 3, lineHeight: 1.45 }}>
            Visibles par toi seul. Coche ceux à rendre visibles par tes clients.
          </div>
          <button type="button" onClick={() => setVoirPerso((v) => !v)} style={{ marginTop: 10, width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", borderRadius: 12, padding: "10px 12px", fontWeight: 700, fontSize: 13.5, background: "rgba(255,255,255,0.04)", border: `1px solid ${C.cardBorder}`, color: C.text }}>
            {voirPerso ? "Masquer" : "Voir tout"}
            <ChevronDown size={17} color={C.amber} style={{ transform: voirPerso ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
          </button>
          {voirPerso && (
            <div style={{ marginTop: 8 }}>
              <button type="button" onClick={() => setChoisis(choisis.length === perso.length ? [] : perso.map((a) => a.id))} style={{ background: "none", border: "none", padding: "4px 2px", color: C.amber, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                {choisis.length === perso.length ? "Tout décocher" : "Tout cocher"}
              </button>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4, maxHeight: 320, overflowY: "auto" }}>
                {perso.map((a) => {
                  const coche = choisis.includes(a.id);
                  return (
                    <button type="button" key={a.id} onClick={() => basculerChoix(a.id)} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", borderRadius: 10, padding: "9px 10px", background: coche ? "rgba(245,184,51,0.10)" : "rgba(255,255,255,0.03)", border: `1px solid ${coche ? "rgba(245,184,51,0.5)" : C.cardBorder}`, color: C.text, cursor: "pointer" }}>
                      <span style={{ width: 20, height: 20, flexShrink: 0, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${coche ? C.amber : C.textDim}`, background: coche ? C.amber : "transparent" }}>
                        {coche && <Check size={14} color="#1A1300" strokeWidth={3} />}
                      </span>
                      <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.nom}</span>
                      <span style={{ fontSize: 12, color: C.textMuted, flexShrink: 0 }}>{Math.round(Number(a.kcal) || 0)} kcal</span>
                    </button>
                  );
                })}
              </div>
              <button onClick={transfererPerso} disabled={transfert || !choisis.length} style={{ marginTop: 10, width: "100%", borderRadius: 12, padding: "11px", fontWeight: 800, fontSize: 13.5, background: "rgba(245,184,51,0.16)", border: "1.5px solid rgba(245,184,51,0.6)", color: C.amber, opacity: transfert || !choisis.length ? 0.5 : 1 }}>
                {transfert ? "Transfert..." : choisis.length ? `Déplacer ${choisis.length} aliment${choisis.length > 1 ? "s" : ""} ici` : "Coche des aliments à déplacer"}
              </button>
            </div>
          )}
        </Card>
      )}

      <div style={{ position: "relative", marginBottom: 14 }}>
        <Search size={16} color={C.textDim} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
        <input value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Rechercher dans mes aliments" style={{ ...inputStyle, paddingLeft: 40 }} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, marginBottom: 14 }}>
        {[{ key: "tous", label: "Tous", emoji: "📁", color: "#8CBEFF" }, ...CATEGORIES_ALIMENT].map((c) => {
          const actif = dossier === c.key;
          const n = c.key === "tous" ? aliments.length : compte(c.key);
          return (
            <button key={c.key} type="button" onClick={() => setDossier(c.key)} style={{ borderRadius: 16, padding: "10px 4px 9px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
              background: actif ? `${c.color}24` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? c.color : "rgba(255,255,255,0.1)"}`, boxShadow: actif ? `0 0 14px ${c.color}44` : "none", transition: "all .15s" }}>
              <span style={{ fontSize: 22 }}>{c.emoji}</span>
              <span style={{ fontSize: 11, fontWeight: 800, color: actif ? c.color : C.text }}>{c.label}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: C.textDim }}>{n}</span>
            </button>
          );
        })}
      </div>

      <Card>
        <SectionHead icon={Apple} title={dossierActif ? `${dossierActif.emoji} ${dossierActif.label}` : "Mes aliments"} count={liste.length} />
        {loading ? (
          <SqueletteListe lignes={2} hauteur={52} />
        ) : liste.length === 0 ? (
          <div style={{ fontSize: 13.5, color: C.textMuted }}>{aliments.length === 0 ? "Aucun aliment pour l'instant." : "Aucun résultat."}</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {liste.map((a) => (
              <GlisserSupprimer key={a.id} rayon={16} onSupprimer={() => supprimer(a)}>
                <div onClick={() => ouvrirEdition(a)} style={{ ...ROW_STYLE, cursor: "pointer" }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 14.5, color: C.text, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.nom}</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px", marginTop: 3, fontSize: 12 }}>
                      <span style={{ color: "#7FA0FF" }}>P {fmt(a.prot)}</span>
                      <span style={{ color: "#F5C542" }}>G {fmt(a.gluc)}</span>
                      <span style={{ color: "#F28C38" }}>L {fmt(a.lip)}</span>
                      {a.portion_g ? <span style={{ color: C.textMuted }}>portion {fmt(a.portion_g)} g</span> : null}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                    <span style={{ fontSize: 15, color: C.text, fontWeight: 800 }}>{Math.round(a.kcal || 0)}<span style={{ fontSize: 11, color: C.textMuted, fontWeight: 600 }}> kcal</span></span>
                  </div>
                </div>
              </GlisserSupprimer>
            ))}
          </div>
        )}
      </Card>

      {showForm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 170, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setShowForm(false)}>
          <Card style={{ width: "100%", maxWidth: 400, maxHeight: "88vh", overflowY: "auto", textAlign: "left", border: "1.5px solid rgba(140,190,255,0.9)" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}><SectionHead icon={Apple} title={editId ? "Modifier l'aliment" : "Nouvel aliment"} /></div>
              <button onClick={() => setShowForm(false)} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, borderRadius: 12, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center" }}><X size={16} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {!editId && (
                <button type="button" onClick={() => setScanOuvert(true)} disabled={rechercheProduit} style={{ ...btnPrimaire, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: rechercheProduit ? 0.6 : 1 }}>
                  <ScanLine size={18} /> {rechercheProduit ? "Recherche du produit..." : "Scanner un produit"}
                </button>
              )}
              <Field label="Nom"><input style={inputStyle} value={form.nom} onChange={set("nom")} placeholder="ex : Galette de riz complet" /></Field>
              <div>
                <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 700, marginBottom: 6 }}>Dossier</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {CATEGORIES_ALIMENT.map((c) => {
                    const choisi = form.categorie || categorieSuggeree({ kcal: num(form.kcal), prot: num(form.prot), gluc: num(form.gluc), lip: num(form.lip) });
                    const actif = choisi === c.key;
                    return (
                      <button key={c.key} type="button" onClick={() => setForm({ ...form, categorie: c.key })} style={{ padding: "9px 4px", borderRadius: 12, fontSize: 13, fontWeight: 800,
                        background: actif ? `${c.color}26` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? c.color : "rgba(255,255,255,0.1)"}`, color: actif ? c.color : C.textMuted }}>
                        {c.emoji} {c.label}
                      </button>
                    );
                  })}
                </div>
                {!form.categorie && <div style={{ fontSize: 11.5, color: C.textDim, marginTop: 4 }}>Choisi automatiquement d'après les macros, touche pour changer.</div>}
              </div>
              <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 700 }}>Valeurs pour 100 g</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Field label="Calories (kcal)"><input type="number" inputMode="decimal" style={inputStyle} value={form.kcal} onChange={set("kcal")} placeholder="auto si vide" /></Field>
                <Field label="Protéines (g)"><input type="number" inputMode="decimal" style={inputStyle} value={form.prot} onChange={set("prot")} /></Field>
                <Field label="Glucides (g)"><input type="number" inputMode="decimal" style={inputStyle} value={form.gluc} onChange={set("gluc")} /></Field>
                <Field label="Lipides (g)"><input type="number" inputMode="decimal" style={inputStyle} value={form.lip} onChange={set("lip")} /></Field>
              </div>
              <Field label="Poids d'une portion (g)"><input type="number" inputMode="decimal" style={inputStyle} value={form.portion_g} onChange={set("portion_g")} placeholder="optionnel, ex : 30" /></Field>
              <button type="button" onClick={() => setPlusValeurs(!plusValeurs)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: "10px 12px", color: C.textMuted, fontSize: 13.5, fontWeight: 700 }}>
                <span>Fibres, minéraux et vitamines <span style={{ color: C.textDim, fontWeight: 600 }}>(optionnel)</span></span>
                <ChevronDown size={16} style={{ transform: plusValeurs ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
              </button>
              {plusValeurs && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, animation: "carteIn .2s ease" }}>
                  <Field label="Fibres (g)"><input type="number" inputMode="decimal" style={inputStyle} value={form.fibres} onChange={set("fibres")} placeholder="optionnel" /></Field>
                  <Field label="Potassium (mg)"><input type="number" inputMode="decimal" style={inputStyle} value={form.potassium} onChange={set("potassium")} placeholder="optionnel" /></Field>
                  <Field label="Sodium (mg)"><input type="number" inputMode="decimal" style={inputStyle} value={form.sodium} onChange={set("sodium")} placeholder="optionnel" /></Field>
                  <Field label="Calcium (mg)"><input type="number" inputMode="decimal" style={inputStyle} value={form.calcium} onChange={set("calcium")} placeholder="optionnel" /></Field>
                  <Field label="Magnésium (mg)"><input type="number" inputMode="decimal" style={inputStyle} value={form.magnesium} onChange={set("magnesium")} placeholder="optionnel" /></Field>
                  <Field label="Fer (mg)"><input type="number" inputMode="decimal" style={inputStyle} value={form.fer} onChange={set("fer")} placeholder="optionnel" /></Field>
                  <Field label="Vitamine D (µg)"><input type="number" inputMode="decimal" style={inputStyle} value={form.vitamine_d} onChange={set("vitamine_d")} placeholder="optionnel" /></Field>
                </div>
              )}
              <button onClick={enregistrer} disabled={saving} style={{ ...btnPrimaire, opacity: saving ? 0.6 : 1, marginTop: 4 }}>
                {saving ? "Enregistrement..." : editId ? "Enregistrer les modifications" : "Ajouter l'aliment"}
              </button>
            </div>
          </Card>
        </div>
      )}
      {scanOuvert && <ScannerCodeBarres onClose={() => setScanOuvert(false)} onScan={surScan} />}
    </div>
  );
}
