import { supabase } from "../supabaseClient";
import { JOURS_SEMAINE } from "./jours";

export const MEAL_DEFS = [
  { key: "petitDej", nom: "Petit-déjeuner", emoji: "🌅" },
  { key: "dejeuner", nom: "Déjeuner", emoji: "🍽️" },
  { key: "collation", nom: "Collation", emoji: "🍎" },
  { key: "diner", nom: "Dîner", emoji: "🌙" },
];

export const MACRO_MODES = [
  { key: "pourcentage", label: "Pourcentage (%)" },
  { key: "grammes", label: "Grammes" },
  { key: "poids", label: "Poids de corps" },
];

// Configuration macro par défaut pour un jour qui n'en a pas encore (nouveau jour, ou données
// pré-existantes migrées depuis l'ancien système global % / poids de corps).
export function configMacroParDefaut(planActuel) {
  return {
    macroMode: planActuel?.protParKg != null || planActuel?.lipParKg != null ? "poids" : "pourcentage",
    pctProt: planActuel?.pctProt ?? 30,
    pctGluc: planActuel?.pctGluc ?? 45,
    pctLip: planActuel?.pctLip ?? 25,
    gProt: planActuel?.prot ?? 0,
    gGluc: planActuel?.gluc ?? 0,
    gLip: planActuel?.lip ?? 0,
    protParKg: planActuel?.protParKg ?? 2,
    lipParKg: planActuel?.lipParKg ?? 1,
  };
}

// Calcule protéines/glucides/lipides (en grammes) pour un nombre de calories et une config macro
// (% / grammes / poids de corps) donnés. Utilisé à la fois dans l'éditeur (aperçu par jour) et
// côté client pour dériver les objectifs du jour à partir de "nutrition_par_jour".
export function calculerMacros(kcal, cfg, poidsActuel) {
  const k = parseInt(kcal) || 0;
  if (!cfg) return { prot: 0, gluc: 0, lip: 0 };
  if (cfg.macroMode === "poids") {
    const prot = Math.round((parseFloat(cfg.protParKg) || 0) * (poidsActuel || 0));
    const lip = Math.round((parseFloat(cfg.lipParKg) || 0) * (poidsActuel || 0));
    const gluc = Math.max(0, Math.round((k - prot * 4 - lip * 4) / 4));
    return { prot, gluc, lip };
  }
  if (cfg.macroMode === "grammes") {
    const total = (parseFloat(cfg.gProt) || 0) * 4 + (parseFloat(cfg.gGluc) || 0) * 4 + (parseFloat(cfg.gLip) || 0) * 9 || 1;
    const rProt = ((parseFloat(cfg.gProt) || 0) * 4) / total;
    const rGluc = ((parseFloat(cfg.gGluc) || 0) * 4) / total;
    const rLip = ((parseFloat(cfg.gLip) || 0) * 9) / total;
    return { prot: Math.round((k * rProt) / 4), gluc: Math.round((k * rGluc) / 4), lip: Math.round((k * rLip) / 9) };
  }
  const pctProt = parseFloat(cfg.pctProt) || 0, pctGluc = parseFloat(cfg.pctGluc) || 0, pctLip = parseFloat(cfg.pctLip) || 0;
  return {
    prot: Math.round((k * pctProt / 100) / 4),
    gluc: Math.round((k * pctGluc / 100) / 4),
    lip: Math.round((k * pctLip / 100) / 9),
  };
}

// Dossiers de recettes selon les calories totales
export const TRANCHES_KCAL = [
  { key: "tous", label: "Toutes", test: () => true, color: "#8CBEFF", flammes: 0 },
  { key: "500", label: "< 500", test: (k) => k < 500, color: "#3AD6A0", flammes: 1 },
  { key: "1000", label: "500–1000", test: (k) => k >= 500 && k < 1000, color: "#8CBEFF", flammes: 2 },
  { key: "1500", label: "1000–1500", test: (k) => k >= 1000 && k < 1500, color: "#F5B833", flammes: 3 },
  { key: "plus", label: "1500 +", test: (k) => k >= 1500, color: "#FF5D6C", flammes: 4 },
];

export const kcalRecette = (r) => (r.items || []).reduce((s, it) => s + (Number(it.kcal) || 0), 0);

// Ajoute un aliment (valeurs pour 100 g) à la base du coach, visible par tous ses clients
// Fibres et minéraux des repas déjà notés : si un aliment a été noté avant qu'on remplisse
// ses fibres / son potassium dans « Mes aliments », la ligne du repas gardait 0. À chaque
// chargement, on complète ces valeurs à partir de la fiche de l'aliment (même nom).
export const MICROS_REPAS = [["fibres", "fibres"], ["sodium", "sodium"], ["potassium", "potassium"], ["calcium", "calcium"], ["fer", "fer"], ["magnesium", "magnesium"], ["vitamineD", "vitamine_d"]];

