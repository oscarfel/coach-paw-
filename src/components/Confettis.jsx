import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { mouvementReduit } from "../lib/animations";

const COULEURS = ["#4C7DF0", "#8CBEFF", "#3AD6A0", "#F5C542", "#FFFFFF"];
const DUREE = 3400; // ms : au-delà, tout est retiré de la page

const tirer = () => Array.from({ length: 44 }, (_, i) => ({
  gauche: Math.random() * 100,
  retard: Math.random() * 0.6,
  duree: 1.8 + Math.random(),
  derive: Math.round(Math.random() * 120 - 60),
  tours: Math.round(360 + Math.random() * 540) * (i % 2 ? 1 : -1),
  largeur: 6 + Math.round(Math.random() * 4),
  couleur: COULEURS[i % COULEURS.length],
}));

// Pluie de confettis, une seule fois, à l'affichage. Ne bloque aucun appui, disparaît
// toute seule, et ne joue pas si le téléphone est réglé sur « réduire les animations ».
export function Confettis() {
  const [morceaux, setMorceaux] = useState(() => (mouvementReduit() ? [] : tirer()));
  useEffect(() => {
    const id = setTimeout(() => setMorceaux([]), DUREE);
    return () => clearTimeout(id);
  }, []);
  if (!morceaux.length) return null;
  return createPortal(
    <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 400, overflow: "hidden", pointerEvents: "none" }}>
      {morceaux.map((m, i) => (
        <span key={i} className="cw-confetti" style={{ left: `${m.gauche}%`, width: m.largeur, height: m.largeur * 1.6, background: m.couleur, animationDuration: `${m.duree}s`, animationDelay: `${m.retard}s`, "--derive": `${m.derive}px`, "--tours": `${m.tours}deg` }} />
      ))}
    </div>,
    document.body,
  );
}
