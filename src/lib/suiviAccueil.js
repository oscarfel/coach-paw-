// Calculs de l'accueil client : prochaine séance, objectif de poids, régularité des séances.
import { parseDateFlexible } from "./dates";
import { JOURS_SEMAINE as JOURS } from "./jours";

const indexJour = (d) => (d.getDay() + 6) % 7; // 0 = lundi
const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const decaler = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const jourIso = (v) => { const d = parseDateFlexible(v); return d ? iso(d) : null; };

// « Aujourd'hui », « Hier », « Il y a 3 j », « Il y a 2 sem. »…
export function ilYA(date, maintenant = new Date()) {
  const d = parseDateFlexible(date);
  if (!d) return "";
  const j = Math.round((decaler(maintenant, 0) - decaler(d, 0)) / 86400000);
  if (j <= 0) return "Aujourd'hui";
  if (j === 1) return "Hier";
  if (j < 7) return `Il y a ${j} j`;
  if (j < 35) return `Il y a ${Math.floor(j / 7)} sem.`;
  if (j < 365) return `Il y a ${Math.max(1, Math.floor(j / 30))} mois`;
  return "Il y a plus d'un an";
}

/* ---------- Prochaine séance ----------
   1. celle prévue aujourd'hui et pas encore faite ; 2. une séance sans jour fixe pas encore
   faite cette semaine ; 3. le prochain jour prévu ; 4. sinon les séances libres reprennent
   la semaine suivante. `faite(p)` : la séance est-elle déjà faite cette semaine. */
export function prochaineSeance(programmes, faite, maintenant = new Date()) {
  const auj = indexJour(maintenant);
  const fixes = (programmes || []).filter((p) => p.jourFixe && JOURS.includes(p.jourFixe)).map((p) => {
    const idx = JOURS.indexOf(p.jourFixe);
    const resteCetteSemaine = idx >= auj && !faite(p);
    // Une course de plan ne vaut que pour sa semaine : elle ne revient pas la semaine d'après
    if (!resteCetteSemaine && p.planSemaine) return null;
    return { programme: p, dans: resteCetteSemaine ? idx - auj : idx - auj + 7 };
  }).filter(Boolean).sort((a, b) => a.dans - b.dans);
  if (fixes[0]?.dans === 0) return { programme: fixes[0].programme, quand: "Aujourd'hui" };
  const libres = (programmes || []).filter((p) => !p.jourFixe);
  const libre = libres.find((p) => !faite(p));
  if (libre) return { programme: libre, quand: "Quand tu veux" };
  if (fixes[0]) {
    const { programme, dans } = fixes[0];
    const jour = majuscule(programme.jourFixe);
    return { programme, quand: dans === 1 ? "Demain" : dans >= 7 ? `${jour} prochain` : jour };
  }
  const reprise = libres.find((p) => !p.planSemaine);
  return reprise ? { programme: reprise, quand: "Semaine prochaine" } : null;
}

/* ---------- Objectif de poids ----------
   Point de départ = première pesée. Si le poids est passé de plus de 2 kg de l'autre côté de
   l'objectif (objectif changé en route, ex : prise de masse puis sèche), le départ devient le
   poids le plus éloigné de ce côté-là : sinon l'objectif serait affiché « atteint » à tort. */
export function avancementPoids({ pesees, actuel, objectif, departProfil }) {
  const a = Number(actuel), o = Number(objectif);
  if (!(a > 0) || !(o > 0)) return { pourcent: 0, atteint: false, prise: false, restant: null };
  const liste = (pesees || []).map(Number).filter((p) => p > 0);
  const premiere = liste[0] || Number(departProfil) || a;
  const cote = Math.sign(a - o); // 1 : au-dessus de l'objectif, -1 : en dessous
  let depart = premiere;
  if (cote !== 0 && Math.sign(premiere - o) !== cote) {
    const ecartMax = Math.max(...[...liste, a].map((p) => (p - o) * cote));
    if (ecartMax > 2) depart = o + ecartMax * cote;
  }
  const maintien = Math.abs(depart - o) < 0.1;
  const atteint = maintien ? Math.abs(a - o) <= 1 : (depart > o ? a <= o : a >= o);
  const pourcent = atteint ? 100 : maintien ? 0 : Math.min(100, Math.max(0, ((depart - a) / (depart - o)) * 100));
  return { pourcent, atteint, prise: a < o, restant: Math.abs(a - o) };
}

/* ---------- Régularité sur 30 jours glissants ----------
   Compare les séances faites aux séances prévues par le programme, programme par programme
   (une séance décalée d'un jour compte quand même ; en faire une deux fois n'en compense pas
   une autre).
   - Aujourd'hui n'est pas compté comme manqué : la journée n'est pas finie.
   - Un programme ne compte qu'à partir du lendemain de sa création.
   - Séance faite avec un ancien programme (remplacé depuis) : comptée comme prévue et faite.
   - Séance sans jour fixe : une par semaine complète (lundi → dimanche).
   programmes : lignes de la table (jour_fixe, plan_semaine, plan_debut, created_at). */
export function regulariteSeances(programmes, seances, maintenant = new Date()) {
  const debut = iso(decaler(maintenant, -30));
  const suivis = (programmes || []).map((p) => ({ ...p, cree: jourIso(p.created_at) || "", faites: 0 }));
  let prevues = 0, faites = 0;
  for (const s of seances || []) {
    const d = String(s.date).slice(0, 10);
    if (d < debut) continue;
    const p = suivis.find((x) => x.id === s.programme_id) || suivis.find((x) => x.nom === s.nom_programme);
    if (p && d >= p.cree) p.faites++;
    else { prevues++; faites++; }
  }
  const jours = Array.from({ length: 30 }, (_, i) => decaler(maintenant, i - 30));
  for (const p of suivis) {
    // Course d'un plan : prévue seulement pendant sa semaine du plan
    let planDe = "", planA = "9999";
    if (p.plan_semaine && p.plan_debut) {
      const d0 = parseDateFlexible(`${String(p.plan_debut).slice(0, 10)}T00:00:00`);
      planDe = iso(decaler(d0, (Number(p.plan_semaine) - 1) * 7));
      planA = iso(decaler(d0, Number(p.plan_semaine) * 7 - 1));
    }
    let n = jours.filter((j) => {
      const d = iso(j);
      if (p.jour_fixe) return JOURS[indexJour(j)] === p.jour_fixe && d > p.cree && d >= planDe && d <= planA;
      // Sans jour fixe : on compte la semaine le dimanche, si elle est entière dans la période
      const lundi = iso(decaler(j, -6));
      return indexJour(j) === 6 && lundi >= debut && lundi > p.cree && d >= planDe && d <= planA;
    }).length;
    if (n === 0 && p.faites > 0) n = 1; // programme tout neuf, déjà fait une fois
    prevues += n;
    faites += Math.min(n, p.faites);
  }
  return { prevues, faites, ratio: prevues > 0 ? faites / prevues : 0 };
}
