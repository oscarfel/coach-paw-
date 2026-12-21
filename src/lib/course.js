import { nouvelIdBloc } from "./ids";

export const COURSE_TYPES_BLOC = {
  echauffement: { label: "Échauffement", color: "#3AD6A0", niveau: 1 },
  footing: { label: "Footing", color: "#3AD6A0", niveau: 1 },
  sortie_longue: { label: "Sortie longue", color: "#3AD6A0", niveau: 1 },
  course_marche: { label: "Course / marche", color: "#8CBEFF", niveau: 2 },
  allure_specifique: { label: "Allure objectif", color: "#F28C38", niveau: 3 },
  seuil: { label: "Seuil", color: "#F5B833", niveau: 3 },
  fractionne: { label: "Fractionné", color: "#FF5D6C", niveau: 4 },
  retour_calme: { label: "Retour au calme", color: "#3AD6A0", niveau: 1 },
  // Échauffement hors course (articulaire, gammes…) : réglé par le Oui/Non en haut du
  // formulaire, toujours en premier, jamais dans la liste « Ajouter un bloc ».
  prepa: { label: "Échauffement spécifique", color: "#A78BFA", niveau: 0, horsListe: true },
};

// Les types d'échauffement spécifique et leurs exercices (le coach décoche ce qu'il ne veut pas).
export const COURSE_ECHAUFFEMENTS = {
  articulaire: { label: "Articulaire", desc: "Réveiller les articulations", minutes: 5,
    exercices: ["Cercles de chevilles", "Cercles de genoux", "Cercles de hanches", "Rotations du buste", "Cercles de bras"] },
  dynamique: { label: "Mobilité dynamique", desc: "Délier les jambes avant de courir", minutes: 5,
    exercices: ["Balancés de jambe avant-arrière", "Balancés de jambe latéraux", "Fentes avec rotation du buste", "Ouverture de hanche en marchant", "Montées sur pointe de pieds"] },
  gammes: { label: "Gammes de course", desc: "Avant une séance rapide", minutes: 8,
    exercices: ["Montées de genoux", "Talons-fesses", "Pas chassés", "Jambes tendues", "Foulées bondissantes", "3 lignes droites en accélération"] },
  activation: { label: "Activation", desc: "Fessiers, mollets et gainage", minutes: 5,
    exercices: ["Pont fessier", "Squats poids du corps", "Fentes marchées", "Mollets sur une marche", "Gainage planche 30 s"] },
};

export const nouvelEchauffement = (cle = "articulaire") => ({
  id: nouvelIdBloc(), type: "prepa", prepa: cle, reps: 1, effort: COURSE_ECHAUFFEMENTS[cle].minutes, effortUnite: "min",
  recup: 0, zone: null, allure: "", consigne: "", exercices: [...COURSE_ECHAUFFEMENTS[cle].exercices],
});

export const COURSE_BLOCS_REPETES = ["course_marche", "fractionne", "seuil", "allure_specifique"];

export const COURSE_DESC_BLOC = {
  echauffement: "Mise en route très facile avant l'effort",
  footing: "Course continue à allure facile",
  sortie_longue: "Sortie longue et régulière pour l'endurance",
  course_marche: "Alternance course / marche, idéal pour débuter",
  allure_specifique: "Répétitions à l'allure de l'objectif (10 km, semi…)",
  seuil: "Répétitions longues, intenses mais contrôlées",
  fractionne: "Répétitions courtes et rapides avec récupération",
  retour_calme: "Retour au calme très facile pour finir",
  prepa: "Articulaire, gammes ou activation avant de courir",
};

export const COURSE_OBJECTIFS = {
  debuter: { label: "Débuter / courir 30 min" },
  "5k": { label: "5 km" },
  "10k": { label: "10 km" },
  semi: { label: "Semi-marathon" },
  marathon: { label: "Marathon" },
};

export const COURSE_NIVEAUX = { debutant: "Débutant", intermediaire: "Intermédiaire", confirme: "Confirmé" };

// Zones d'intensité (repère principal pour le client, avec ou sans cardio)
export const COURSE_ZONES = {
  z1: { label: "Zone 1", nom: "Récupération", color: "#7FD8FF", fc: "50–60 % FC max",
    info: "Cette sortie ne doit pas être intensive. Très facile, tu pourrais parler sans aucun effort. Le but est de récupérer." },
  z2: { label: "Zone 2", nom: "Endurance", color: "#3AD6A0", fc: "60–70 % FC max",
    info: "Allure facile : tu dois pouvoir tenir une conversation. Ne cherche pas à accélérer, c'est cette zone qui construit ton endurance." },
  z3: { label: "Zone 3", nom: "Tempo", color: "#F5B833", fc: "70–80 % FC max",
    info: "Effort modéré et soutenu : tu ne peux parler que par phrases courtes. Reste régulier, sans finir à bout de souffle." },
  z4: { label: "Zone 4", nom: "Seuil", color: "#F28C38", fc: "80–90 % FC max",
    info: "Cette séance doit être intensive mais contrôlée : quelques mots seulement, respiration forte. Garde la même allure sur chaque répétition." },
  z5: { label: "Zone 5", nom: "VMA", color: "#FF5D6C", fc: "90–100 % FC max",
    info: "Effort très intense et court : impossible de parler. Donne tout sur la répétition, puis récupère bien pendant la récup." },
};

