import { useCompteur } from "../lib/animations";

// Affiche un nombre qui monte jusqu'à sa valeur. Garde le format d'origine
// (mêmes décimales, virgule ou point) ; si ce n'est pas un nombre, l'affiche tel quel.
// `cle` : s'anime une seule fois par ouverture de l'app (pas en revenant sur l'onglet).
// Chiffres de largeur fixe pour que le texte ne tremble pas pendant l'animation.
export function ChiffreAnime({ valeur, duree, cle }) {
  const texte = String(valeur ?? "");
  const estNombre = typeof valeur === "number" ? Number.isFinite(valeur) : /^-?\d+([.,]\d+)?$/.test(texte.trim());
  const cible = estNombre ? Number(texte.trim().replace(",", ".")) : 0;
  const v = useCompteur(cible, duree, cle);
  let affiche = texte;
  if (estNombre && v !== cible) {
    const decimales = (texte.split(/[.,]/)[1] || "").length;
    affiche = v.toFixed(decimales);
    if (texte.includes(",")) affiche = affiche.replace(".", ",");
  }
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{affiche}</span>;
}
