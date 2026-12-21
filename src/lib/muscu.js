import { Dumbbell, Footprints } from "lucide-react";
import { C } from "./theme";

// Bibliothèque générique d'exercices de mobilité, groupée par zone. Le coach compose ses
// routines ("mix chevilles + lombaires", etc.) en piochant dedans — pas de gestion de
// bibliothèque à faire de son côté, juste choisir et assembler.
export const MOBILITE_CATALOGUE = {
  "Chevilles": ["Flexion dorsale genou au mur", "Accroupi profond", "Étirement mollet au mur", "Cercles de cheville", "Balancés talon-pointe", "Rotation de cheville assise"],
  "Ischios": ["Pince debout (flexion avant)", "Étirement ischio-jambiers allongé"],
  "Genoux": ["Cercles de genou", "Fentes dynamiques légères", "Flexion-extension assise"],
  "Hanches": ["Étirement fléchisseur de hanche", "90/90 hanche", "Pigeon", "Papillon (adducteurs)", "Fente latérale", "Cercles de hanche", "Fentes avec rotation du buste", "Balancés de jambe avant-arrière", "Balancés de jambe latéraux"],
  "Lombaires / dos": ["Chat-vache", "Posture de l'enfant", "Rotation du tronc assis", "Extension lombaire douce (cobra)", "Torsion allongée au sol"],
  "Thoracique": ["Rotation thoracique à 4 pattes", "Ouverture de bras allongé sur le côté", "Extension thoracique sur banc"],
  "Épaules": ["Ouverture des épaules (posture du chiot)", "Étirement pectoral au mur", "Glissés de bras au mur", "Cercles de bras", "Rotation externe avec élastique", "Étirement croisé de l'épaule", "Balancés de bras avant-arrière"],
  "Pont": ["Pont fessier haut (niveau 1)", "Pont mains surélevées (niveau 2)", "Pont complet au sol (niveau 3)"],
  "Cou": ["Rotation lente du cou", "Flexion latérale du cou", "Rétraction du menton"],
  "Poignets": ["Cercles de poignet", "Étirement flexion/extension du poignet"],
};

export const ECHAUFFEMENT_PRESETS = [
  { key: "articulaireHaut", label: "Articulaire — haut du corps", description: "Rotations épaules, coudes, poignets", texte: "• Échauffement articulaire haut du corps (rotations épaules, coudes, poignets) — 3 min" },
  { key: "articulaireBas", label: "Articulaire — bas du corps", description: "Rotations hanches, genoux, chevilles", texte: "• Échauffement articulaire bas du corps (rotations hanches, genoux, chevilles) — 3 min" },
  { key: "cardio", label: "Cardio léger", description: "Vélo, rameur ou tapis à faible intensité", texte: "• Cardio léger (vélo/rameur/tapis) — 5 min" },
  { key: "tractionPoidsCorps", label: "Traction poids du corps", description: "Tractions/rowing léger sans charge pour préparer le dos", texte: "• Échauffement traction poids du corps (tractions ou rowing léger) — 2-3 min" },
  { key: "pompes", label: "Pompes", description: "Séries de pompes légères pour préparer le haut du corps en poussée", texte: "• Échauffement pompes — 2-3 séries légères" },
  { key: "squatsFentes", label: "Squats / fentes", description: "Squats et fentes au poids du corps pour préparer les jambes", texte: "• Échauffement squats/fentes au poids du corps — 2-3 min" },
  { key: "mobilite", label: "Mobilité dynamique", description: "Balancements jambes/bras, gainage dynamique", texte: "• Mobilité dynamique (balancements jambes/bras, gainage dynamique) — 3 min" },
  { key: "activation", label: "Activation spécifique", description: "Séries d'approche légères sur le premier exercice", texte: "• Séries d'approche légères sur le premier exercice de la séance" },
];

export const REP_RANGES = [
  { min: 4, max: 8 },
  { min: 6, max: 9 },
  { min: 9, max: 12 },
  { min: 10, max: 15 },
];

export const RPE_VALEURS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

export const RPE_INFOS = {
  6: "Facile · 4 reps en réserve", 6.5: "3 à 4 reps en réserve", 7: "Modéré · 3 reps en réserve", 7.5: "2 à 3 reps en réserve",
  8: "Dur · 2 reps en réserve", 8.5: "1 à 2 reps en réserve", 9: "Très dur · 1 rep en réserve", 9.5: "Peut-être 1 rep de plus", 10: "Maximal · plus aucune rep possible",
};

export const couleurRpe = (v) => { const n = Number(v); return n >= 9 ? "#FF5D6C" : n >= 8 ? "#F5B833" : n >= 7 ? "#66C2FF" : "#3AD6A0"; };

export const TEMPO_VALEURS = ["10X0", "11X0", "1010", "20X0", "21X0", "2020", "30X0", "31X0"];

export const TEMPO_PHASES = [["Descente", "#66C2FF"], ["Pause bas", "#7C88AD"], ["Montée", "#3AD6A0"], ["Pause haut", "#7C88AD"]];

export const REPOS_VALEURS = [
  { label: "30s", val: 30 }, { label: "1m", val: 60 }, { label: "1m30", val: 90 },
  { label: "2m", val: 120 }, { label: "2m30", val: 150 }, { label: "3m", val: 180 },
  { label: "3m30", val: 210 }, { label: "4m", val: 240 }, { label: "5m", val: 300 },
];

export const REPOS_INFOS = {
  30: "Abdos, gainage, circuits", 60: "Isolation, supersets", 90: "Hypertrophie (le classique)", 120: "Hypertrophie sur gros mouvements",
  150: "Poly-articulaires lourds", 180: "Force", 210: "Force, charges lourdes", 240: "Force lourde", 300: "Force maximale",
};

export const infoFourchette = (r) => (r.max <= 6 ? ["Force", "#FF5D6C"] : r.max <= 9 ? ["Force / hypertrophie", "#F5B833"] : r.max <= 12 ? ["Hypertrophie", "#66C2FF"] : ["Endurance musculaire", "#3AD6A0"]);

export function formatRepos(sec) {
  const trouve = REPOS_VALEURS.find((r) => r.val === sec);
  if (trouve) return trouve.label;
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const reste = sec % 60;
  return reste === 0 ? `${min}m` : `${min}m${reste}`;
}

export const TYPES_SEANCE = [
  { key: "muscu", label: "Musculation", desc: "Exercices, séries, charges et repos", icon: Dumbbell, color: "#66C2FF" },
  { key: "course", label: "Course à pied", desc: "Séance en blocs : footing, fractionné, seuil, zones", icon: Footprints, color: "#3AD6A0" },
];

// Compare une série à la précédente occurrence du même exercice (séances triées du plus récent au plus ancien)
// pour savoir si le client a progressé (vert), stagné (orange) ou régressé (rouge).
export function getProgressionColor(seancesTriees, seriesBySeance, index, exerciceNom, poids, reps) {
  for (let j = index + 1; j < seancesTriees.length; j++) {
    const ancienneSeance = seancesTriees[j];
    const anciennesSeries = seriesBySeance[ancienneSeance.id] || [];
    const match = anciennesSeries.find((s) => s.exercice_nom === exerciceNom);
    if (match) {
      const p = Number(poids), mp = Number(match.poids);
      const r = Number(reps), mr = Number(match.reps);
      if (p > mp || (p === mp && r > mr)) return C.green;
      if (p === mp && r === mr) return C.amber;
      return C.red;
    }
  }
  return C.blue;
}
