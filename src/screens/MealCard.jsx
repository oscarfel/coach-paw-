import { Check, ChevronDown, ChevronRight, ClipboardList, Download, Edit3, Flame, LayoutDashboard, MoreVertical, Plus, ScanLine, Trash2, X, ChefHat } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ScannerCodeBarres } from "../components/ScannerCodeBarres";
import { FeuilleBas, OptionFeuille } from "../components/feuilles";
import { Card, SectionHead, SqueletteListe } from "../components/ui";
import { CATEGORIES_ALIMENT, ajouterAlimentAuCoach, categorieSuggeree, supprimerAlimentPerso } from "../lib/aliments";
import { todayIso } from "../lib/dates";
import { TRANCHES_KCAL, kcalRecette, nomBaseAliment } from "../lib/nutrition";
import { chargerRecettesCoachPourMoi, totauxRecette, TYPES_RECETTE, typeRecette, typeRecetteDepuisRepas } from "../lib/recettes";
import { C, FONT_MONO } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { ICONE_LIGNE } from "../lib/styles";
import { demanderConfirmation } from "../lib/confirmation";

export function MealCard({ meal, items, onAdd, onRemove, onUpdate, fireToast, profilId, isCoach = false, coachIdAliments = null }) {
  const [showScanner, setShowScanner] = useState(false);
  const [aPartager, setAPartager] = useState(null); // aliment perso à ajouter aux aliments du coach
  const [ajoutesCoach, setAjoutesCoach] = useState([]);
  const partager = async (categorie) => {
    const a = aPartager;
    setAPartager(null);
    const res = await ajouterAlimentAuCoach(coachIdAliments, a, categorie);
    if (!res.ok) { fireToast(res.message); if (/déjà/.test(res.message)) setAjoutesCoach((p) => [...p, a.nom.toLowerCase()]); return; }
    setAjoutesCoach((p) => [...p, a.nom.toLowerCase()]);
    if (a.idPerso) await supprimerAlimentPerso(a.idPerso); // déplacé : plus de doublon dans « Mes aliments »
    fireToast(`« ${a.nom} » déplacé dans les aliments du coach · visible par tes clients`, "green");
  };
  const [confirmSupprPerso, setConfirmSupprPerso] = useState(null);
  const supprimerPerso = async (r) => {
    if (confirmSupprPerso !== r.idPerso) { setConfirmSupprPerso(r.idPerso); return; }
    setConfirmSupprPerso(null);
    const res = await supprimerAlimentPerso(r.idPerso);
    if (!res.ok) { fireToast(res.message); return; }
    setSearchResults((liste) => liste.filter((x) => x.idPerso !== r.idPerso));
    fireToast(`« ${r.nom} » supprimé de tes aliments`, "green");
  };
  const [editingNomAliment, setEditingNomAliment] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editGrams, setEditGrams] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showSaveRecette, setShowSaveRecette] = useState(false);
  const [nomRecette, setNomRecette] = useState("");
  const [savingRecette, setSavingRecette] = useState(false);
  const [ajouterAuxBrouillons, setAjouterAuxBrouillons] = useState(false);
  const [showUseRecette, setShowUseRecette] = useState(false);
  const [mesRecettes, setMesRecettes] = useState([]);
  const [recettesCoach, setRecettesCoach] = useState([]);
  const [loadingRecettes, setLoadingRecettes] = useState(false);
  const [trancheKcal, setTrancheKcal] = useState("tous");

  const enregistrerCommeRecette = async () => {
    if (!nomRecette.trim() || !profilId) return;
    setSavingRecette(true);
    try {
      const { error } = await supabase.from("recettes_personnelles").insert({
        profil_id: profilId,
        nom: nomRecette,
        type_repas: meal.key,
        items: items.map((it) => ({
          nom: it.nom, grams: it.grams, kcal: it.kcal, prot: it.prot, gluc: it.gluc, lip: it.lip,
          fibres: it.fibres || 0, sucres: it.sucres || 0, sodium: it.sodium || 0,
          potassium: it.potassium || 0, calcium: it.calcium || 0, fer: it.fer || 0,
          magnesium: it.magnesium || 0, vitamineD: it.vitamineD || 0,
        })),
      });
      if (error) throw error;

      // Optionnel (coach uniquement) : ajoute aussi la recette à ses brouillons, pour
      // pouvoir la préparer et l'envoyer plus tard à un client sans tout retaper.
      if (isCoach && ajouterAuxBrouillons) {
        const totalKcal = items.reduce((s, it) => s + it.kcal, 0);
        const ingredientsTexte = items.map((it) => `${it.nom} — ${it.grams}g (${it.kcal} kcal)`).join("\n");
        const brouillon = {
          coach_id: profilId,
          client_id: null,
          nom: nomRecette,
          description: `${meal.nom} · ${totalKcal} kcal au total`,
          ingredients: ingredientsTexte,
          instructions: "",
          envoyee: false, // atterrit dans le dossier "Brouillons" du coach, à envoyer plus tard
          type_repas: typeRecetteDepuisRepas(meal.key),
          // détail des aliments : la recette garde ses calories et macros
          items: items.map((it) => ({ nom: it.nom, grams: it.grams, kcal: it.kcal, prot: it.prot, gluc: it.gluc, lip: it.lip, fibres: it.fibres || 0, sucres: it.sucres || 0, sodium: it.sodium || 0, potassium: it.potassium || 0, calcium: it.calcium || 0, fer: it.fer || 0, magnesium: it.magnesium || 0, vitamineD: it.vitamineD || 0 })),
        };
        const res = await supabase.from("recettes").insert(brouillon);
        if (res.error && /items|column|schema cache/i.test(res.error.message || "")) {
          const { items: _i, type_repas: _t, ...simple } = brouillon; // colonnes pas encore créées
          await supabase.from("recettes").insert(simple);
        }
      }

      fireToast("Recette enregistrée", "green");
      setShowSaveRecette(false);
      setNomRecette("");
      setAjouterAuxBrouillons(false);
    } catch (err) {
      console.error("Erreur enregistrement recette:", err);
      fireToast("Erreur lors de l'enregistrement");
    } finally {
      setSavingRecette(false);
    }
  };

  const ouvrirMesRecettes = async () => {
    setShowUseRecette(true);
    setLoadingRecettes(true);
    try {
      // On ne filtre plus par type de repas : une recette enregistrée depuis le petit-déjeuner
      // doit pouvoir être réutilisée dans n'importe quel repas (déjeuner, collation...).
      const { data, error } = await supabase
        .from("recettes_personnelles")
        .select("*")
        .eq("profil_id", profilId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setMesRecettes(data || []);
      const duCoach = await chargerRecettesCoachPourMoi(profilId, coachIdAliments).catch(() => []);
      // Recettes du coach : celles faites pour ce moment de la journée d'abord
      const typeIci = typeRecetteDepuisRepas(meal.key);
      const rang = (r) => (typeRecette(r) === typeIci ? 0 : typeRecette(r) ? 2 : 1);
      setRecettesCoach(duCoach.filter((r) => Array.isArray(r.items) && r.items.length).sort((x, y) => rang(x) - rang(y)));
    } catch (err) {
      console.error("Erreur chargement recettes:", err);
    } finally {
      setLoadingRecettes(false);
    }
  };

  const utiliserRecette = (recette) => {
    for (const { base, ...it } of recette.items) onAdd(meal.key, { ...it, id: Date.now() + Math.random() });
    fireToast(`"${recette.nom}" ajoutée`, "green");
    setShowUseRecette(false);
  };

  const supprimerRecette = async (id) => {
    if (!(await demanderConfirmation("Supprimer cette recette ?"))) return;
    await supabase.from("recettes_personnelles").delete().eq("id", id);
    setMesRecettes((prev) => prev.filter((r) => r.id !== id));
  };
  const [copiantHier, setCopiantHier] = useState(false);
  const [showCopieModal, setShowCopieModal] = useState(false);
  const [dateACopier, setDateACopier] = useState(() => {
    const hier = new Date();
    hier.setDate(hier.getDate() - 1);
    return hier.toISOString().slice(0, 10);
  });

  const copierDepuisDate = async () => {
    if (!profilId) return;
    setCopiantHier(true);
    try {
      const { data, error } = await supabase
        .from("repas")
        .select("*")
        .eq("profil_id", profilId)
        .eq("type_repas", meal.key)
        .eq("date", dateACopier);
      if (error) throw error;
      if (!data || data.length === 0) {
        fireToast("Aucun repas trouvé à cette date pour ce moment de la journée");
        return;
      }
      for (const row of data) {
        onAdd(meal.key, {
          nom: row.aliment,
          grams: row.grammes,
          kcal: row.kcal,
          prot: row.prot,
          gluc: row.gluc,
          lip: row.lip,
          fibres: row.fibres || 0,
          sucres: row.sucres || 0,
          sodium: row.sodium || 0,
          potassium: row.potassium || 0,
          calcium: row.calcium || 0,
          fer: row.fer || 0,
          magnesium: row.magnesium || 0,
          vitamineD: row.vitamine_d || 0,
        });
      }
      fireToast(`${data.length} aliment(s) copié(s)`, "green");
      setShowCopieModal(false);
    } catch (err) {
      console.error("Erreur copie repas:", err);
      fireToast("Erreur lors de la copie");
    } finally {
      setCopiantHier(false);
    }
  };

  const handleScan = async (barcode) => {
    setShowScanner(false);
    setSearching(true);
    try {
      const code = String(barcode).replace(/\D/g, "") || String(barcode);
      // 1) Déjà scanné (ou saisi à la main avec ce code) par ce client : instantané, hors ligne côté OFF
      if (profilId) {
        const { data: perso } = await supabase.from("aliments_scannes").select("*").eq("profil_id", profilId).eq("code_barre", code).limit(1);
        const a = perso && perso[0];
        if (a) {
          setSelectedFood({ nom: a.nom, source: "Mes aliments", kcal: a.kcal || 0, prot: a.prot || 0, gluc: a.gluc || 0, lip: a.lip || 0, fibres: a.fibres || 0, sucres: a.sucres || 0, sodium: a.sodium || 0, potassium: a.potassium || 0, calcium: a.calcium || 0, fer: a.fer || 0, magnesium: a.magnesium || 0, vitamineD: a.vitamine_d || 0 });
          setSearchQuery(a.nom);
          fireToast("Produit trouvé", "green");
          return;
        }
      }
      // 2) Open Food Facts, en essayant les variantes UPC-A (12 chiffres) / EAN-13 (13 chiffres)
      const variantes = [code];
      if (code.length === 12) variantes.push("0" + code);
      if (code.length === 13 && code.startsWith("0")) variantes.push(code.slice(1));
      if (code.length === 14 && code.startsWith("0")) variantes.push(code.slice(1));
      let p = null;
      for (const v of variantes) {
        try {
          const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${v}.json?fields=product_name,product_name_fr,generic_name,brands,nutriments,serving_quantity`);
          const data = await res.json();
          if (data.status === 1 && data.product && (data.product.product_name || data.product.product_name_fr || data.product.nutriments)) { p = data.product; break; }
        } catch { /* variante suivante */ }
      }
      if (!p) {
        // 3) Inconnu : on ouvre la saisie manuelle ; l'aliment sera mémorisé avec ce code
        setCodeBarreEnAttente(code);
        setManualMode(true);
        fireToast("Produit inconnu : saisis ses valeurs une fois, il sera reconnu au prochain scan");
        return;
      }
      if (!p.product_name && p.product_name_fr) p.product_name = p.product_name_fr;
      if (!p.product_name && p.generic_name) p.product_name = p.generic_name;
      const n = p.nutriments || {};
      const found = {
        nom: p.product_name || "Produit scanné",
        source: p.brands || "Open Food Facts",
        kcal: n["energy-kcal_100g"] != null ? n["energy-kcal_100g"] : Math.round((n["energy_100g"] || 0) / 4.184),
        prot: n["proteins_100g"] || 0,
        gluc: n["carbohydrates_100g"] || 0,
        lip: n["fat_100g"] || 0,
        fibres: n["fiber_100g"] || 0,
        sucres: n["sugars_100g"] || 0,
        sodium: n["sodium_100g"] || 0,
        potassium: n["potassium_100g"] || 0,
        calcium: n["calcium_100g"] || 0,
        fer: n["iron_100g"] || 0,
        magnesium: n["magnesium_100g"] || 0,
        vitamineD: n["vitamin-d_100g"] || 0,
        poidsPortionSuggere: p.serving_quantity ? Math.round(p.serving_quantity) : null,
      };
      setSelectedFood(found);
      setSearchQuery(found.nom);
      if (found.poidsPortionSuggere) setPoidsPortion(String(found.poidsPortionSuggere));
      fireToast("Produit trouvé", "green");

      // Sauvegarde ce produit dans ta base personnelle pour le retrouver facilement au clavier la prochaine fois
      if (profilId) {
        supabase.from("aliments_scannes").upsert({
          profil_id: profilId,
          code_barre: code,
          nom: found.nom,
          kcal: found.kcal, prot: found.prot, gluc: found.gluc, lip: found.lip,
          fibres: found.fibres, sucres: found.sucres, sodium: found.sodium,
          potassium: found.potassium, calcium: found.calcium, fer: found.fer,
          magnesium: found.magnesium, vitamine_d: found.vitamineD,
        }, { onConflict: "profil_id,code_barre" }).then(({ error }) => {
          if (error) console.error("Erreur sauvegarde aliment scanné:", error);
        });
      }
    } catch (err) {
      console.error("Erreur scan code-barres:", err);
      fireToast("Erreur lors de la recherche du produit");
    } finally {
      setSearching(false);
    }
  };
  const [grams, setGrams] = useState("");
  const [modeQuantite, setModeQuantite] = useState("grammes");
  const [nbPortions, setNbPortions] = useState("");
  const [poidsPortion, setPoidsPortion] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedFood, setSelectedFood] = useState(null);
  const [manualMode, setManualMode] = useState(false);
  const [codeBarreEnAttente, setCodeBarreEnAttente] = useState(null);
  const [manualNom, setManualNom] = useState("");
  const [manualGrams, setManualGrams] = useState("");
  const [manualKcal, setManualKcal] = useState("");
  const [manualProt, setManualProt] = useState("");
  const [manualGluc, setManualGluc] = useState("");
  const [manualLip, setManualLip] = useState("");
  const [manualFibres, setManualFibres] = useState("");
  const [manualPotassium, setManualPotassium] = useState("");
  const [manualPlus, setManualPlus] = useState(false);
  const searchTimeoutRef = useRef(null);

  const totalKcal = items.reduce((a, i) => a + i.kcal, 0);
  const [showDetailRepas, setShowDetailRepas] = useState(false);
  const totalProt = items.reduce((a, i) => a + (parseFloat(i.prot) || 0), 0);
  const totalGluc = items.reduce((a, i) => a + (parseFloat(i.gluc) || 0), 0);
  const totalLip = items.reduce((a, i) => a + (parseFloat(i.lip) || 0), 0);
  const fmt1 = (n) => (Math.round(n * 10) / 10).toString().replace(".", ",");

  useEffect(() => {
    if (searchQuery.trim().length < 2 || selectedFood) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const [mesAlimentsRes, alimentsCoachRes, ciqualRes, offRes] = await Promise.all([
          profilId ? supabase.from("aliments_scannes").select("*").eq("profil_id", profilId).ilike("nom", `%${searchQuery}%`).limit(6) : Promise.resolve({ data: [] }),
          // Aliments créés par le coach (Alimentation > Mes aliments) : visibles par lui et ses clients
          coachIdAliments
            ? supabase.from("aliments_coach").select("*").eq("coach_id", coachIdAliments).ilike("nom", `%${searchQuery}%`).limit(10).then((r) => (r.error ? { data: [] } : r))
            : Promise.resolve({ data: [] }),
          supabase.from("aliments_ciqual").select("*").ilike("nom", `%${searchQuery}%`).limit(10),
          fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(searchQuery)}&search_simple=1&action=process&json=1&page_size=20&lc=fr`).then((r) => r.json()).catch(() => ({ products: [] })),
        ]);

        const mesAlimentsParsed = (mesAlimentsRes.data || []).map((a) => ({
          idPerso: a.id,
          nom: a.nom,
          source: "Mes aliments",
          kcal: a.kcal || 0,
          prot: a.prot || 0,
          gluc: a.gluc || 0,
          lip: a.lip || 0,
          fibres: a.fibres || 0,
          sucres: a.sucres || 0,
          sodium: a.sodium || 0,
          potassium: a.potassium || 0,
          calcium: a.calcium || 0,
          fer: a.fer || 0,
          magnesium: a.magnesium || 0,
          vitamineD: a.vitamine_d || 0,
        }));

        const alimentsCoachParsed = (alimentsCoachRes.data || []).map((a) => ({
          nom: a.nom,
          source: "Aliments du coach",
          kcal: a.kcal || 0,
          prot: a.prot || 0,
          gluc: a.gluc || 0,
          lip: a.lip || 0,
          fibres: a.fibres || 0,
          sucres: a.sucres || 0,
          sodium: a.sodium || 0, potassium: a.potassium || 0, calcium: a.calcium || 0, fer: a.fer || 0, magnesium: a.magnesium || 0, vitamineD: a.vitamine_d || 0,
          poidsPortionSuggere: a.portion_g ? Math.round(a.portion_g) : null,
        }));

        const ciqualParsed = (ciqualRes.data || []).map((a) => ({
          nom: a.nom,
          source: "CIQUAL",
          kcal: a.kcal || 0,
          prot: a.prot || 0,
          gluc: a.gluc || 0,
          lip: a.lip || 0,
          fibres: a.fibres || 0,
          sucres: a.sucres || 0,
          sodium: a.sodium || 0,
          potassium: a.potassium || 0,
          calcium: a.calcium || 0,
          fer: a.fer || 0,
          magnesium: a.magnesium || 0,
          vitamineD: a.vitamine_d || 0,
        }));

        const offParsed = (offRes.products || [])
          .filter((p) => p.product_name && p.nutriments && (p.nutriments["energy-kcal_100g"] != null || p.nutriments["energy_100g"] != null))
          .map((p) => ({
            nom: p.product_name,
            source: p.brands || "Open Food Facts",
            kcal: p.nutriments["energy-kcal_100g"] != null ? p.nutriments["energy-kcal_100g"] : Math.round((p.nutriments["energy_100g"] || 0) / 4.184),
            prot: p.nutriments["proteins_100g"] || 0,
            gluc: p.nutriments["carbohydrates_100g"] || 0,
            lip: p.nutriments["fat_100g"] || 0,
            fibres: p.nutriments["fiber_100g"] || 0,
            sucres: p.nutriments["sugars_100g"] || 0,
            sodium: p.nutriments["sodium_100g"] || 0,
            potassium: p.nutriments["potassium_100g"] || 0,
            calcium: p.nutriments["calcium_100g"] || 0,
            fer: p.nutriments["iron_100g"] || 0,
            magnesium: p.nutriments["magnesium_100g"] || 0,
            vitamineD: p.nutriments["vitamin-d_100g"] || 0,
            poidsPortionSuggere: p.serving_quantity ? Math.round(p.serving_quantity) : null,
          }));

        // Mes aliments (déjà scannés) en premier, puis ceux du coach, puis CIQUAL (référence officielle), puis Open Food Facts
        const nomsCoach = new Set(alimentsCoachParsed.map((a) => nomBaseAliment(a.nom)));
        const persoUtiles = mesAlimentsParsed.filter((a) => !nomsCoach.has(nomBaseAliment(a.nom)));
        setSearchResults([...persoUtiles, ...alimentsCoachParsed, ...ciqualParsed, ...offParsed]);
      } catch (err) {
        console.error("Erreur recherche aliment:", err);
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => { if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current); };
  }, [searchQuery, selectedFood]);

  const add = () => {
    const f = selectedFood;
    const g = modeQuantite === "portion" ? parseFloat(nbPortions) * parseFloat(poidsPortion) : parseFloat(grams);
    if (!f || !g) return;
    const ratio = g / 100;
    onAdd(meal.key, {
      id: Date.now(),
      nom: modeQuantite === "portion" ? `${f.nom} (${nbPortions} portion${parseFloat(nbPortions) > 1 ? "s" : ""})` : f.nom,
      grams: g,
      kcal: Math.round(f.kcal * ratio),
      prot: +(f.prot * ratio).toFixed(1),
      gluc: +(f.gluc * ratio).toFixed(1),
      lip: +(f.lip * ratio).toFixed(1),
      fibres: +((f.fibres || 0) * ratio).toFixed(2),
      sucres: +((f.sucres || 0) * ratio).toFixed(2),
      sodium: +((f.sodium || 0) * ratio).toFixed(4),
      potassium: +((f.potassium || 0) * ratio).toFixed(4),
      calcium: +((f.calcium || 0) * ratio).toFixed(4),
      fer: +((f.fer || 0) * ratio).toFixed(4),
      magnesium: +((f.magnesium || 0) * ratio).toFixed(4),
      vitamineD: +((f.vitamineD || 0) * ratio).toFixed(6),
    });
    setGrams("");
    setNbPortions("");
    setPoidsPortion("");
    setSelectedFood(null);
    setSearchQuery("");
    setShowAddForm(false);
  };

  const addManual = () => {
    const nom = manualNom.trim();
    const prot = parseFloat(manualProt) || 0;
    const gluc = parseFloat(manualGluc) || 0;
    const lip = parseFloat(manualLip) || 0;
    let kcal = parseFloat(manualKcal) || 0;
    if (!kcal && (prot || gluc || lip)) {
      kcal = prot * 4 + gluc * 4 + lip * 9;
    }
    if (!nom || (!kcal && !prot && !gluc && !lip)) return;
    const grams = parseFloat(manualGrams) || 0;
    const fibres = parseFloat(String(manualFibres).replace(",", ".")) || 0;
    const potassium = (parseFloat(String(manualPotassium).replace(",", ".")) || 0) / 1000; // mg -> g
    onAdd(meal.key, {
      id: Date.now(),
      nom,
      grams,
      kcal: Math.round(kcal),
      prot: +prot.toFixed(1),
      gluc: +gluc.toFixed(1),
      lip: +lip.toFixed(1),
      fibres: +fibres.toFixed(1), sucres: 0, sodium: 0, potassium, calcium: 0, fer: 0, magnesium: 0, vitamineD: 0,
    });

    // Enregistre cet aliment dans la base personnelle pour le retrouver facilement la prochaine fois
    if (profilId) {
      const ratio = grams > 0 ? 100 / grams : 1; // ramène à une valeur pour 100g
      supabase.from("aliments_scannes").insert({
        profil_id: profilId,
        code_barre: codeBarreEnAttente || null,
        nom,
        kcal: Math.round(kcal * ratio),
        prot: +(prot * ratio).toFixed(1),
        gluc: +(gluc * ratio).toFixed(1),
        lip: +(lip * ratio).toFixed(1),
        ...(fibres ? { fibres: +(fibres * ratio).toFixed(1) } : {}),
        ...(potassium ? { potassium: +(potassium * ratio).toFixed(4) } : {}),
      }).then(({ error }) => {
        if (error) console.error("Erreur sauvegarde aliment manuel:", error);
      });
    }

    setManualNom(""); setManualGrams(""); setManualKcal(""); setManualProt(""); setManualGluc(""); setManualLip(""); setManualFibres(""); setManualPotassium(""); setManualPlus(false);
    setCodeBarreEnAttente(null);
    setManualMode(false);
    setShowAddForm(false);
  };

  return (
    <Card style={{ padding: 0 }}>
      <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 14 }}>
        <div onClick={() => setShowDetailRepas(true)} style={{ flex: 1, display: "flex", justifyContent: "space-between", alignItems: "center", textAlign: "left", cursor: "pointer" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 42, height: 42, borderRadius: 14, background: C.blueSoft, border: `1px solid ${C.blueBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21, flexShrink: 0 }}>{meal.emoji}</div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, color: C.text }}>{meal.nom}</div>
              <div style={{ fontSize: 13, color: C.textMuted, marginTop: 1 }}>{items.length} aliment{items.length > 1 ? "s" : ""}</div>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontSize: 20, fontWeight: 800, color: C.text }}>{totalKcal}</span>
            <span style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 600 }}> kcal</span>
            <ChevronRight size={16} color={C.textDim} style={{ marginLeft: 4, verticalAlign: "middle" }} />
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <div style={{ position: "relative" }}>
            <button onClick={() => setShowMenu(!showMenu)} style={{ background: "transparent", border: "none", color: C.textMuted, padding: 6 }}>
              <MoreVertical size={18} />
            </button>
            {showMenu && (
              <>
                <div style={{ position: "fixed", inset: 0, zIndex: 40 }} onClick={() => setShowMenu(false)} />
                <div style={{ position: "absolute", top: 32, right: 0, background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 12, padding: 6, minWidth: 240, zIndex: 50, boxShadow: "0 8px 24px rgba(10,30,70,0.35)" }}>
                  <button
                    onClick={() => { setShowMenu(false); setShowCopieModal(true); }}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: C.text, padding: "9px 10px", borderRadius: 8, fontSize: 13, fontWeight: 600, textAlign: "left" }}
                  >
                    <Download size={15} color={C.blue} /> Copier un repas d'un autre jour
                  </button>
                  <button
                    onClick={() => { setShowMenu(false); setShowSaveRecette(true); }}
                    disabled={items.length === 0}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: items.length === 0 ? C.textDim : C.text, padding: "9px 10px", borderRadius: 8, fontSize: 13, fontWeight: 600, textAlign: "left" }}
                  >
                    <ClipboardList size={15} color={C.blue} /> Enregistrer comme recette
                  </button>
                  <button
                    onClick={() => { setShowMenu(false); ouvrirMesRecettes(); }}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: C.text, padding: "9px 10px", borderRadius: 8, fontSize: 13, fontWeight: 600, textAlign: "left" }}
                  >
                    <Plus size={15} color={C.blue} /> Ajouter une recette
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {(
        <div style={{ padding: "0 14px 14px", display: "flex", flexDirection: "column", gap: 9 }}>
          {items.map((it) => (
            <div
              key={it.id}
              onClick={() => { setEditingItem(it); setEditGrams(String(it.grams)); }}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: "11px 12px 11px 14px", cursor: "pointer" }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 14.5, color: C.text, fontWeight: 600, lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.nom}</div>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 10px", marginTop: 3, fontSize: 12 }}>
                  <span style={{ color: C.textMuted, fontWeight: 600 }}>{it.grams} g</span>
                  <span style={{ color: "#7FA0FF" }}>P {it.prot}</span>
                  <span style={{ color: "#F5C542" }}>G {it.gluc}</span>
                  <span style={{ color: "#F28C38" }}>L {it.lip}</span>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                <span style={{ fontSize: 15, color: C.text, fontWeight: 800 }}>{it.kcal}<span style={{ fontSize: 11, color: C.textMuted, fontWeight: 600 }}> kcal</span></span>
                <button onClick={(e) => { e.stopPropagation(); onRemove(meal.key, it.id); }} style={{ background: "transparent", border: "none", color: C.textDim, padding: 6, display: "flex" }}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
          {editingItem && (
            <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 170, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setEditingItem(null)}>
              <Card style={{ width: "100%", maxWidth: 340 }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <SectionHead icon={ClipboardList} title={<>{editingItem.nom}</>} />
                  <button onClick={() => setEditingItem(null)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
                </div>
                <div style={{ fontSize: 12.5, color: C.textDim, marginBottom: 4, fontWeight: 700 }}>Quantité (grammes)</div>
                <input
                  type="number"
                  value={editGrams}
                  onChange={(e) => setEditGrams(e.target.value)}
                  style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14, fontFamily: FONT_MONO, marginBottom: 14 }}
                />
                <button
                  onClick={() => { onUpdate(meal.key, editingItem.id, parseFloat(editGrams) || editingItem.grams); setEditingItem(null); }}
                  style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 13.5 }}
                >
                  Enregistrer
                </button>
              </Card>
            </div>
          )}

          <button
            onClick={() => setShowAddForm(true)}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: C.blueSoft, border: `1px dashed ${C.blueBorder}`, color: "#7FA0FF", fontSize: 14, fontWeight: 700, padding: "11px 0", borderRadius: 14 }}
          >
            <Plus size={16} /> Ajouter un aliment
          </button>
        </div>
      )}
      {showDetailRepas && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 170, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setShowDetailRepas(false)}>
          <Card style={{ width: "100%", maxWidth: 380, textAlign: "left", border: "1.5px solid rgba(140,190,255,0.9)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14), 0 0 26px rgba(120,170,255,0.5), 0 14px 36px rgba(0,0,0,0.5)" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 42, height: 42, borderRadius: 14, background: C.blueSoft, border: `1px solid ${C.blueBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21 }}>{meal.emoji}</div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: C.text, lineHeight: 1.2 }}>{meal.nom}</div>
                  <div style={{ fontSize: 12.5, color: C.textMuted }}>{items.length} aliment{items.length > 1 ? "s" : ""}</div>
                </div>
              </div>
              <button onClick={() => setShowDetailRepas(false)} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, borderRadius: 12, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center" }}><X size={16} /></button>
            </div>
            {(() => {
              const tuile = (valeur, unite, label, couleur) => (
                <div style={{ textAlign: "center", padding: "16px 8px", borderRadius: 16, background: "rgba(255,255,255,0.05)", border: `1.5px solid ${couleur}`, boxShadow: `0 0 14px ${couleur}55, inset 0 1px 0 rgba(255,255,255,0.08)` }}>
                  <div style={{ fontSize: 24, fontWeight: 800, color: C.text, lineHeight: 1.1 }}>{valeur}<span style={{ fontSize: 13, fontWeight: 700, color: C.textMuted }}> {unite}</span></div>
                  <div style={{ fontSize: 12.5, color: couleur, marginTop: 5, fontWeight: 700 }}>{label}</div>
                </div>
              );
              const kP = totalProt * 4, kG = totalGluc * 4, kL = totalLip * 9;
              const kT = kP + kG + kL;
              const pct = (k) => (kT > 0 ? (k / kT) * 100 : 0);
              return (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {tuile(totalKcal, "kcal", "Calories", "#FFFFFF")}
                    {tuile(fmt1(totalGluc), "g", "Glucides", "#F5C542")}
                    {tuile(fmt1(totalProt), "g", "Protéines", "#7FA0FF")}
                    {tuile(fmt1(totalLip), "g", "Lipides", "#F28C38")}
                  </div>
                  {kT > 0 && (
                    <div style={{ marginTop: 16 }}>
                      <div style={{ display: "flex", height: 10, borderRadius: 999, overflow: "hidden", background: "rgba(255,255,255,0.06)" }}>
                        <div style={{ width: `${pct(kP)}%`, background: "#7FA0FF" }} />
                        <div style={{ width: `${pct(kG)}%`, background: "#F5C542" }} />
                        <div style={{ width: `${pct(kL)}%`, background: "#F28C38" }} />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: C.textMuted, marginTop: 6, fontWeight: 600 }}>
                        <span style={{ color: "#7FA0FF" }}>P {Math.round(pct(kP))}%</span>
                        <span style={{ color: "#F5C542" }}>G {Math.round(pct(kG))}%</span>
                        <span style={{ color: "#F28C38" }}>L {Math.round(pct(kL))}%</span>
                      </div>
                    </div>
                  )}
                  {items.length === 0 && (
                    <div style={{ fontSize: 13, color: C.textMuted, textAlign: "center", marginTop: 14 }}>Aucun aliment pour ce repas.</div>
                  )}
                </>
              );
            })()}
          </Card>
        </div>
      )}
      {showAddForm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 170, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => { setShowAddForm(false); setManualMode(false); setSelectedFood(null); setSearchQuery(""); }}>
          <Card style={{ width: "100%", maxWidth: 400, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 42, height: 42, borderRadius: 14, background: C.blueSoft, border: `1px solid ${C.blueBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 21 }}>{meal.emoji}</div>
                <div>
                  <div style={{ fontSize: 12.5, color: C.textMuted }}>Ajouter à</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: C.text, lineHeight: 1.2 }}>{meal.nom}</div>
                </div>
              </div>
              <button onClick={() => { setShowAddForm(false); setManualMode(false); setSelectedFood(null); setSearchQuery(""); }} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={20} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {!manualMode ? (
            <>
              <div style={{ position: "relative" }}>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setSelectedFood(null); }}
                    placeholder="Rechercher un aliment (ex : yaourt nature, whey...)"
                    style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "13px 14px", color: C.text, fontSize: 14 }}
                  />
                  <button
                    onClick={() => setShowScanner(true)}
                    style={{ background: C.blue, border: "none", borderRadius: 14, width: 48, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                  >
                    <ScanLine size={20} />
                  </button>
                </div>
                {searching && <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>Recherche...</div>}
                {searchResults.length > 0 && !selectedFood && (
                  <div style={{ marginTop: 6, maxHeight: 200, overflowY: "auto", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 14, background: "rgba(255,255,255,0.04)" }}>
                    {searchResults.map((r, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", borderBottom: i < searchResults.length - 1 ? `1px solid ${C.cardBorderLight}` : "none" }}>
                      <button
                        onClick={() => { setSelectedFood(r); setSearchResults([]); setSearchQuery(r.nom); if (r.poidsPortionSuggere) setPoidsPortion(String(r.poidsPortionSuggere)); }}
                        style={{ flex: 1, minWidth: 0, display: "block", textAlign: "left", background: "transparent", border: "none", padding: "11px 12px" }}
                      >
                        <div style={{ fontSize: 14, color: C.text, fontWeight: 600 }}>{r.nom}</div>
                        <div style={{ fontSize: 12, color: C.textDim, marginTop: 2 }}>
                          {Math.round(r.kcal)} kcal / 100g · <span style={{ color: r.source === "Mes aliments" ? C.amber : (r.source === "CIQUAL" ? C.green : C.blue) }}>{r.source}</span>
                        </div>
                      </button>
                      {r.source === "Mes aliments" && r.idPerso && (
                        <button type="button" onClick={(e) => { e.stopPropagation(); supprimerPerso(r); }} aria-label="Supprimer cet aliment perso"
                          style={{ height: 34, minWidth: 34, marginRight: 6, borderRadius: 999, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 4, padding: confirmSupprPerso === r.idPerso ? "0 10px" : 0,
                            background: confirmSupprPerso === r.idPerso ? "rgba(255,93,108,0.22)" : "rgba(255,93,108,0.08)", border: "1.5px solid rgba(255,93,108,0.55)", color: C.red, fontSize: 12, fontWeight: 800 }}>
                          <Trash2 size={15} />{confirmSupprPerso === r.idPerso ? "Supprimer ?" : null}
                        </button>
                      )}
                      {isCoach && coachIdAliments && r.source === "Mes aliments" && (
                        ajoutesCoach.includes(r.nom.toLowerCase()) ? (
                          <span style={{ width: 34, height: 34, marginRight: 8, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(58,214,160,0.15)", flexShrink: 0 }}><Check size={16} color={C.green} strokeWidth={3} /></span>
                        ) : (
                          <button type="button" onClick={(e) => { e.stopPropagation(); setAPartager(r); }} aria-label="Ajouter à mes aliments pour mes clients"
                            style={{ width: 34, height: 34, marginRight: 8, borderRadius: 999, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(245,184,51,0.14)", border: "1.5px solid rgba(245,184,51,0.6)", color: C.amber, padding: 0 }}>
                            <Plus size={16} strokeWidth={3} />
                          </button>
                        )
                      )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedFood && (
                <div style={{ fontSize: 11.5, color: C.blue, display: "flex", alignItems: "center", gap: 6 }}>
                  {editingNomAliment ? (
                    <input
                      autoFocus
                      type="text"
                      value={selectedFood.nom}
                      onChange={(e) => setSelectedFood({ ...selectedFood, nom: e.target.value })}
                      onBlur={() => setEditingNomAliment(false)}
                      onKeyDown={(e) => e.key === "Enter" && setEditingNomAliment(false)}
                      style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 6, padding: "2px 6px", color: C.text, fontSize: 11.5 }}
                    />
                  ) : (
                    <>
                      <Check size={12} /> {selectedFood.nom}
                      <button onClick={() => setEditingNomAliment(true)} style={{ background: "transparent", border: "none", color: C.textDim, display: "flex", opacity: 0.6 }}>
                        <Edit3 size={11} />
                      </button>
                    </>
                  )}
                  <button onClick={() => { setSelectedFood(null); setSearchQuery(""); setEditingNomAliment(false); }} style={{ background: "transparent", border: "none", color: C.textDim, display: "flex" }}><X size={12} /></button>
                </div>
              )}

              <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 16, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
                {[["grammes", "Grammes"], ["portion", "Par portion"]].map(([k, lab]) => (
                  <button key={k} onClick={() => setModeQuantite(k)} style={{ flex: 1, border: "none", borderRadius: 12, padding: "9px 6px", fontSize: 13.5, fontWeight: 700, background: modeQuantite === k ? C.blue : "transparent", color: modeQuantite === k ? "#FFFFFF" : C.textMuted, boxShadow: modeQuantite === k ? "0 2px 10px rgba(59,111,224,0.45)" : "none", transition: "all .15s ease" }}>
                    {lab}
                  </button>
                ))}
              </div>

              {modeQuantite === "grammes" ? (
                <div style={{ display: "flex", gap: 8 }}>
                  <input type="number" placeholder="Quantité en grammes" value={grams} onChange={(e) => setGrams(e.target.value)} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
                  <button onClick={add} disabled={!selectedFood} style={{ background: selectedFood ? C.blue : "rgba(255,255,255,0.06)", border: "none", borderRadius: 14, width: 48, display: "flex", alignItems: "center", justifyContent: "center", color: selectedFood ? "#FFFFFF" : C.textDim }}>
                    <Plus size={20} />
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12.5, color: C.textDim, marginBottom: 3 }}>Nombre de portions</div>
                      <input type="number" placeholder="ex : 2" value={nbPortions} onChange={(e) => setNbPortions(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12.5, color: C.textDim, marginBottom: 3 }}>Poids d'une portion (g)</div>
                      <input type="number" placeholder="ex : 25" value={poidsPortion} onChange={(e) => setPoidsPortion(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
                    </div>
                  </div>
                  {nbPortions && poidsPortion && (
                    <div style={{ fontSize: 11, color: C.textDim }}>= {(parseFloat(nbPortions) * parseFloat(poidsPortion)).toFixed(0)}g au total</div>
                  )}
                  <button onClick={add} disabled={!selectedFood} style={{ background: selectedFood ? C.blue : "rgba(255,255,255,0.06)", border: "none", borderRadius: 14, padding: "13px", color: selectedFood ? "#FFFFFF" : C.textDim, fontWeight: 700, fontSize: 14.5 }}>
                    Ajouter
                  </button>
                </div>
              )}

              <button onClick={() => setManualMode(true)} style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 11.5, textDecoration: "underline", textAlign: "left", padding: 0 }}>
                Aliment non trouvé ? Ajouter manuellement
              </button>
            </>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <input type="text" placeholder="Nom de l'aliment" value={manualNom} onChange={(e) => setManualNom(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13 }} />
              <input type="number" placeholder="Quantité en grammes (optionnel)" value={manualGrams} onChange={(e) => setManualGrams(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
              <input type="number" placeholder="Calories (kcal) — ou laisse vide" value={manualKcal} onChange={(e) => setManualKcal(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
              <div style={{ fontSize: 11.5, color: C.textDim }}>Ou renseigne les macros, les calories seront calculées automatiquement :</div>
              <div style={{ display: "flex", gap: 8 }}>
                <input type="number" placeholder="Protéines (g)" value={manualProt} onChange={(e) => setManualProt(e.target.value)} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 8px", color: C.text, fontSize: 12.5, fontFamily: FONT_MONO }} />
                <input type="number" placeholder="Glucides (g)" value={manualGluc} onChange={(e) => setManualGluc(e.target.value)} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 8px", color: C.text, fontSize: 12.5, fontFamily: FONT_MONO }} />
                <input type="number" placeholder="Lipides (g)" value={manualLip} onChange={(e) => setManualLip(e.target.value)} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 8px", color: C.text, fontSize: 12.5, fontFamily: FONT_MONO }} />
              </div>
              <button type="button" onClick={() => setManualPlus(!manualPlus)} style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12, fontWeight: 700, textAlign: "left", padding: 0, display: "flex", alignItems: "center", gap: 4 }}>
                <ChevronDown size={14} style={{ transform: manualPlus ? "rotate(180deg)" : "none", transition: "transform .2s" }} /> Fibres, potassium (optionnel)
              </button>
              {manualPlus && (
                <div style={{ display: "flex", gap: 8 }}>
                  <input type="number" inputMode="decimal" placeholder="Fibres (g)" value={manualFibres} onChange={(e) => setManualFibres(e.target.value)} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13 }} />
                  <input type="number" inputMode="decimal" placeholder="Potassium (mg)" value={manualPotassium} onChange={(e) => setManualPotassium(e.target.value)} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13 }} />
                </div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => setManualMode(false)} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 0", color: C.textMuted, fontSize: 13, fontWeight: 600 }}>
                  Annuler
                </button>
                <button onClick={addManual} style={{ flex: 1, background: C.blue, border: "none", borderRadius: 10, padding: "9px 0", color: "#06171F", fontSize: 13, fontWeight: 700 }}>
                  Ajouter
                </button>
              </div>
            </div>
          )}
            </div>
          </Card>
        </div>
      )}
      {aPartager && (
        <FeuilleBas titre="Ajouter à mes aliments" sousTitre={`« ${aPartager.nom} » sera visible par tous tes clients. Dans quel dossier ?`} couleur="#F5B833" onClose={() => setAPartager(null)} zIndex={260}>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {CATEGORIES_ALIMENT.map((c) => (
              <OptionFeuille key={c.key} actif={categorieSuggeree(aPartager) === c.key} couleur={c.color} onClick={() => partager(c.key)}
                gauche={<span style={{ fontSize: 22, width: 34, textAlign: "center" }}>{c.emoji}</span>}
                titre={c.label} desc={categorieSuggeree(aPartager) === c.key ? "Suggéré d'après ses macros" : null} />
            ))}
          </div>
        </FeuilleBas>
      )}
      {showCopieModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 170, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setShowCopieModal(false)}>
          <Card style={{ width: "100%", maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <SectionHead icon={Download} title={<>Copier {meal.emoji} {meal.nom}</>} />
              <button onClick={() => setShowCopieModal(false)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
            </div>
            <div style={{ fontSize: 12.5, color: C.textMuted, marginBottom: 12 }}>
              Choisis le jour à copier — tout ce qui a été mangé à ce repas ce jour-là sera ajouté à aujourd'hui.
            </div>
            <div style={{ fontSize: 12.5, color: C.textDim, marginBottom: 4, fontWeight: 700 }}>Date à copier</div>
            <input
              type="date"
              value={dateACopier}
              max={todayIso()}
              onChange={(e) => setDateACopier(e.target.value)}
              style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13, marginBottom: 14 }}
            />
            <button
              onClick={copierDepuisDate}
              disabled={copiantHier}
              style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 13.5, opacity: copiantHier ? 0.6 : 1 }}
            >
              {copiantHier ? "Copie en cours..." : `Copier ${meal.nom} du ${new Date(dateACopier).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`}
            </button>
          </Card>
        </div>
      )}
      {showSaveRecette && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 170, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setShowSaveRecette(false)}>
          <Card style={{ width: "100%", maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <SectionHead icon={ClipboardList} title={<>Enregistrer comme recette</>} />
              <button onClick={() => setShowSaveRecette(false)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
            </div>
            <div style={{ fontSize: 12.5, color: C.textMuted, marginBottom: 12 }}>
              Les {items.length} aliment(s) de ce repas seront enregistrés sous ce nom, pour les réutiliser en un clic plus tard.
            </div>
            <input
              type="text"
              value={nomRecette}
              onChange={(e) => setNomRecette(e.target.value)}
              placeholder="ex : Mon petit-déj protéiné"
              style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13, marginBottom: 14 }}
            />
            {isCoach && (
              <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, cursor: "pointer" }}>
                <input type="checkbox" checked={ajouterAuxBrouillons} onChange={(e) => setAjouterAuxBrouillons(e.target.checked)} />
                <span style={{ fontSize: 12, color: C.textMuted }}>Ajouter aussi à mes brouillons de recettes (à envoyer à un client plus tard)</span>
              </label>
            )}
            <button
              onClick={enregistrerCommeRecette}
              disabled={savingRecette || !nomRecette.trim()}
              style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 13.5, opacity: savingRecette || !nomRecette.trim() ? 0.6 : 1 }}
            >
              {savingRecette ? "Enregistrement..." : "Enregistrer"}
            </button>
          </Card>
        </div>
      )}
      {showUseRecette && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 170, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setShowUseRecette(false)}>
          <Card style={{ width: "100%", maxWidth: 380, maxHeight: "75vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <SectionHead icon={ClipboardList} title={<>Mes recettes · ajouter à {meal.nom}</>} />
              <button onClick={() => setShowUseRecette(false)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
            </div>
            {loadingRecettes ? (
              <SqueletteListe />
            ) : mesRecettes.length === 0 && recettesCoach.length === 0 ? (
              <div style={{ fontSize: 13, color: C.textMuted, textAlign: "center", padding: 10 }}>
                Aucune recette enregistrée. Utilise "Enregistrer comme recette" une fois que tu as ajouté des aliments.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5, marginBottom: 4 }}>
                  {TRANCHES_KCAL.map((t) => {
                    const n = [...recettesCoach, ...mesRecettes].filter((r) => t.test(kcalRecette(r))).length;
                    const actif = trancheKcal === t.key;
                    return (
                      <button key={t.key} type="button" onClick={() => setTrancheKcal(t.key)} style={{ position: "relative", borderRadius: 12, padding: "8px 2px 7px", display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
                        background: actif ? `${t.color}22` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? t.color : "rgba(255,255,255,0.1)"}`, transition: "all .15s" }}>
                        <span style={{ height: 18, display: "flex", alignItems: "center", justifyContent: "center", gap: 0 }}>
                          {t.flammes === 0
                            ? <LayoutDashboard size={16} color={t.color} />
                            : Array.from({ length: Math.min(t.flammes, 3) }).map((_, i) => <Flame key={i} size={t.flammes >= 3 ? 12 : 15} color={t.color} fill={t.flammes === 4 ? t.color : "none"} style={{ marginLeft: i ? -3 : 0 }} />)}
                        </span>
                        <span style={{ fontSize: 11.5, fontWeight: 800, color: actif ? t.color : C.text, whiteSpace: "nowrap" }}>{t.label}</span>
                        <span style={{ position: "absolute", top: -6, right: -4, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, fontSize: 11.5, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center",
                          background: n ? (actif ? t.color : "#3B6FE0") : "rgba(255,255,255,0.12)", color: n ? (actif ? "#06171F" : "#FFF") : C.textDim }}>{n}</span>
                      </button>
                    );
                  })}
                </div>
                {(() => { const t = TRANCHES_KCAL.find((x) => x.key === trancheKcal); const n = [...recettesCoach, ...mesRecettes].filter((r) => t.test(kcalRecette(r))).length; return n === 0 ? <div style={{ fontSize: 13, color: C.textMuted, textAlign: "center", padding: 10 }}>Aucune recette dans ce dossier</div> : null; })()}
                {recettesCoach.some((r) => TRANCHES_KCAL.find((x) => x.key === trancheKcal).test(kcalRecette(r))) && <div style={{ fontSize: 12, fontWeight: 800, color: "#8CBEFF" }}><ChefHat size={13} style={ICONE_LIGNE} />Recettes de ton coach</div>}
                {recettesCoach.filter((r) => TRANCHES_KCAL.find((x) => x.key === trancheKcal).test(kcalRecette(r))).map((r) => {
                  const t = totauxRecette(r.items);
                  return (
                    <button key={`c${r.id}`} onClick={() => utiliserRecette(r)} style={{ background: "rgba(140,190,255,0.08)", border: "1px solid rgba(140,190,255,0.35)", borderRadius: 10, padding: "10px 12px", textAlign: "left" }}>
                      <div style={{ fontSize: 13.5, color: C.text, fontWeight: 700 }}>{(() => { const ty = TYPES_RECETTE.find((x) => x.key === typeRecette(r)); return ty ? <span style={{ marginRight: 5 }}>{ty.emoji}</span> : null; })()}{r.nom}</div>
                      <div style={{ fontSize: 11, color: C.textDim }}>{r.items.length} aliment(s) · {Math.round(t.kcal)} kcal · P {Math.round(t.prot)} · G {Math.round(t.gluc)} · L {Math.round(t.lip)}</div>
                    </button>
                  );
                })}
                {recettesCoach.some((r) => TRANCHES_KCAL.find((x) => x.key === trancheKcal).test(kcalRecette(r))) && mesRecettes.some((r) => TRANCHES_KCAL.find((x) => x.key === trancheKcal).test(kcalRecette(r))) && <div style={{ fontSize: 12, fontWeight: 800, color: C.textMuted, marginTop: 4 }}>Mes recettes</div>}
                {mesRecettes.filter((r) => TRANCHES_KCAL.find((x) => x.key === trancheKcal).test(kcalRecette(r))).map((r) => (
                  <div key={r.id} style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <button onClick={() => utiliserRecette(r)} style={{ flex: 1, background: "transparent", border: "none", textAlign: "left" }}>
                      <div style={{ fontSize: 13.5, color: C.text, fontWeight: 700 }}>{r.nom}</div>
                      <div style={{ fontSize: 11, color: C.textDim }}>{r.items.length} aliment(s) · {Math.round(kcalRecette(r))} kcal</div>
                    </button>
                    <button onClick={() => supprimerRecette(r.id)} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
      {showScanner && <ScannerCodeBarres onClose={() => setShowScanner(false)} onScan={handleScan} />}
    </Card>
  );
}