export function nomBaseAliment(nom) {
  return String(nom || "").replace(/\s*\(\d+([.,]\d+)?\s*portions?\)\s*$/i, "").trim().toLowerCase();
}

export async function completerMicrosRepas(rows, coachId, profilId) {
  const aCompleter = (rows || []).filter((r) => Number(r.grammes) > 0 && MICROS_REPAS.some(([, col]) => !Number(r[col])));
  if (!aCompleter.length) return [];
  const sansErreur = (r) => (r.error ? { data: [] } : r);
  const [coachRes, persoRes] = await Promise.all([
    coachId ? supabase.from("aliments_coach").select("*").eq("coach_id", coachId).limit(3000).then(sansErreur) : Promise.resolve({ data: [] }),
    profilId ? supabase.from("aliments_scannes").select("*").eq("profil_id", profilId).limit(3000).then(sansErreur) : Promise.resolve({ data: [] }),
  ]);
  const index = new Map();
  // Les aliments du coach passent en dernier : ils l'emportent sur une fiche perso du même nom
  for (const a of [...(persoRes.data || []), ...(coachRes.data || [])]) index.set(nomBaseAliment(a.nom), a);
  const maj = [];
  for (const r of aCompleter) {
    const a = index.get(nomBaseAliment(r.aliment));
    if (!a) continue;
    const ratio = Number(r.grammes) / 100;
    const patch = {};
    for (const [, col] of MICROS_REPAS) {
      if (!Number(r[col]) && Number(a[col]) > 0) patch[col] = +(Number(a[col]) * ratio).toFixed(col === "vitamine_d" ? 6 : 4);
    }
    if (!Object.keys(patch).length) continue;
    const { error } = await supabase.from("repas").update(patch).eq("id", r.id);
    if (!error) maj.push({ id: r.id, patch });
  }
  return maj;
}

export const FACTEURS_ACTIVITE = [
  { key: "sedentaire", label: "Sédentaire", description: "Peu ou pas d'exercice, travail assis", valeur: 1.2 },
  { key: "leger", label: "Légèrement actif", description: "Sport léger 1-3 jours / semaine", valeur: 1.375 },
  { key: "modere", label: "Modérément actif", description: "Sport modéré 3-5 jours / semaine", valeur: 1.55 },
  { key: "actif", label: "Très actif", description: "Sport intense 6-7 jours / semaine", valeur: 1.725 },
  { key: "extreme", label: "Extrêmement actif", description: "Sport intense quotidien + travail physique", valeur: 1.9 },
];

// Objectifs nutritionnels d'un client pour une date donnée (même logique que côté client :
// réglage du jour « nutrition_par_jour » prioritaire, sinon kcal par jour / % ou poids de corps).
export function objectifsNutritionClientPourDate(client, dateIso) {
  const jour = JOURS_SEMAINE[(new Date(`${String(dateIso).slice(0, 10)}T12:00:00`).getDay() + 6) % 7];
  let nutritionParJour = {}, kcalParJour = {};
  try { nutritionParJour = client?.nutrition_par_jour ? JSON.parse(client.nutrition_par_jour) : {}; } catch { /* ignoré */ }
  try { kcalParJour = client?.objectifs_kcal_par_jour ? JSON.parse(client.objectifs_kcal_par_jour) : {}; } catch { /* ignoré */ }
  const poids = client?.poids_actuel || 0;
  const cfg = nutritionParJour?.[jour];
  if (cfg) {
    const m = calculerMacros(cfg.kcal, cfg, poids);
    return { kcal: parseInt(cfg.kcal) || 0, ...m };
  }
  const kcal = kcalParJour[jour] ?? client?.objectif_calories ?? 2400;
  const pctProt = client?.pct_prot || 30, pctGluc = client?.pct_gluc || 45, pctLip = client?.pct_lip || 25;
  const protParKg = client?.prot_par_kg ?? null, lipParKg = client?.lip_par_kg ?? null;
  const parPoids = protParKg != null || lipParKg != null;
  const prot = parPoids ? Math.round((protParKg || 0) * poids) : Math.round((kcal * pctProt / 100) / 4);
  const lip = parPoids ? Math.round((lipParKg || 0) * poids) : Math.round((kcal * pctLip / 100) / 9);
  const gluc = parPoids ? Math.max(0, Math.round((kcal - prot * 4 - lip * 4) / 4)) : Math.round((kcal * pctGluc / 100) / 4);
  return { kcal, prot, gluc, lip };
}
