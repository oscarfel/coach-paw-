import { supabase } from "../supabaseClient";

export const totauxRecette = (items) => (items || []).reduce((t, it) => ({
  kcal: t.kcal + (Number(it.kcal) || 0), prot: t.prot + (Number(it.prot) || 0), gluc: t.gluc + (Number(it.gluc) || 0), lip: t.lip + (Number(it.lip) || 0),
}), { kcal: 0, prot: 0, gluc: 0, lip: 0 });

export const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

// Un ingrédient de recette = aliment pour 100 g (base) × grammes
export function ingredientDepuisBase(base, grams, nom) {
  const g = Number(grams) || 0, f = g / 100;
  const v = (k) => r1((Number(base?.[k]) || 0) * f);
  return { nom, grams: g, kcal: Math.round((Number(base?.kcal) || 0) * f), prot: v("prot"), gluc: v("gluc"), lip: v("lip"), fibres: v("fibres"),
    sucres: 0, sodium: (Number(base?.sodium) || 0) * f, potassium: (Number(base?.potassium) || 0) * f, calcium: (Number(base?.calcium) || 0) * f,
    fer: (Number(base?.fer) || 0) * f, magnesium: (Number(base?.magnesium) || 0) * f, vitamineD: (Number(base?.vitamineD) || 0) * f, base };
}

export async function rechercherAlimentsRecette(q, coachId) {
  const [coachRes, persoRes, ciqualRes] = await Promise.all([
    supabase.from("aliments_coach").select("*").eq("coach_id", coachId).ilike("nom", `%${q}%`).limit(8).then((r) => (r.error ? { data: [] } : r)),
    supabase.from("aliments_scannes").select("*").eq("profil_id", coachId).ilike("nom", `%${q}%`).limit(6).then((r) => (r.error ? { data: [] } : r)),
    supabase.from("aliments_ciqual").select("*").ilike("nom", `%${q}%`).limit(10).then((r) => (r.error ? { data: [] } : r)),
  ]);
  const parse = (a, source) => ({ nom: a.nom, source, portion: a.portion_g ? Math.round(a.portion_g) : null,
    base: { kcal: a.kcal || 0, prot: a.prot || 0, gluc: a.gluc || 0, lip: a.lip || 0, fibres: a.fibres || 0, sodium: a.sodium || 0, potassium: a.potassium || 0, calcium: a.calcium || 0, fer: a.fer || 0, magnesium: a.magnesium || 0, vitamineD: a.vitamine_d || 0 } });
  return [...(coachRes.data || []).map((a) => parse(a, "Mes aliments")), ...(persoRes.data || []).map((a) => parse(a, "Base perso")), ...(ciqualRes.data || []).map((a) => parse(a, "CIQUAL"))];
}

export async function chargerRecettesCoachPourMoi(profilId, coachId) {
  if (!profilId) return [];
  const { data } = await supabase.from("recettes").select("*").order("created_at", { ascending: false }).limit(100);
  return (data || []).filter((r) => r.envoyee !== false && (r.client_id === profilId || (!r.client_id && coachId && r.coach_id === coachId)));
}

// Anciennes recettes enregistrées seulement en texte (« Nom — 80g (298 kcal) ») :
// retrouve les aliments avec leurs macros. 1) la recette perso du même nom (créée en
// même temps depuis un repas, elle a le détail) ; 2) sinon, chaque ligne est cherchée
// dans les aliments (coach, perso, CIQUAL). Les lignes introuvables restent en texte.
export async function retrouverItemsRecette(recette, coachId) {
  const nettoyer = (it) => ({ ...ingredientDepuisBase(baseDepuisItem(it), it.grams, it.nom) });
  if (recette?.nom && coachId) {
    const { data } = await supabase.from("recettes_personnelles").select("items").eq("profil_id", coachId).eq("nom", recette.nom).limit(1);
    const items = data?.[0]?.items;
    if (Array.isArray(items) && items.length) return { items: items.map(nettoyer), restant: "" };
  }
  const lignes = String(recette?.ingredients || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const items = [], restant = [];
  for (const ligne of lignes) {
    const m = ligne.match(/^(.+?)\s*[—–-]\s*([\d.,]+)\s*g\b/i);
    if (!m) { restant.push(ligne); continue; }
    const nom = m[1].trim(), grams = parseFloat(m[2].replace(",", "."));
    let trouves = [];
    try { trouves = await rechercherAlimentsRecette(nom, coachId); } catch { trouves = []; }
    const exact = trouves.find((a) => a.nom.trim().toLowerCase() === nom.toLowerCase()) || trouves[0];
    if (exact && grams > 0) items.push(ingredientDepuisBase(exact.base, grams, nom));
    else restant.push(ligne);
  }
  return { items, restant: restant.join("\n") };
}

// Valeurs pour 100 g d'un ingrédient déjà calculé (kcal, macros pour ses grammes)
export function baseDepuisItem(it) {
  if (it.base) return it.base;
  const g = Number(it.grams) || 0;
  if (!(g > 0)) return { kcal: it.kcal || 0, prot: it.prot || 0, gluc: it.gluc || 0, lip: it.lip || 0 };
  const p = (k) => ((Number(it[k]) || 0) * 100) / g;
  return { kcal: p("kcal"), prot: p("prot"), gluc: p("gluc"), lip: p("lip"), fibres: p("fibres"), sodium: p("sodium"), potassium: p("potassium"), calcium: p("calcium"), fer: p("fer"), magnesium: p("magnesium"), vitamineD: p("vitamineD") };
}
