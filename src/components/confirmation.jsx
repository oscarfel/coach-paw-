import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { brancherConfirmation } from "../lib/confirmation";
import { C, FONT_DISPLAY } from "../lib/theme";
import { Card } from "./ui";

// Fenêtre de confirmation commune (voir lib/confirmation.js)
export function FenetreConfirmation() {
  const [demande, setDemande] = useState(null);

  useEffect(() => brancherConfirmation((d) => {
    // Une nouvelle demande pendant qu'une autre est ouverte : l'ancienne vaut « Annuler »
    setDemande((ancienne) => { ancienne?.resolve(false); return d; });
  }), []);

  useEffect(() => {
    if (!demande) return undefined;
    const clavier = (e) => {
      if (e.key === "Escape") repondre(false);
      if (e.key === "Enter") repondre(true);
    };
    window.addEventListener("keydown", clavier);
    return () => window.removeEventListener("keydown", clavier);
  });

  if (!demande) return null;
  const danger = demande.danger !== false;
  function repondre(oui) {
    demande.resolve(oui);
    setDemande(null);
  }

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 500, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => repondre(false)}>
      <Card style={{ width: "100%", maxWidth: 360, padding: 20, textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: danger ? "rgba(255,93,108,0.12)" : "rgba(59,111,224,0.12)", border: `1px solid ${danger ? "rgba(255,93,108,0.35)" : "rgba(59,111,224,0.35)"}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
          <AlertTriangle size={22} color={danger ? C.red : C.blue} />
        </div>
        {demande.titre && (
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, color: C.text, marginBottom: 6 }}>{demande.titre}</div>
        )}
        <div style={{ fontSize: demande.titre ? 13.5 : 15.5, fontWeight: demande.titre ? 500 : 700, color: demande.titre ? C.textMuted : C.text, lineHeight: 1.45 }}>
          {demande.message}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
          <button onClick={() => repondre(false)} style={{ flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, borderRadius: 14, padding: "12px", fontWeight: 700, fontSize: 14.5 }}>
            Annuler
          </button>
          <button onClick={() => repondre(true)} style={{ flex: 1, background: danger ? C.red : C.blue, border: "none", color: "#FFFFFF", borderRadius: 14, padding: "12px", fontWeight: 800, fontSize: 14.5 }}>
            {demande.bouton || "Supprimer"}
          </button>
        </div>
      </Card>
    </div>
  );
}
