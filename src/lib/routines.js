// Routines de mobilité : consignes, exercices faits des deux côtés, modèles, durée totale.
// Une routine stockée = { nom, jours, duree_travail, duree_repos, exercices: [noms] }.

// Une phrase courte affichée sous l'exercice (formulaire, aperçu et minuteur).
export const MOBILITE_CONSIGNES = {
  "Flexion dorsale genou au mur": "Talon collé au sol, pousse le genou vers le mur. Recule le pied quand ça devient facile.",
  "Accroupi profond": "Talons au sol, balance le poids d'un pied à l'autre, genoux vers l'avant. Tiens-toi si besoin.",
  "Cercles de cheville": "Pied décollé, grands cercles lents dans les deux sens.",
  "Balancés talon-pointe": "Debout, monte sur la pointe puis bascule sur les talons, sans à-coups.",
  "Rotation de cheville assise": "Assis, cheville sur le genou opposé, tourne le pied avec la main.",
  "Cercles de genou": "Pieds joints, mains sur les genoux, petits cercles dans les deux sens.",
  "Fentes dynamiques légères": "Grand pas en avant, descends doucement, reviens. Buste droit.",
  "Flexion-extension assise": "Assis, tends la jambe puis replie-la lentement, sans élan.",
  "Étirement fléchisseur de hanche": "Un genou au sol, serre la fesse arrière et avance le bassin. Bras levé du même côté.",
  "90/90 hanche": "Assis, deux jambes pliées à 90°. Penche le buste au-dessus de la jambe avant.",
  "Cercles de hanche": "Debout, genou levé, grands cercles vers l'extérieur.",
  "Fentes avec rotation du buste": "En fente, tourne le buste du côté de la jambe avant.",
  "Balancés de jambe avant-arrière": "Tiens-toi à un mur, balance la jambe tendue, de plus en plus haut.",
  "Balancés de jambe latéraux": "Face au mur, balance la jambe de gauche à droite devant toi.",
  "Chat-vache": "À quatre pattes, arrondis le dos en expirant, creuse-le en inspirant. Lentement.",
  "Rotation du tronc assis": "Assis, bras croisés, tourne le buste d'un côté puis de l'autre.",
  "Extension lombaire douce (cobra)": "À plat ventre, pousse sur les mains et lève la poitrine, bassin au sol.",
  "Torsion allongée au sol": "Sur le dos, genoux pliés qui tombent d'un côté, épaules au sol.",
  "Rotation thoracique à 4 pattes": "Main derrière la tête, coude vers le sol puis vers le plafond. Hanches immobiles.",
  "Ouverture de bras allongé sur le côté": "Sur le côté, genoux pliés, ouvre le bras du dessus vers l'arrière.",
  "Extension thoracique sur banc": "Coudes sur un banc, genoux au sol, laisse descendre la poitrine.",
  "Ouverture des épaules (posture du chiot)": "À genoux, mains loin devant, poitrine vers le sol, fesses au-dessus des genoux.",
  "Cercles de bras": "Bras tendus, cercles de plus en plus grands, dans les deux sens.",
  "Rotation externe avec élastique": "Coude collé au corps, ouvre l'avant-bras vers l'extérieur.",
  "Étirement croisé de l'épaule": "Ramène le bras tendu contre la poitrine avec l'autre main.",
  "Balancés de bras avant-arrière": "Balance les bras ensemble devant puis derrière, sans forcer.",
  "Pont fessier haut (niveau 1)": "Sur le dos, monte le bassin, poitrine vers le menton. Tiens 15-20 s, souffle, recommence.",
  "Pont mains surélevées (niveau 2)": "Mains sur un canapé, doigts vers tes pieds. Pousse jusqu'à tendre les bras. 15-20 s, puis recommence.",
  "Pont complet au sol (niveau 3)": "Mains près des oreilles, pousse bras tendus, épaules au-dessus des poignets. 15-20 s, puis recommence.",
  "Étirement mollet au mur": "Mains au mur, jambe arrière tendue, talon au sol. Avance le bassin.",
  "Pince debout (flexion avant)": "Jambes tendues, laisse pendre le buste et les bras. Genoux un peu fléchis si ça tire trop.",
  "Étirement ischio-jambiers allongé": "Sur le dos, jambe tendue vers le plafond, tirée avec une serviette ou une sangle.",
  "Pigeon": "Jambe avant pliée devant toi, jambe arrière tendue. Descends le buste au-dessus de la jambe avant.",
  "Papillon (adducteurs)": "Assis, plantes de pieds collées, genoux qui tombent. Penche le buste dos droit.",
  "Fente latérale": "Pieds écartés, plie une jambe en gardant l'autre tendue, puis change de côté.",
  "Posture de l'enfant": "À genoux, fesses sur les talons, bras loin devant, front au sol. Respire dans le dos.",
  "Étirement pectoral au mur": "Avant-bras contre un mur, coude à hauteur d'épaule, tourne le buste à l'opposé.",
  "Glissés de bras au mur": "Dos et bras collés au mur, monte et descends les bras sans les décoller.",
  "Rotation lente du cou": "Tourne la tête lentement à gauche puis à droite.",
  "Flexion latérale du cou": "Oreille vers l'épaule, sans lever l'épaule.",
  "Rétraction du menton": "Recule le menton comme pour faire un double menton, puis relâche.",
  "Cercles de poignet": "Doigts croisés, cercles des poignets dans les deux sens.",
  "Étirement flexion/extension du poignet": "Bras tendu, tire doucement les doigts vers toi, puis dans l'autre sens.",
};

