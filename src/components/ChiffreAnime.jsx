import { useCompteur } from "../lib/animations";

// Affiche un nombre qui monte jusqu'à sa valeur. Garde le format d'origine
// (mêmes décimales, virgule ou point) ; si ce n'est pas un nombre, l'affiche tel quel.
export function ChiffreAnime({ valeur, duree }) {
  const texte = String(valeur ?? "");
  const estNombre = typeof valeur === "number" ? Number.isFinite(valeur) : /^-?\d+([.,]\d+)?$/.test(texte.trim());
  const cible = estNombre ? Number(texte.trim().replace(",", ".")) : 0;
  const v = useCompteur(cible, duree);
  if (!estNombre || v === cible) return texte;
  const decimales = (texte.split(/[.,]/)[1] || "").length;
  const affiche = v.toFixed(decimales);
  return texte.includes(",") ? affiche.replace(".", ",") : affiche;
}