export const ZONE_PAR_DEFAUT = { echauffement: "z1", retour_calme: "z1", footing: "z2", sortie_longue: "z2", course_marche: "z2", allure_specifique: "z3", seuil: "z4", fractionne: "z5" };

export function parseAllureSec(txt) {
  const m = String(txt || "").trim().match(/^(\d{1,2})[:'’h](\d{1,2})/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

export const fmtAllureSec = (sec) => (sec == null || !Number.isFinite(sec) ? "" : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}/km`);

export function fmtDureeSec(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return "–";
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60);
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

export function fmtEffort(v, u) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return "";
  const t = String(Math.round(n * 100) / 100).replace(".", ",");
  return u === "s" ? `${t} s` : u === "km" ? `${t} km` : u === "m" ? `${t} m` : `${t} min`;
}

export function resumeBloc(b) {
  const t = COURSE_TYPES_BLOC[b.type] || { label: b.type };
  const effort = fmtEffort(b.effort, b.effortUnite);
  const reps = Number(b.reps) > 1 ? `${b.reps} × ` : "";
  const recup = Number(b.recup) > 0 ? ` · récup ${fmtEffort(b.recup, b.recupUnite || "min")}${b.recupType === "marche" ? " marche" : b.recupType === "trot" ? " trot" : ""}` : "";
  if (b.type === "prepa") return [effort, COURSE_ECHAUFFEMENTS[b.prepa]?.label].filter(Boolean).join(" · ") || t.label;
  return `${reps}${effort || t.label}${recup}`;
}

// Durée estimée (min) et distance (km) d'une séance, pour les résumés et le graphique de blocs.
export function estimerCourse(blocs, allureRefSec = 360) {
  let minutes = 0, km = 0, kmConnu = true;
  for (const b of blocs || []) {
    const reps = Math.max(1, Number(b.reps) || 1);
    const e = Number(b.effort) || 0;
    const effortMin = b.effortUnite === "s" ? e / 60 : b.effortUnite === "km" ? (e * allureRefSec) / 60 : b.effortUnite === "m" ? (e / 1000) * allureRefSec / 60 : e;
    const r = Number(b.recup) || 0;
    const recupMin = (b.recupUnite === "s" ? r / 60 : r) * (reps > 1 ? reps - 1 : 0);
    minutes += effortMin * reps + recupMin;
    if (b.effortUnite === "km") km += e * reps;
    else if (b.effortUnite === "m") km += (e / 1000) * reps;
    else kmConnu = false;
  }
  return { minutes: Math.round(minutes), km: kmConnu && km > 0 ? Math.round(km * 10) / 10 : null };
}

export function semaineDuPlan(planDebut) {
  if (!planDebut) return null;
  const d = new Date(`${String(planDebut).slice(0, 10)}T00:00:00`);
  const auj = new Date(); auj.setHours(0, 0, 0, 0);
  return Math.floor((auj - d) / (7 * 86400000)) + 1;
}

// Un programme de plan n'est visible que pendant SA semaine du plan.
export function programmeVisibleCetteSemaine(planSemaine, planDebut) {
  if (!planSemaine || !planDebut) return true;
  return semaineDuPlan(planDebut) === Number(planSemaine);
}

export const estSeanceCourse = (p) => (p?.type_seance || p?.typeSeance) === "course";

export const lundiIso = (date = new Date()) => {
  const d = new Date(date); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

export function genererPlanCourse({ objectif, niveau, seancesParSemaine, jours, allureFacileSec, mois }) {
  const facteurMois = Math.min(1.8, 1 + 0.15 * (Math.max(1, mois) - 1));
  const charges = [1, 1.12, 1.25, 0.8]; // semaine 4 allégée
  const baseFooting = { debutant: 25, intermediaire: 35, confirme: 45 }[niveau] || 30;
  const facteurLongue = { debuter: 1.2, "5k": 1.35, "10k": 1.5, semi: 1.8, marathon: 2.3 }[objectif] || 1.4;
  const rd = (x, pas = 5) => Math.max(pas, Math.round(x / pas) * pas);
  const a = (delta) => (allureFacileSec ? fmtAllureSec(allureFacileSec + delta) : null);
  const ALL = {
    facile: a(0) || "Facile (tu peux parler)",
    seuil: a(-55) || "Seuil (RPE 7, confortablement dur)",
    vite: a(-80) || "Vite (RPE 8-9)",
    objectif: a({ "5k": -75, "10k": -65, semi: -45, marathon: -30 }[objectif] || -60) || "Allure objectif (RPE 6-7)",
  };
  const bloc = (o) => ({ id: nouvelIdBloc(), reps: 1, effortUnite: "min", recup: 0, recupUnite: "min", recupType: "trot", allure: "", consigne: "", ...o, zone: o.zone || ZONE_PAR_DEFAUT[o.type] || "z2" });
  const echauf = (min) => bloc({ type: "echauffement", effort: min, allure: ALL.facile });
  const calme = (min) => bloc({ type: "retour_calme", effort: min, allure: ALL.facile });

  // Séance qualité de la semaine w (1-4) selon l'objectif
  const qualite = (w) => {
    const c = charges[w - 1] * facteurMois;
    const e = niveau === "debutant" ? 10 : 15;
    if (objectif === "debuter" || (niveau === "debutant" && mois === 1 && objectif !== "debuter" && w <= 2)) {
      return null; // pas de séance dure au tout début
    }
    const T = {
      "5k": [[8, 1, 1], [6, 2, 1.5], [5, 3, 2], [6, 1, 1]],
      "10k": [[5, 3, 1.5], [4, 5, 2], [3, 8, 2], [6, 2, 1]],
      semi: [[3, 8, 2], [2, 12, 3], [2, 15, 3], [1, 15, 0]],
      marathon: [[3, 10, 2], [2, 20, 3], [1, 35, 0], [1, 20, 0]],
    }[objectif];
    const [reps, eff, rec] = T[w - 1];
    const repsAj = Math.max(1, Math.round(reps * Math.min(1.4, facteurMois)));
    const type = objectif === "5k" ? "fractionne" : objectif === "10k" ? (w === 3 ? "seuil" : "fractionne") : objectif === "semi" ? "seuil" : "allure_specifique";
    const allure = type === "fractionne" ? ALL.vite : type === "seuil" ? ALL.seuil : ALL.objectif;
    void c;
    return {
      nom: type === "fractionne" ? "Fractionné" : type === "seuil" ? "Seuil" : "Allure objectif",
      blocs: [echauf(e), bloc({ type, reps: repsAj, effort: eff, recup: rec, recupType: "trot", allure }), calme(10)],
    };
  };
  const footing = (w, k = 1) => {
    const c = charges[w - 1] * facteurMois;
    if (objectif === "debuter") {
      // Alternance course / marche qui progresse vers 30 min continues
      const etapes = [[6, 2, 1], [5, 3, 1], [4, 5, 1], [3, 8, 1], [2, 12, 1], [1, 20, 0], [1, 25, 0], [1, 30, 0]];
      const idx = Math.min(etapes.length - 1, (mois - 1) * 3 + (w === 4 ? 1 : w - 1)); // semaine 4 : on redescend d'une marche
      const [reps, cours, marche] = etapes[idx];
      return { nom: "Course / marche", blocs: [bloc({ type: "course_marche", reps, effort: cours, recup: marche, recupType: "marche", allure: ALL.facile, consigne: "Tu dois pouvoir parler en courant" })] };
    }
    return { nom: k > 1 ? "Footing 2" : "Footing", blocs: [bloc({ type: "footing", effort: rd(baseFooting * c), allure: ALL.facile })] };
  };
  const longue = (w) => {
    const c = charges[w - 1] * facteurMois;
    if (objectif === "debuter") return footing(w);
    return { nom: "Sortie longue", blocs: [bloc({ type: "sortie_longue", effort: rd(baseFooting * facteurLongue * c), allure: ALL.facile, consigne: "Régulier du début à la fin" })] };
  };

  const plan = [];
  for (let w = 1; w <= 4; w++) {
    const q = qualite(w);
    const modeles = seancesParSemaine <= 1 ? [footing(w)]
      : seancesParSemaine === 2 ? [footing(w), q || footing(w, 2)]
      : seancesParSemaine === 3 ? [footing(w), q || footing(w, 2), longue(w)]
      : [footing(w), q || footing(w, 2), footing(w, 2), longue(w)];
    modeles.forEach((m, i) => {
      plan.push({ semaine: w, jour: jours[i] || null, nom: `${m.nom} · S${w}${w === 4 ? " (allégée)" : ""}`, blocs: m.blocs.map((b) => ({ ...b, id: nouvelIdBloc() })) });
    });
  }
  return plan;
}