// Exercices faits une fois à gauche puis une fois à droite (le minuteur les enchaîne).
export const MOBILITE_DEUX_COTES = new Set([
  "Flexion dorsale genou au mur", "Étirement fléchisseur de hanche", "90/90 hanche", "Fentes avec rotation du buste",
  "Rotation thoracique à 4 pattes", "Ouverture de bras allongé sur le côté", "Étirement croisé de l'épaule",
  "Torsion allongée au sol", "Rotation de cheville assise", "Étirement mollet au mur",
  "Étirement ischio-jambiers allongé", "Pigeon", "Étirement pectoral au mur",
]);

// Temps pour changer de côté, entre gauche et droite d'un même exercice.
export const CHANGEMENT_COTE = 5;

// Routines toutes prêtes, par objectif : le coach les envoie telles quelles ou les ajuste.
export const MOBILITE_MODELES = [
  {
    nom: "Dos, chevilles et pont", desc: "Dos plus souple, chevilles pour plier le genou, apprendre le pont",
    duree_travail: 45, duree_repos: 15,
    exercices: ["Chat-vache", "Rotation thoracique à 4 pattes", "Flexion dorsale genou au mur", "Accroupi profond",
      "Étirement fléchisseur de hanche", "Ouverture des épaules (posture du chiot)", "Pont fessier haut (niveau 1)"],
  },
  {
    nom: "Souplesse des jambes", desc: "Ischios, mollets et adducteurs : toucher ses pieds, écart",
    duree_travail: 45, duree_repos: 10,
    exercices: ["Balancés de jambe avant-arrière", "Pince debout (flexion avant)", "Étirement ischio-jambiers allongé",
      "Étirement mollet au mur", "Papillon (adducteurs)", "Fente latérale", "Pigeon"],
  },
  {
    nom: "Hanches libres", desc: "Pour qui reste assis toute la journée",
    duree_travail: 40, duree_repos: 10,
    exercices: ["Cercles de hanche", "90/90 hanche", "Étirement fléchisseur de hanche", "Pigeon", "Papillon (adducteurs)", "Accroupi profond"],
  },
  {
    nom: "Dos raide", desc: "Bas du dos tendu, raideur au réveil",
    duree_travail: 40, duree_repos: 10,
    exercices: ["Chat-vache", "Posture de l'enfant", "Torsion allongée au sol", "Extension lombaire douce (cobra)",
      "Rotation thoracique à 4 pattes", "Étirement fléchisseur de hanche"],
  },
  {
    nom: "Épaules et posture", desc: "Épaules en avant, dos voûté, travail sur écran",
    duree_travail: 40, duree_repos: 10,
    exercices: ["Cercles de bras", "Étirement pectoral au mur", "Glissés de bras au mur", "Extension thoracique sur banc",
      "Ouverture des épaules (posture du chiot)", "Rétraction du menton"],
  },
  {
    nom: "Squat profond", desc: "Descendre plus bas, talons au sol",
    duree_travail: 40, duree_repos: 10,
    exercices: ["Flexion dorsale genou au mur", "Étirement mollet au mur", "90/90 hanche", "Papillon (adducteurs)", "Accroupi profond"],
  },
  {
    nom: "Après la course", desc: "Mollets, ischios et hanches, à faire le soir",
    duree_travail: 40, duree_repos: 10,
    exercices: ["Étirement mollet au mur", "Étirement ischio-jambiers allongé", "Étirement fléchisseur de hanche", "Pigeon", "Posture de l'enfant"],
  },
  {
    nom: "Réveil express", desc: "Tout le corps en 5 minutes, le matin",
    duree_travail: 30, duree_repos: 5,
    exercices: ["Chat-vache", "Rotation thoracique à 4 pattes", "Cercles de hanche", "Fentes avec rotation du buste", "Cercles de bras", "Balancés talon-pointe"],
  },
];

// Les étapes que le minuteur enchaîne : [{ nom, cote: null | "gauche" | "droit" }].
export function etapesRoutine(exercices) {
  return (exercices || []).flatMap((nom) =>
    MOBILITE_DEUX_COTES.has(nom) ? [{ nom, cote: "gauche" }, { nom, cote: "droit" }] : [{ nom, cote: null }]);
}

// Durée totale en secondes (efforts + repos entre exercices + changements de côté).
export function dureeRoutine({ exercices, duree_travail, duree_repos }) {
  const etapes = etapesRoutine(exercices);
  if (!etapes.length) return 0;
  const travail = Number(duree_travail) || 30;
  const repos = Number(duree_repos) || 0;
  const cotes = etapes.filter((e) => e.cote === "droit").length;
  return etapes.length * travail + (exercices.length - 1) * repos + cotes * CHANGEMENT_COTE;
}

export function formatDureeRoutine(secondes) {
  const min = Math.round(secondes / 60);
  return min < 1 ? `${secondes} s` : `${min} min`;
}

// « 7 exercices · 9 min » pour les cartes de routine.
export function resumeRoutine(r) {
  const n = (r.exercices || []).length;
  return `${n} exercice${n > 1 ? "s" : ""} · ${formatDureeRoutine(dureeRoutine(r))}`;
}
