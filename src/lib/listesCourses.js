
export const COURSES_CATEGORIES = [
  { key: "proteines", label: "Protéines", emoji: "🥩", color: "#7FA0FF" },
  { key: "glucides", label: "Glucides", emoji: "🍚", color: "#F5C542" },
  { key: "lipides", label: "Lipides", emoji: "🥑", color: "#F28C38" },
  { key: "fibres", label: "Fibres · fruits & légumes", emoji: "🥦", color: "#3AD6A0" },
  { key: "autres", label: "Autres", emoji: "🧂", color: "#B9C4E0" },
];

export const COURSES_UNITES = ["g", "kg", "ml", "L", "unités", "tranches", "paquets", "boîtes"];

// Catégorie devinée à partir du nom (modifiable ensuite par le coach). Les expressions les
// plus précises passent en premier (« beurre de cacahuète » avant « beurre », etc.).
export const COURSES_MOTS_CLES = [
  ["lipides", /beurre de cacahuete|puree d.amande|huile|avocat|amande|noix|noisette|cacahuete|cajou|pistache|graines|chia|\blin\b|olive|creme|chocolat noir|beurre/],
  ["proteines", /fromage blanc|skyr|blanc d.oeuf|oeuf|poulet|dinde|boeuf|steak|viande|jambon|poisson|saumon|thon|cabillaud|colin|crevette|sardine|maquereau|whey|proteine|tofu|tempeh|porc|veau|canard|yaourt|cottage|escalope/],
  ["glucides", /\briz\b|pate|pain|avoine|flocon|patate|pomme de terre|quinoa|semoule|boulgour|cereale|wrap|tortilla|galette|lentille|pois chiche|haricot rouge|miel|granola|muesli|farine|couscous|gnocchi|biscotte/],
  ["fibres", /legume|brocoli|haricot vert|courgette|epinard|salade|tomate|carotte|poivron|chou|champignon|concombre|oignon|fruit|pomme|banane|fraise|myrtille|framboise|kiwi|orange|citron|\bail\b|poireau|aubergine|asperge|petits pois|ananas|mangue|raisin|poire/],
  ["lipides", /fromage|emmental|comte|mozzarella|parmesan|feta/],
];

export function devinerCategorieCourse(nom) {
  const n = String(nom || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/œ/g, "oe");
  for (const [cat, re] of COURSES_MOTS_CLES) if (re.test(n)) return cat;
  return "autres";
}

// Les anciennes listes stockaient de simples textes : on les convertit à la volée.
export function normaliserItemCourse(it) {
  if (typeof it === "string") return { nom: it, qte: null, unite: "", cat: devinerCategorieCourse(it) };
  return { nom: it?.nom || "", qte: it?.qte ?? null, unite: it?.unite || "", cat: it?.cat || devinerCategorieCourse(it?.nom) };
}

export function formatQteCourse(it) {
  if (it.qte == null || it.qte === "") return "";
  return `${String(it.qte).replace(".", ",")}${it.unite ? (["g", "kg", "ml", "L"].includes(it.unite) ? " " : " ") + it.unite : ""}`;
}

export function grouperItemsCourse(items) {
  return COURSES_CATEGORIES.map((c) => ({ ...c, items: items.map((it, i) => ({ ...normaliserItemCourse(it), index: i })).filter((it) => it.cat === c.key) }))
    .filter((g) => g.items.length > 0);
}

export const cleItemCourse = (it) => `${it.index}:${it.nom}`;

// Points de palier : +0,5 par article coché ce mois-ci, plafonné à 5 (bonus, voir EntrainementHome).
export const COURSES_POINTS_PAR_ARTICLE = 0.5;

export const COURSES_POINTS_MAX = 5;
