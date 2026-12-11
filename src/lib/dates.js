// Formate le temps écoulé depuis la première séance d'un client, pour son badge de suivi
// Formate une date de connexion en temps relatif ("à l'instant", "il y a 2h", "il y a 3 j")
export function formatDerniereConnexion(dateIso) {
  const diffMs = Date.now() - new Date(dateIso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `il y a ${heures}h`;
  const jours = Math.floor(heures / 24);
  if (jours === 1) return "hier";
  if (jours < 7) return `il y a ${jours} j`;
  const semaines = Math.floor(jours / 7);
  if (semaines < 5) return `il y a ${semaines} sem.`;
  return `il y a ${Math.floor(jours / 30)} mois`;
}

export function formatDureeSuivi(dateDebutIso) {
  const jours = Math.floor((new Date(todayIso()) - new Date(dateDebutIso)) / 86400000);
  if (jours < 1) return "Jour 1";
  if (jours < 14) return `${jours} j`;
  if (jours < 60) return `${Math.floor(jours / 7)} sem.`;
  if (jours < 365) return `${Math.floor(jours / 30)} mois`;
  return `${Math.floor(jours / 365)} an${jours >= 730 ? "s" : ""}`;
}

export const fmtTime = (s) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
};

export const todayIso = () => new Date().toISOString().slice(0, 10);

// Parse une date en gérant aussi l'ancien format texte "JJ/MM/AAAA" (bug corrigé : les
// bilans étaient enregistrés avec toLocaleDateString("fr-FR"), que new Date() réinterprète
// en MM/JJ/AAAA — jour et mois inversés). Les enregistrements existants dans ce format
// doivent continuer à s'afficher et se trier correctement.
export const parseDateFlexible = (value) => {
  if (!value) return null;
  const str = String(value);
  const frMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (frMatch) {
    const [, jour, mois, annee] = frMatch;
    const d = new Date(Number(annee), Number(mois) - 1, Number(jour));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const formatDateDisplay = (dateStr) => {
  const d = parseDateFlexible(dateStr);
  if (!d) return dateStr;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
};

export const isoLocal = (ms) => {
  const d = new Date(ms);
  return d.toISOString().slice(0, 10);
};
