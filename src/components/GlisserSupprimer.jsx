import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { aDejaGlisse, demoGlisserAFaire, noterGlisse } from "../lib/glisser";
import { C } from "../lib/theme";

// Ligne ou carte que l'on supprime en la glissant vers la gauche (remplace les poubelles).
// Le fond rouge « Supprimer » se découvre ; assez loin, il s'allume, et au relâchement
// `onSupprimer` est appelé : c'est lui qui demande la confirmation (demanderConfirmation).
// `rayon` = arrondi de la ligne. Une poignée de déplacement porte `data-poignee` (ignorée ici). Le défilement vertical et les appuis restent normaux.
export function GlisserSupprimer({ onSupprimer, rayon = 20, actif = true, style, children }) {
  const [dx, setDx] = useState(0); // distance glissée vers la gauche (positive)
  const [enMain, setEnMain] = useState(false); // le doigt tient la ligne : pas de transition
  const zone = useRef(null);
  const geste = useRef(null);
  const bloquerClic = useRef(false);
  const monte = useRef(true);

  const seuil = () => Math.min(130, (zone.current?.offsetWidth || 320) * 0.36);
  const pret = dx > 0 && dx >= seuil();

  // Petite démonstration, tant que la personne n'a jamais glissé : une ligne s'entrouvre seule
  useEffect(() => {
    monte.current = true;
    let t1, t2;
    if (actif && !aDejaGlisse() && demoGlisserAFaire()) {
      t1 = setTimeout(() => { if (!geste.current) setDx(64); }, 900);
      t2 = setTimeout(() => { if (!geste.current) setDx(0); }, 1700);
    }
    return () => { monte.current = false; clearTimeout(t1); clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const debut = (e) => {
    if (!actif || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.target.closest("input, select, textarea, [data-poignee]")) return;
    bloquerClic.current = false;
    geste.current = { id: e.pointerId, x: e.clientX, y: e.clientY, glisse: false, dx: 0, pret: false };
  };
  const bouge = (e) => {
    const g = geste.current;
    if (!g || g.id !== e.pointerId) return;
    const ex = g.x - e.clientX, ey = e.clientY - g.y;
    if (!g.glisse) {
      if (Math.abs(ey) > 10 || ex < -10) { geste.current = null; return; } // défilement, ou vers la droite
      if (ex < 10 || ex < Math.abs(ey) * 1.3) return;
      g.glisse = true;
      g.x = e.clientX;
      bloquerClic.current = true;
      try { zone.current?.setPointerCapture?.(e.pointerId); } catch { /* doigt déjà levé */ }
      setEnMain(true);
      return;
    }
    const s = seuil();
    // Au-delà du seuil, la ligne résiste un peu
    g.dx = Math.max(0, ex <= s ? ex : s + (ex - s) * 0.35);
    const estPret = g.dx >= s;
    if (estPret !== g.pret) { g.pret = estPret; if (estPret && navigator.vibrate) navigator.vibrate(12); }
    setDx(g.dx);
  };
  const fin = async (e, annule = false) => {
    const g = geste.current;
    if (!g || g.id !== e.pointerId) return;
    geste.current = null;
    setEnMain(false);
    if (!g.glisse) return;
    setTimeout(() => { bloquerClic.current = false; }, 350);
    if (annule || !g.pret) { setDx(0); return; }
    noterGlisse();
    setDx(seuil());
    try { await onSupprimer(); } finally { if (monte.current) setDx(0); }
  };

  return (
    <div
      ref={zone}
      data-glisser=""
      onPointerDown={debut}
      onPointerMove={bouge}
      onPointerUp={fin}
      onPointerCancel={(e) => fin(e, true)}
      onClickCapture={(e) => { if (bloquerClic.current) { e.preventDefault(); e.stopPropagation(); } }}
      onDragStart={(e) => e.preventDefault()}
      style={{ position: "relative", borderRadius: rayon, touchAction: "pan-y", overflow: dx > 0 ? "hidden" : "visible", userSelect: enMain ? "none" : undefined, WebkitUserSelect: enMain ? "none" : undefined, ...style }}
    >
      <div aria-hidden="true" style={{
        position: "absolute", right: 0, top: 0, bottom: 0, width: Math.max(0, dx - 6), borderRadius: rayon, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center",
        background: pret ? C.red : "rgba(255,93,108,0.28)", color: pret ? "#FFFFFF" : C.red, transition: enMain ? "background .15s, color .15s" : "width .38s cubic-bezier(.2,.9,.3,1.25), background .15s",
      }}>
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap", opacity: Math.min(1, dx / 60), transform: `scale(${pret ? 1.12 : 0.92})`, transition: "transform .18s cubic-bezier(.2,.9,.3,1.5)" }}>
          <Trash2 size={18} className={pret ? "cw-poubelle" : undefined} />{dx > 84 && "Supprimer"}
        </span>
      </div>
      <div style={{ transform: dx > 0 ? `translateX(${-dx}px)` : "none", transition: enMain ? "none" : "transform .38s cubic-bezier(.2,.9,.3,1.25)" }}>
        {children}
      </div>
    </div>
  );
}
