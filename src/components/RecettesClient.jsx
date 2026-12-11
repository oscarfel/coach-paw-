import { ChevronDown, ClipboardList, X, ChefHat, Salad } from "lucide-react";
import { useState } from "react";
import { totauxRecette } from "../lib/recettes";
import { C } from "../lib/theme";
import { Card, SectionHead } from "./ui";
import { ICONE_LIGNE } from "../lib/styles";

export function RecettesClient({ recettes, onClose }) {
  const [ouverte, setOuverte] = useState(null);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 150, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto", textAlign: "left" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <SectionHead icon={ClipboardList} title="Recettes de ton coach" />
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
        </div>
        {recettes.length === 0 ? (
          <div style={{ color: C.textMuted, fontSize: 13.5, textAlign: "center", padding: 10 }}>Ton coach ne t'a pas encore envoyé de recette</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {recettes.map((r) => {
              const items = Array.isArray(r.items) ? r.items : [];
              const t = totauxRecette(items);
              const ouvert = ouverte === r.id;
              return (
                <div key={r.id} style={{ borderRadius: 14, background: "rgba(255,255,255,0.04)", border: `1px solid ${ouvert ? "rgba(140,190,255,0.5)" : "rgba(255,255,255,0.08)"}` }}>
                  <button type="button" onClick={() => setOuverte(ouvert ? null : r.id)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", textAlign: "left", padding: "11px 12px" }}>
                    <ChefHat size={20} color="#8CBEFF" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{r.nom}</div>
                      {items.length > 0 && <div style={{ fontSize: 12, color: C.textDim, fontWeight: 700 }}>{Math.round(t.kcal)} kcal · <span style={{ color: "#7FA0FF" }}>P {Math.round(t.prot)}</span> · <span style={{ color: "#F5C542" }}>G {Math.round(t.gluc)}</span> · <span style={{ color: "#F28C38" }}>L {Math.round(t.lip)}</span></div>}
                    </div>
                    <ChevronDown size={16} color={C.textMuted} style={{ transform: ouvert ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                  </button>
                  {ouvert && (
                    <div style={{ padding: "0 12px 12px", fontSize: 13.5, color: C.textMuted, animation: "carteIn .2s ease" }}>
                      {r.description && <div style={{ marginBottom: 8 }}>{r.description}</div>}
                      <div style={{ fontSize: 12, fontWeight: 800, color: C.text, marginBottom: 4 }}><Salad size={13} color="#3AD6A0" style={ICONE_LIGNE} />Ingrédients</div>
                      {items.length ? items.map((it, i) => <div key={i}>• {it.nom} — <b style={{ color: C.text }}>{it.grams} g</b></div>) : <div style={{ whiteSpace: "pre-line" }}>{r.ingredients}</div>}
                      {r.instructions && (<><div style={{ fontSize: 12, fontWeight: 800, color: C.text, margin: "10px 0 4px" }}><ChefHat size={13} color="#8CBEFF" style={ICONE_LIGNE} />Préparation</div><div style={{ whiteSpace: "pre-line" }}>{r.instructions}</div></>)}
                      {items.length > 0 && <div style={{ fontSize: 12, color: C.textDim, marginTop: 10 }}>Pour l'ajouter à ta journée : dans un repas, ⋮ › « Ajouter une recette ».</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
