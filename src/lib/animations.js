import { useEffect, useRef, useState } from "react";

// Vrai si la personne a demandé à réduire les animations dans les réglages du téléphone.
export const mouvementReduit = () =>
  typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- « Une fois par ouverture de l'app » ----------
   Chaque élément animé a une clé (ex. "accueil-seances"). La première fois qu'il s'affiche
   après l'ouverture de l'app, il s'anime ; si on change d'onglet puis qu'on revient, non.
   L'app compte comme rouverte si elle est restée en arrière-plan plus de REOUVERTURE_MS
   (ou si elle a été fermée complètement : tout repart de zéro). */
const REOUVERTURE_MS = 5 * 60 * 1000;
let ouverture = 0;
const dejaVus = new Set();
const abonnes = new Set();
let cacheDepuis = null;
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      cacheDepuis = Date.now();
    } else if (cacheDepuis && Date.now() - cacheDepuis > REOUVERTURE_MS) {
      cacheDepuis = null;
      ouverture += 1;
      dejaVus.clear();
      abonnes.forEach((f) => f(ouverture));
    }
  });
}

// Renvoie { animer, jeton } : animer = faut-il jouer l'animation maintenant ;
// jeton change quand l'app est rouverte alors que l'élément est déjà affiché.
// Sans clé : anime à chaque affichage.
export function useUneFoisParOuverture(cle) {
  // Pas d'effet de bord ici (React peut appeler cet initialiseur deux fois en dev).
  const [depart] = useState(() => ({ animer: !cle || !dejaVus.has(cle), ouverture }));
  const [jeton, setJeton] = useState(depart.ouverture);
  useEffect(() => {
    if (!cle) return undefined;
    dejaVus.add(cle);
    const f = (o) => { dejaVus.add(cle); setJeton(o); };
    abonnes.add(f);
    return () => { abonnes.delete(f); };
  }, [cle]);
  return { animer: depart.animer || jeton !== depart.ouverture, jeton };
}

// Fait monter un nombre jusqu'à `cible` (depuis 0 quand il faut animer, puis depuis
// la valeur précédente quand la cible change). Courbe qui ralentit à la fin.
export function useCompteur(cible, duree = 900, cle) {
  const { animer, jeton } = useUneFoisParOuverture(cle);
  const initial = animer && !mouvementReduit() ? 0 : cible;
  const [valeur, setValeur] = useState(initial);
  const depart = useRef(initial);
  const jetonPrecedent = useRef(jeton);
  useEffect(() => {
    if (!Number.isFinite(cible)) return undefined;
    if (jetonPrecedent.current !== jeton) { jetonPrecedent.current = jeton; depart.current = 0; }
    const de = mouvementReduit() ? cible : depart.current;
    if (de === cible) return undefined;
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
  }, [cible, duree, jeton]);
  return mouvementReduit() ? cible : valeur;
}

// Vrai quand la page est descendue de plus de `seuil` pixels. Dans l'app, c'est <body>
// qui défile (pas la fenêtre) : on écoute les deux.
export function useDefilement(seuil = 80) {
  const [depasse, setDepasse] = useState(false);
  useEffect(() => {
    const lire = () => setDepasse(Math.max(window.scrollY || 0, document.body.scrollTop || 0, document.documentElement.scrollTop || 0) > seuil);
    const surDefilement = (e) => {
      if (e.target === document || e.target === document.body || e.target === document.documentElement) lire();
    };
    document.addEventListener("scroll", surDefilement, { passive: true, capture: true });
    lire();
    return () => document.removeEventListener("scroll", surDefilement, { capture: true });
  }, [seuil]);
  return depasse;
}
