import { C } from "./theme";

export const ROW_STYLE = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "11px 14px" };

export const inputStyle = {
  width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(110,150,255,0.35)",
  borderRadius: 14, padding: "12px 14px", color: C.text, fontSize: 15, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)",
};

// Petite icône dans une ligne de texte (alignée sur le texte, petit espace à droite).
export const ICONE_LIGNE = { display: "inline-block", verticalAlign: "-0.15em", marginRight: 5, flexShrink: 0 };
