import { supabase } from "../supabaseClient";
import { lundiIso } from "./course";
import { parseDateFlexible, todayIso } from "./dates";
import { JOURS_SEMAINE } from "./jours";
import { objectifsNutritionClientPourDate } from "./nutrition";
import { chargerSeriesDeSeances } from "./seances";

export const isoJour = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x.toISOString().slice(0, 10); };

export const joursEntre = (a, b) => Math.round((new Date(`${isoJour(b)}T12:00:00`) - new Date(`${isoJour(a)}T12:00:00`)) / 86400000);

export const semaineDuPlanAu = (planDebut, dIso) => Math.floor(joursEntre(String(planDebut).slice(0, 10), dIso) / 7) + 1;

export const ajouterJours = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

// Lundi de la semaine affichée par défaut : le lundi matin, on montre encore la semaine qui vient de finir
export function lundiParDefaut() {
  const now = new Date();
  const lundi = lundiIso(now);
  return now.getDay() === 1 && now.getHours() < 12 ? ajouterJours(lundi, -7) : lundi;
}

export const bilanPret = () => { const n = new Date(); return (n.getDay() === 0 && n.getHours() >= 18) || (n.getDay() === 1 && n.getHours() < 12); };

export async function calculerSemaineCoach(clients, lundi) {
  const ids = clients.map((c) => c.id);
  if (!ids.length) return null;
  const fin = ajouterJours(lundi, 6);
  const auj = todayIso();
  const jusqua = fin < auj ? fin : auj;
  const dates = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
  const ecoules = dates.filter((d) => d <= jusqua);
  const [progR, seR, biR, reR, poR] = await Promise.all([
    supabase.from("programmes").select("*").in("profil_id", ids).limit(2000),
    supabase.from("seances").select("id, profil_id, date, programme_id, nom_programme, distance_km").in("profil_id", ids).gte("date", lundi).lte("date", fin).limit(3000),
    supabase.from("bilans_semaine").select("profil_id, date").in("profil_id", ids).limit(3000),
    supabase.from("repas").select("profil_id, date, kcal").in("profil_id", ids).gte("date", lundi).lte("date", fin).limit(8000),
    supabase.from("poids_historique").select("profil_id, poids, date").in("profil_id", ids).gte("date", ajouterJours(lundi, -7)).lte("date", fin).limit(3000),
  ]);
  const par = (rows) => { const m = {}; for (const r of rows || []) (m[r.profil_id] = m[r.profil_id] || []).push(r); return m; };
  const progs = par(progR.data), seances = par(seR.data), bilans = par(biR.data), repas = par(reR.data), poids = par(poR.data);
  const lignes = clients.map((c) => {
    // séances prévues (jours fixes) sur les jours déjà passés de la semaine
    let prevues = 0;
    for (const d of ecoules) {
      const jour = JOURS_SEMAINE[(new Date(`${d}T12:00:00`).getDay() + 6) % 7];
      prevues += (progs[c.id] || []).filter((p) => p.jour_fixe === jour && (!p.plan_semaine || !p.plan_debut || semaineDuPlanAu(p.plan_debut, d) === Number(p.plan_semaine))).length;
    }
    const uniques = new Map();
    for (const s of seances[c.id] || []) uniques.set(`${String(s.date).slice(0, 10)}|${s.programme_id || s.nom_programme}`, s);
    const faites = uniques.size;
    const km = [...uniques.values()].reduce((t, s) => t + (Number(s.distance_km) || 0), 0);
    const bilan = (bilans[c.id] || []).some((b) => { const d = parseDateFlexible(b.date); if (!d) return false; const iso = isoJour(d); return iso >= lundi && iso <= ajouterJours(fin, 1); });
    const repasJours = {};
    for (const r of repas[c.id] || []) { const d = String(r.date).slice(0, 10); repasJours[d] = (repasJours[d] || 0) + (Number(r.kcal) || 0); }
    const joursNotes = Object.keys(repasJours);
    const kcalMoy = joursNotes.length ? joursNotes.reduce((t, d) => t + repasJours[d], 0) / joursNotes.length : null;
    const kcalObj = joursNotes.length ? joursNotes.reduce((t, d) => t + (objectifsNutritionClientPourDate(c, d)?.kcal || 0), 0) / joursNotes.length : null;
    const pts = (poids[c.id] || []).map((p) => ({ d: String(p.date).slice(0, 10), v: Number(p.poids) })).filter((p) => p.v >= 25 && p.v <= 300);
    const moy = (a) => (a.length ? a.reduce((t, p) => t + p.v, 0) / a.length : null);
    const pSem = moy(pts.filter((p) => p.d >= lundi)), pAvant = moy(pts.filter((p) => p.d < lundi));
    const deltaPoids = pSem != null && pAvant != null ? pSem - pAvant : null;
    const obj = Number(c.poids_objectif) || null;
    const versObjectif = deltaPoids == null || !obj || pAvant == null ? null : Math.abs(deltaPoids) < 0.1 ? null : Math.sign(deltaPoids) === Math.sign(obj - pAvant);
    return { client: c, prevues, faites, ratio: prevues ? Math.min(1, faites / prevues) : null, km, bilan, joursNotes: joursNotes.length, kcalMoy, kcalObj, pSem, deltaPoids, versObjectif, records: null };
  });
  const avecPrevues = lignes.filter((l) => l.prevues > 0);
  const prevuesTot = avecPrevues.reduce((t, l) => t + l.prevues, 0);
  const faitesTot = avecPrevues.reduce((t, l) => t + Math.min(l.faites, l.prevues), 0);
  return {
    lundi, fin, nbJours: ecoules.length, lignes,
    seances: { faites: faitesTot, prevues: prevuesTot, total: lignes.reduce((t, l) => t + l.faites, 0) },
    bilans: { recus: lignes.filter((l) => l.bilan).length, total: lignes.length },
    nutrition: lignes.length ? lignes.reduce((t, l) => t + l.joursNotes, 0) / lignes.length : 0,
    seanceIds: (seR.data || []).map((s) => s.id),
  };
}

