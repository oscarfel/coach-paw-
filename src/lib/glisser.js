// Mémoire du geste « glisser pour supprimer » (voir components/GlisserSupprimer.jsx) :
// la démonstration ne se joue qu'une fois par ouverture de l'app, et plus du tout dès que
// la personne a glissé une ligne elle-même.
const CLE = "cw_glisser_connu";
let demoJouee = false;

export function aDejaGlisse() {
  try { return localStorage.getItem(CLE) === "1"; } catch { return false; }
}

export function noterGlisse() {
  try { localStorage.setItem(CLE, "1"); } catch { /* ignoré */ }
}

// Vrai une seule fois par ouverture de l'app, et jamais si les animations sont réduites
export function demoGlisserAFaire() {
  if (demoJouee || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  demoJouee = true;
  return true;
}
