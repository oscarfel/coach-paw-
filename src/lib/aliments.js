import { supabase } from "../supabaseClient";

// Classement des aliments du coach : Protéines / Glucides / Lipides
export const CATEGORIES_ALIMENT = [
  { key: "proteines", label: "Protéines", emoji: "🥩", color: "#7FA0FF" },
  { key: "glucides", label: "Glucides", emoji: "🍚", color: "#F5C542" },
  { key: "lipides", label: "Lipides", emoji: "🥑", color: "#F28C38" },
  { key: "legumes", label: "Légumes", emoji: "🥦", color: "#3AD6A0" },
];

export function categorieSuggeree(a) {
  const p = (Number(a?.prot) || 0) * 4, g = (Number(a?.gluc) || 0) * 4, l = (Number(a?.lip) || 0) * 9;
  if (!p && !g && !l) return "glucides";
  // très peu calorique, peu de protéines et de gras : très probablement un légume
  const kcal = Number(a?.kcal) || p + g + l;
  if (kcal > 0 && kcal <= 50 && (Number(a?.prot) || 0) < 4 && (Number(a?.lip) || 0) < 1.5) return "legumes";
  return p >= g && p >= l ? "proteines" : g >= l ? "glucides" : "lipides";
}

export const categorieAliment = (a) => (CATEGORIES_ALIMENT.some((c) => c.key === a?.categorie) ? a.categorie : categorieSuggeree(a));

// Supprime un aliment perso (table aliments_scannes). Renvoie { ok, message }.
export async function supprimerAlimentPerso(id) {
  const { data, error } = await supabase.from("aliments_scannes").delete().eq("id", id).select("id");
  if (error) { console.error(error); return { ok: false, message: "Erreur suppression : " + (error.message || error.code) }; }
  if (!data || !data.length) return { ok: false, message: "Suppression refusée : lance le script SQL « aliments perso » dans Supabase" };
  return { ok: true };
}

export async function ajouterAlimentAuCoach(coachId, a, categorie) {
  const { data: deja } = await supabase.from("aliments_coach").select("id").eq("coach_id", coachId).ilike("nom", a.nom).limit(1);
  if (deja && deja.length) return { ok: false, message: `« ${a.nom} » est déjà dans tes aliments` };
  const base = { coach_id: coachId, nom: a.nom, kcal: Math.round(Number(a.kcal) || 0), prot: Number(a.prot) || 0, gluc: Number(a.gluc) || 0, lip: Number(a.lip) || 0, fibres: Number(a.fibres) || 0, sucres: Number(a.sucres) || 0 };
  const complet = { ...base, categorie, sodium: Number(a.sodium) || 0, potassium: Number(a.potassium) || 0, calcium: Number(a.calcium) || 0, fer: Number(a.fer) || 0, magnesium: Number(a.magnesium) || 0, vitamine_d: Number(a.vitamineD ?? a.vitamine_d) || 0 };
  let { error } = await supabase.from("aliments_coach").insert(complet);
  if (error && /column|schema cache/i.test(error.message || "")) ({ error } = await supabase.from("aliments_coach").insert(base)); // script SQL pas encore lancé
  if (error) { console.error(error); return { ok: false, message: "Erreur ajout à tes aliments" }; }
  return { ok: true };
}
