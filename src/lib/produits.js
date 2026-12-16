import { supabase } from "../supabaseClient";

// Recherche de produits (Open Food Facts + base perso), partagée par Nutrition et les recettes.
// Toutes les valeurs sont pour 100 g.

const CHAMPS = "product_name,product_name_fr,generic_name,brands,nutriments,serving_quantity";

function depuisOpenFoodFacts(p) {
  const n = p.nutriments || {};
  return {
    nom: p.product_name || p.product_name_fr || p.generic_name || "Produit scanné",
    source: p.brands || "Open Food Facts",
    kcal: n["energy-kcal_100g"] != null ? n["energy-kcal_100g"] : Math.round((n["energy_100g"] || 0) / 4.184),
    prot: n["proteins_100g"] || 0, gluc: n["carbohydrates_100g"] || 0, lip: n["fat_100g"] || 0,
    fibres: n["fiber_100g"] || 0, sucres: n["sugars_100g"] || 0, sodium: n["sodium_100g"] || 0,
    potassium: n["potassium_100g"] || 0, calcium: n["calcium_100g"] || 0, fer: n["iron_100g"] || 0,
    magnesium: n["magnesium_100g"] || 0, vitamineD: n["vitamin-d_100g"] || 0,
    poidsPortionSuggere: p.serving_quantity ? Math.round(p.serving_quantity) : null,
  };
}

export const nettoyerCode = (codeBarre) => String(codeBarre).replace(/\D/g, "") || String(codeBarre);

// Produit correspondant à un code-barres, ou null s'il est inconnu.
// 1) déjà scanné par cette personne ; 2) Open Food Facts (et on le garde dans sa base perso,
// sauf garder: false).
export async function produitParCodeBarres(codeBarre, profilId, { garder = true } = {}) {
  const code = nettoyerCode(codeBarre);
  if (profilId) {
    const { data } = await supabase.from("aliments_scannes").select("*").eq("profil_id", profilId).eq("code_barre", code).limit(1);
    const a = data && data[0];
    if (a) {
      return { nom: a.nom, source: "Mes aliments", kcal: a.kcal || 0, prot: a.prot || 0, gluc: a.gluc || 0, lip: a.lip || 0, fibres: a.fibres || 0, sucres: a.sucres || 0, sodium: a.sodium || 0, potassium: a.potassium || 0, calcium: a.calcium || 0, fer: a.fer || 0, magnesium: a.magnesium || 0, vitamineD: a.vitamine_d || 0 };
    }
  }
  // Variantes UPC-A (12 chiffres) / EAN-13 (13 chiffres)
  const variantes = [code];
  if (code.length === 12) variantes.push("0" + code);
  if ((code.length === 13 || code.length === 14) && code.startsWith("0")) variantes.push(code.slice(1));
  let p = null;
  for (const v of variantes) {
    try {
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${v}.json?fields=${CHAMPS}`);
      const data = await res.json();
      if (data.status === 1 && data.product && (data.product.product_name || data.product.product_name_fr || data.product.nutriments)) { p = data.product; break; }
    } catch { /* variante suivante */ }
  }
  if (!p) return null;
  const trouve = depuisOpenFoodFacts(p);
  if (profilId && garder) {
    supabase.from("aliments_scannes").upsert({
      profil_id: profilId, code_barre: code, nom: trouve.nom,
      kcal: trouve.kcal, prot: trouve.prot, gluc: trouve.gluc, lip: trouve.lip,
      fibres: trouve.fibres, sucres: trouve.sucres, sodium: trouve.sodium,
      potassium: trouve.potassium, calcium: trouve.calcium, fer: trouve.fer,
      magnesium: trouve.magnesium, vitamine_d: trouve.vitamineD,
    }, { onConflict: "profil_id,code_barre" }).then(({ error }) => {
      if (error) console.error("Erreur sauvegarde aliment scanné:", error);
    });
  }
  return trouve;
}

// Recherche par nom dans Open Food Facts (produits du commerce)
export async function rechercherProduits(texte) {
  try {
    const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(texte)}&search_simple=1&action=process&json=1&page_size=20&lc=fr`);
    const j = await r.json();
    return (j.products || [])
      .filter((p) => p.product_name && p.nutriments && (p.nutriments["energy-kcal_100g"] != null || p.nutriments["energy_100g"] != null))
      .map(depuisOpenFoodFacts);
  } catch { return []; }
}
