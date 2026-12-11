
export const JOURS_SEMAINE = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

export const JOURS_SEMAINE_LABEL = { lundi: "Lun", mardi: "Mar", mercredi: "Mer", jeudi: "Jeu", vendredi: "Ven", samedi: "Sam", dimanche: "Dim" };

export const jourDuJourFr = () => JOURS_SEMAINE[(new Date().getDay() + 6) % 7];