// Records de la semaine : comme « Quoi de neuf ? », chaque série de travail est comparée à la même
// série de la séance précédente du même programme. Plus de charge, ou même charge avec plus de
// répétitions = 1 record. (12 séries meilleures sur 15 = 12 records.)
export async function calculerRecordsSemaine(ids, lundi) {
  const fin = ajouterJours(lundi, 6);
  const { data: ses } = await supabase.from("seances").select("id, profil_id, date, programme_id, nom_programme").in("profil_id", ids).gte("date", ajouterJours(lundi, -90)).lte("date", fin).limit(6000);
  if (!ses || !ses.length) return {};
  const series = await chargerSeriesDeSeances(ses.map((s) => s.id));
  const parSeance = {};
  for (const r of series) (parSeance[r.seance_id] = parSeance[r.seance_id] || []).push(r);
  // séries d'échauffement par programme et exercice (à ne pas compter)
  const progIds = [...new Set(ses.map((s) => s.programme_id).filter(Boolean))];
  const echauf = {};
  for (let i = 0; i < progIds.length; i += 100) {
    const { data } = await supabase.from("programme_exercices").select("programme_id, nom, series_echauffement").in("programme_id", progIds.slice(i, i + 100));
    for (const pe of data || []) echauf[`${pe.programme_id}|${pe.nom}`] = Number(pe.series_echauffement) || 0;
  }
  const travail = (s) => {
    const parEx = {};
    for (const r of parSeance[s.id] || []) (parEx[r.exercice_nom] = parEx[r.exercice_nom] || []).push(r);
    for (const nom of Object.keys(parEx)) {
      parEx[nom].sort((a, b) => (a.numero_serie || 0) - (b.numero_serie || 0));
      parEx[nom] = parEx[nom].slice(echauf[`${s.programme_id}|${nom}`] || 0);
    }
    return parEx;
  };
  // une séance par client / programme / jour (celle qui a le plus de séries)
  const groupes = {};
  for (const s of ses) {
    if (!(parSeance[s.id] || []).length) continue;
    const k = `${s.profil_id}|${s.programme_id || s.nom_programme}`;
    const g = (groupes[k] = groupes[k] || {});
    const j = String(s.date).slice(0, 10);
    if (!g[j] || (parSeance[s.id] || []).length > (parSeance[g[j].id] || []).length) g[j] = s;
  }
  const res = {};
  for (const g of Object.values(groupes)) {
    const liste = Object.entries(g).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, s]) => s);
    for (let i = 1; i < liste.length; i++) {
      const s = liste[i];
      if (String(s.date).slice(0, 10) < lundi) continue;
      const act = travail(s), avant = travail(liste[i - 1]);
      let n = 0;
      for (const [nom, sets] of Object.entries(act)) {
        const ref = avant[nom];
        if (!ref || !ref.length) continue;
        sets.forEach((r, k) => {
          const a = ref[Math.min(k, ref.length - 1)];
          const p = Number(r.poids) || 0, mp = Number(a.poids) || 0, rep = Number(r.reps) || 0, mrep = Number(a.reps) || 0;
          if (p > mp || (p === mp && rep > mrep)) n++;
        });
      }
      if (n) res[s.profil_id] = (res[s.profil_id] || 0) + n;
    }
  }
  return res;
}
