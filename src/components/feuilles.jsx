import { useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { inputStyle } from "../lib/styles";
import { C } from "../lib/theme";

// Feuille qui monte du bas (même style que les choix de la course)
export function FeuilleBas({ titre, sousTitre, couleur = "#8CBEFF", onClose, children, zIndex = 250, info = null }) {
  const [voirInfo, setVoirInfo] = useState(false);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", animation: "fondIn .18s ease" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, maxHeight: "82vh", overflowY: "auto", background: C.card, borderTop: `1.5px solid ${couleur}`, borderRadius: "22px 22px 0 0", padding: "16px 16px max(20px, env(safe-area-inset-bottom))", boxShadow: `0 -10px 30px ${couleur}33`, textAlign: "left", animation: "feuilleMonte .28s cubic-bezier(.2,.9,.3,1.08)" }}>
        <div style={{ width: 40, height: 4, borderRadius: 4, background: "rgba(255,255,255,0.2)", margin: "0 auto 12px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: sousTitre ? 2 : 12 }}>
          <div style={{ flex: 1, fontSize: 17, fontWeight: 800, color: C.text }}>{titre}</div>
          {info && (
            <button type="button" onClick={() => setVoirInfo((v) => !v)} aria-label="Infos" style={{ width: 32, height: 32, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: voirInfo ? couleur : "rgba(255,255,255,0.06)", border: `1.5px solid ${voirInfo ? couleur : "rgba(255,255,255,0.18)"}`, color: voirInfo ? "#06171F" : couleur, padding: 0, fontSize: 15, fontWeight: 900, fontStyle: "italic", fontFamily: "Georgia, serif", transition: "all .15s" }}>i</button>
          )}
          <button type="button" onClick={onClose} aria-label="Fermer" style={{ width: 32, height: 32, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, padding: 0 }}><X size={16} /></button>
        </div>
        {sousTitre && <div style={{ fontSize: 12.5, color: C.textMuted, marginBottom: 12 }}>{sousTitre}</div>}
        {info && voirInfo && (
          <div style={{ borderRadius: 14, padding: "10px 12px", marginBottom: 12, background: `${couleur}14`, border: `1px solid ${couleur}55`, fontSize: 13, color: C.textMuted, lineHeight: 1.45, animation: "carteIn .2s ease" }}>{info}</div>
        )}
        {children}
      </div>
    </div>
  );
}

// Une ligne d'option (pastille à gauche, texte, rond coché à droite)
export function OptionFeuille({ actif, couleur = "#8CBEFF", onClick, gauche, titre, desc, bas, multiple = false }) {
  return (
    <button type="button" onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", padding: "11px 14px", borderRadius: 14, cursor: "pointer",
      background: actif ? `${couleur}1F` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? couleur : "rgba(255,255,255,0.08)"}`, boxShadow: actif ? `0 0 14px ${couleur}33` : "none", transition: "background .15s, border-color .15s" }}>
      {gauche}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{titre}</div>
        {desc && <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 2 }}>{desc}</div>}
        {bas}
      </div>
      <span style={{ width: 22, height: 22, borderRadius: multiple ? 7 : "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${actif ? couleur : "rgba(255,255,255,0.25)"}`, background: actif ? couleur : "transparent" }}>
        {actif && <Check size={13} color="#06171F" strokeWidth={3.5} />}
      </span>
    </button>
  );
}

// Le bouton « case » qui ouvre une feuille (même rendu que ChoixDeroulant)
export function CaseChoix({ label, valeur, placeholder = "Choisir…", onClick, couleur = "#8CBEFF", petit = false }) {
  return (
    <div style={{ minWidth: 0 }}>
      {label && <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 5, fontWeight: 700 }}>{label}</div>}
      <button type="button" onClick={onClick} style={{ ...inputStyle, padding: petit ? "9px 10px" : "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, textAlign: "left", cursor: "pointer", fontWeight: 700, color: valeur ? C.text : C.textDim, fontSize: 14 }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{valeur || placeholder}</span>
        <ChevronDown size={17} color={couleur} style={{ flexShrink: 0 }} />
      </button>
    </div>
  );
}

