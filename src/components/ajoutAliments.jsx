import { Check, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { CATEGORIES_ALIMENT, categorieAliment } from "../lib/aliments";
import { alimentPour100g } from "../lib/recettes";
import { inputStyle } from "../lib/styles";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { FeuilleBas } from "./feuilles";
import { SqueletteListe } from "./ui";

const DOSSIERS = [{ key: "tous", label: "Tous", emoji: "📁", color: "#66C2FF" }, ...CATEGORIES_ALIMENT];

// Feuille « Mes aliments » : on coche ceux à mettre dans la recette, par dossier.
export function ChoixMesAliments({ coachId, onClose, onAjouter }) {
  const [aliments, setAliments] = useState(null);
  const [dossier, setDossier] = useState("tous");
  const [filtre, setFiltre] = useState("");
  const [choisis, setChoisis] = useState([]);
  useEffect(() => {
    let actif = true;
    const lire = (table, colonne) => supabase.from(table).select("*").eq(colonne, coachId).order("nom", { ascending: true }).then((r) => (r.error ? [] : r.data || []));
    Promise.all([lire("aliments_coach", "coach_id"), lire("aliments_scannes", "profil_id")]).then(([coach, perso]) => {
      if (!actif) return;
      const noms = new Set(coach.map((a) => a.nom.trim().toLowerCase()));
      setAliments([
        ...coach.map((a) => ({ cle: `c${a.id}`, dossier: categorieAliment(a), ...alimentPour100g(a, "Mes aliments") })),
        ...perso.filter((a) => !noms.has(a.nom.trim().toLowerCase())).map((a) => ({ cle: `p${a.id}`, dossier: categorieAliment(a), ...alimentPour100g(a, "Base perso") })),
      ]);
    });
    return () => { actif = false; };
  }, [coachId]);
  const basculer = (cle) => setChoisis((p) => (p.includes(cle) ? p.filter((x) => x !== cle) : [...p, cle]));
  const liste = (aliments || []).filter((a) => (dossier === "tous" || a.dossier === dossier) && a.nom.toLowerCase().includes(filtre.trim().toLowerCase()));
  return (
    <FeuilleBas titre="Mes aliments" sousTitre="Coche ceux de la recette, tu règles les grammes ensuite." couleur="#F5B833" onClose={onClose}>
      <div style={{ position: "relative", marginBottom: 8 }}>
        <Search size={16} color={C.textDim} style={{ position: "absolute", left: 13, top: 13 }} />
        <input value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Filtrer" style={{ ...inputStyle, padding: "10px 12px 10px 38px" }} />
      </div>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8 }}>
        {DOSSIERS.map((d) => {
          const actif = dossier === d.key;
          return (
            <button key={d.key} type="button" onClick={() => setDossier(d.key)} style={{ flexShrink: 0, borderRadius: 999, padding: "7px 11px", fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap",
              background: actif ? `${d.color}22` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? d.color : "rgba(255,255,255,0.1)"}`, color: actif ? d.color : C.text }}>{d.emoji} {d.label}</button>
          );
        })}
      </div>
      <div style={{ height: "40vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
        {aliments === null ? <SqueletteListe /> : liste.length === 0 ? (
          <div style={{ fontSize: 13, color: C.textMuted, textAlign: "center", padding: 16 }}>Aucun aliment ici</div>
        ) : liste.map((a) => {
          const actif = choisis.includes(a.cle);
          return (
            <button key={a.cle} type="button" onClick={() => basculer(a.cle)} style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 10, textAlign: "left", padding: "9px 12px", borderRadius: 12,
              background: actif ? "rgba(245,184,51,0.12)" : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? C.amber : "rgba(255,255,255,0.08)"}` }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.nom}</div>
                <div style={{ fontSize: 11.5, color: C.textDim, fontWeight: 700 }}>{Math.round(a.base.kcal)} kcal / 100 g · <span style={{ color: "#66C2FF" }}>P {a.base.prot}</span> · <span style={{ color: "#F5C542" }}>G {a.base.gluc}</span> · <span style={{ color: "#F28C38" }}>L {a.base.lip}</span></div>
              </div>
              <span style={{ width: 22, height: 22, borderRadius: 7, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${actif ? C.amber : "rgba(255,255,255,0.25)"}`, background: actif ? C.amber : "transparent" }}>{actif && <Check size={13} color="#06171F" strokeWidth={3.5} />}</span>
            </button>
          );
        })}
      </div>
      <button type="button" disabled={!choisis.length} onClick={() => onAjouter(choisis.map((cle) => aliments.find((a) => a.cle === cle)))} style={{ width: "100%", marginTop: 12, background: choisis.length ? C.amber : "rgba(255,255,255,0.06)", border: "none", color: choisis.length ? "#3D2600" : C.textDim, borderRadius: 14, padding: 13, fontWeight: 900, fontSize: 15 }}>
        {choisis.length ? `Ajouter ${choisis.length} aliment${choisis.length > 1 ? "s" : ""}` : "Coche au moins un aliment"}
      </button>
    </FeuilleBas>
  );
}

// Saisie à la main (produit inconnu au scan) : valeurs de l'étiquette, pour 100 g.
// L'aliment est gardé dans la base perso du coach, avec son code-barres s'il y en a un.
export function SaisieAliment({ coachId, code, onClose, onAjouter, fireToast }) {
  const [f, setF] = useState({ nom: "", kcal: "", prot: "", gluc: "", lip: "" });
  const [saving, setSaving] = useState(false);
  const num = (v) => parseFloat(String(v).replace(",", ".")) || 0;
  const valider = async () => {
    const prot = num(f.prot), gluc = num(f.gluc), lip = num(f.lip);
    const kcal = Math.round(num(f.kcal) || prot * 4 + gluc * 4 + lip * 9);
    if (!f.nom.trim()) { fireToast("Donne un nom à l'aliment"); return; }
    if (!kcal) { fireToast("Renseigne au moins les calories ou les macros"); return; }
    const ligne = { nom: f.nom.trim(), kcal, prot, gluc, lip };
    setSaving(true);
    const { error } = await supabase.from("aliments_scannes").insert({ profil_id: coachId, code_barre: code || null, ...ligne });
    if (error) { console.error(error); fireToast("Ajouté à la recette, mais pas gardé dans tes aliments"); }
    onAjouter(alimentPour100g(ligne, "Base perso"));
  };
  const champ = { ...inputStyle, padding: "10px 12px" };
  return (
    <FeuilleBas titre={code ? "Produit inconnu" : "Nouvel aliment"} sousTitre={`Recopie l'étiquette, pour 100 g.${code ? " Il sera reconnu au prochain scan." : ""}`} couleur="#F5B833" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <input autoFocus value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} placeholder="Nom de l'aliment" style={champ} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {[["kcal", "Calories (kcal)"], ["prot", "Protéines (g)"], ["gluc", "Glucides (g)"], ["lip", "Lipides (g)"]].map(([k, l]) => (
            <input key={k} type="number" inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={l} style={champ} />
          ))}
        </div>
        <button type="button" onClick={valider} disabled={saving} style={{ background: C.amber, border: "none", color: "#3D2600", borderRadius: 14, padding: 13, fontWeight: 900, fontSize: 15, opacity: saving ? 0.6 : 1 }}>Continuer</button>
      </div>
    </FeuilleBas>
  );
}
