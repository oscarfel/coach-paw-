import { useEffect, useRef, useState } from "react";

// Vrai si la personne a demandé à réduire les animations dans les réglages du téléphone.
export const mouvementReduit = () =>
  typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Fait monter un nombre jusqu'à `cible` (depuis 0 au premier affichage, puis depuis
// la valeur précédente quand la cible change). Courbe qui ralentit à la fin.
export function useCompteur(cible, duree = 900) {
  const initial = mouvementReduit() ? cible : 0;
  const [valeur, setValeur] = useState(initial);
  const depart = useRef(initial);
  useEffect(() => {
    if (!Number.isFinite(cible)) return undefined;
    const de = mouvementReduit() ? cible : depart.current;
    const t0 = performance.now();
    let id;
    const pas = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / duree));
      const v = de + (cible - de) * (1 - Math.pow(1 - p, 3));
      depart.current = v;
      setValeur(v);
      if (p < 1) id = requestAnimationFrame(pas);
    };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
  }, [cible, duree]);
  return valeur;
}