// Tuile compacte d'une grille de choix
export function TuileChoix({ actif, couleur, onClick, children }) {
  return (
    <button type="button" onClick={onClick} style={{ position: "relative", borderRadius: 14, padding: "10px 4px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5, cursor: "pointer",
      background: actif ? `${couleur}26` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? couleur : "rgba(255,255,255,0.09)"}`, boxShadow: actif ? `0 0 14px ${couleur}44` : "none", transition: "all .15s" }}>
      {children}
      {actif && <span style={{ position: "absolute", top: -6, right: -6, width: 18, height: 18, borderRadius: "50%", background: couleur, display: "flex", alignItems: "center", justifyContent: "center" }}><Check size={11} color="#06171F" strokeWidth={3.5} /></span>}
    </button>
  );
}

// Case de choix : affiche la sélection, et ouvre la liste des choix au toucher.
export function ChoixDeroulant({ label, valeur, options, onChange, multiple = false, max = null, placeholder = "Choisir…", couleur = "#8CBEFF" }) {
  const [ouvert, setOuvert] = useState(false);
  const sel = multiple ? (valeur || []) : valeur;
  const libelle = multiple
    ? (sel.length ? options.filter((o) => sel.includes(o.value)).map((o) => o.court || o.label).join(" · ") : placeholder)
    : (options.find((o) => o.value === sel)?.label || placeholder);
  const choisir = (v) => {
    if (!multiple) { onChange(v); setOuvert(false); return; }
    if (sel.includes(v)) onChange(sel.filter((x) => x !== v));
    else if (!max || sel.length < max) onChange([...sel, v]);
  };
  return (
    <div>
      {label && <div style={{ fontSize: 12.5, color: C.textMuted, marginBottom: 6, fontWeight: 700 }}>{label}</div>}
      <button type="button" onClick={() => setOuvert(true)} style={{ ...inputStyle, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, textAlign: "left", cursor: "pointer", fontWeight: 700, color: (multiple ? sel.length : sel) ? C.text : C.textDim }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{libelle}</span>
        <ChevronDown size={18} color={couleur} style={{ flexShrink: 0 }} />
      </button>
      {ouvert && (
        <div style={{ position: "fixed", inset: 0, zIndex: 240, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={() => setOuvert(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, maxHeight: "75vh", overflowY: "auto", background: C.card, borderTop: `1.5px solid ${couleur}`, borderRadius: "22px 22px 0 0", padding: "16px 16px max(20px, env(safe-area-inset-bottom))", boxShadow: `0 -10px 30px ${couleur}33`, textAlign: "left" }}>
            <div style={{ width: 40, height: 4, borderRadius: 4, background: "rgba(255,255,255,0.2)", margin: "0 auto 12px" }} />
            <div style={{ fontSize: 17, fontWeight: 800, color: C.text, marginBottom: 4 }}>{label}</div>
            {multiple && <div style={{ fontSize: 12.5, color: C.textMuted, marginBottom: 10 }}>{max ? `Choisis ${max} élément${max > 1 ? "s" : ""} (${sel.length}/${max})` : "Plusieurs choix possibles"}</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 7, marginTop: multiple ? 0 : 10 }}>
              {options.map((o) => {
                const actif = multiple ? sel.includes(o.value) : sel === o.value;
                return (
                  <button key={o.value} type="button" onClick={() => choisir(o.value)} style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: "12px 14px", borderRadius: 14, cursor: "pointer",
                    background: actif ? `${couleur}1F` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? couleur : "rgba(255,255,255,0.08)"}` }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{o.label}</div>
                      {o.desc && <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 2 }}>{o.desc}</div>}
                    </div>
                    <span style={{ width: 22, height: 22, borderRadius: multiple ? 7 : "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${actif ? couleur : "rgba(255,255,255,0.25)"}`, background: actif ? couleur : "transparent" }}>
                      {actif && <Check size={13} color="#06171F" strokeWidth={3.5} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {multiple && <button type="button" onClick={() => setOuvert(false)} style={{ width: "100%", marginTop: 14, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 15 }}>Valider</button>}
          </div>
        </div>
      )}
    </div>
  );
}
