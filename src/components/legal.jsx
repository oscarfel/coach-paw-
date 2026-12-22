import { X } from "lucide-react";
import { CGU_SECTIONS, POLITIQUE_SECTIONS } from "../lib/legal";
import { C, FONT_DISPLAY } from "../lib/theme";
import { Card } from "./ui";

export function PolitiqueConfidentialiteModal({ onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 150, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, color: C.text }}>Politique de confidentialité</div>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {POLITIQUE_SECTIONS.map((s) => (
            <div key={s.titre}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 5 }}>{s.titre}</div>
              <div style={{ fontSize: 12.5, color: C.textMuted, whiteSpace: "pre-line", lineHeight: 1.6 }}>{s.corps}</div>
            </div>
          ))}
        </div>
        <button onClick={onClose} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14, marginTop: 18 }}>
          Fermer
        </button>
      </Card>
    </div>
  );
}

export function CGUModal({ onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 150, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, color: C.text }}>Conditions Générales d'Utilisation</div>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {CGU_SECTIONS.map((s) => (
            <div key={s.titre}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 5 }}>{s.titre}</div>
              <div style={{ fontSize: 12.5, color: C.textMuted, whiteSpace: "pre-line", lineHeight: 1.6 }}>{s.corps}</div>
            </div>
          ))}
        </div>
        <button onClick={onClose} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14, marginTop: 18 }}>
          Fermer
        </button>
      </Card>
    </div>
  );
}
