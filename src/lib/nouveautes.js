import { Apple, Camera, CheckCircle2, ClipboardList, Dumbbell, Footprints, Target, TrendingUp } from "lucide-react";
import { supabase } from "../supabaseClient";
import { estSeanceCourse, fmtAllureSec, fmtDureeSec } from "./course";
import { objectifsNutritionClientPourDate } from "./nutrition";
import { chargerSeriesDeSeances, dedoublonnerSeances } from "./seances";

// ---------------------------------------------------------------------------
// « Nouveautés » d'un client : ce qu'il a fait depuis la dernière fois que le coach a
// coché « Lu » sur sa fiche (mémorisé sur cet appareil). La fenêtre ne s'ouvre que s'il y
// a du nouveau.
// Le « Lu » est aussi enregistré dans la base (profils.coach_vu_le) pour être partagé entre
// le téléphone et l'ordinateur du coach ; l'appareil garde une copie locale en secours.
export const cleLuCoach = (clientId) => `coach_lu_${clientId}`;

export const vusCoach = {}; // clientId -> date ISO lue en base

export function lireDernierLu(clientId) {
  let local = null;
  try { local = localStorage.getItem(cleLuCoach(clientId)); } catch { /* ignoré */ }
  const base = vusCoach[clientId] || null;
  if (!local) return base;
  if (!base) return local;
  return new Date(base) > new Date(local) ? base : local;
}

export async function synchroniserVus(ids) {
  if (!ids || !ids.length) return;
  const { data, error } = await supabase.from("profils").select("id, coach_vu_le").in("id", ids);
  if (error) return; // colonne pas encore créée : on reste sur la copie locale
  for (const p of data || []) if (p.coach_vu_le) vusCoach[p.id] = new Date(p.coach_vu_le).toISOString();
}

export function marquerLu(clientId) {
  const maintenant = new Date().toISOString();
  try { localStorage.setItem(cleLuCoach(clientId), maintenant); } catch { /* ignoré */ }
  vusCoach[clientId] = maintenant;
  supabase.from("profils").update({ coach_vu_le: maintenant }).eq("id", clientId).then(({ error }) => {
    if (error) console.error("Lu non synchronisé (lance le script SQL « lu partagé ») :", error.message);
  });
}

// Un élément est « nouveau » s'il a été créé après le dernier « Lu ». Sans heure de création
// connue, seule sa date compte (nouveau s'il est daté d'un jour postérieur).
export function estNouveau(row, depuisIso) {
  if (!depuisIso) return true;
  if (row.created_at) return new Date(row.created_at) > new Date(depuisIso);
  return String(row.date || "").slice(0, 10) > depuisIso.slice(0, 10);
}

export const momentDe = (row) => (row.created_at ? new Date(row.created_at) : new Date(`${String(row.date).slice(0, 10)}T12:00:00`));

export function libelleJour(d) {
  const j = new Date(d); j.setHours(0, 0, 0, 0);
  const auj = new Date(); auj.setHours(0, 0, 0, 0);
  const diff = Math.round((auj - j) / 86400000);
  if (diff <= 0) return "Aujourd'hui";
  if (diff === 1) return "Hier";
  if (diff === 2) return "Avant-hier";
  const t = j.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Compare une séance à la précédente du même programme, série par série (séries de travail
// uniquement) : % de séries en progrès + liste des régressions détaillées.
export async function analyserProgressionSeance(clientId, seance, seriesSeance, echauffementParNom) {
  let q = supabase.from("seances").select("id, date, programme_id, nom_programme").eq("profil_id", clientId).lt("date", String(seance.date).slice(0, 10)).order("date", { ascending: false }).limit(6);
  q = seance.programme_id ? q.eq("programme_id", seance.programme_id) : q.eq("nom_programme", seance.nom_programme);
  const { data: precedentes } = await q;
  if (!precedentes || precedentes.length === 0) return { premiere: true };
  const seriesPrec = await chargerSeriesDeSeances(precedentes.map((p) => p.id));
  const parSeance = {};
  for (const r of seriesPrec) (parSeance[r.seance_id] = parSeance[r.seance_id] || []).push(r);
  const precedente = precedentes.find((p) => (parSeance[p.id] || []).length > 0);
  if (!precedente) return { premiere: true };

  const travail = (rows) => {
    const parEx = {};
    for (const r of rows) (parEx[r.exercice_nom] = parEx[r.exercice_nom] || []).push(r);
    for (const nom of Object.keys(parEx)) {
      parEx[nom].sort((a, b) => (a.numero_serie || 0) - (b.numero_serie || 0));
      parEx[nom] = parEx[nom].slice(echauffementParNom[nom] || 0);
    }
    return parEx;
  };
  const actuel = travail(seriesSeance);
  const avant = travail(parSeance[precedente.id]);
  let progres = 0, stagne = 0, regresse = 0;
  const regressions = [];
  const fmt = (r) => `${String(Number(r.poids)).replace(".", ",")} kg × ${Number(r.reps)}`;
  for (const [nom, sets] of Object.entries(actuel)) {
    const ref = avant[nom];
    if (!ref || ref.length === 0) continue;
    const details = [];
    sets.forEach((r, i) => {
      const a = ref[Math.min(i, ref.length - 1)];
      const p = Number(r.poids), mp = Number(a.poids), n = Number(r.reps), mn = Number(a.reps);
      if (p > mp || (p === mp && n > mn)) progres++;
      else if (p === mp && n === mn) stagne++;
      else { regresse++; details.push(`S${i + 1} : ${fmt(a)} → ${fmt(r)}`); }
    });
    if (details.length) regressions.push({ nom, details });
  }
  const total = progres + stagne + regresse;
  return { premiere: total === 0, dateAvant: precedente.date, progres, stagne, regresse, total, pct: total ? Math.round((progres / total) * 100) : 0, regressions };
}

export async function chargerNouveautesClient(clientId, client = null) {
  await synchroniserVus([clientId]);
  const depuis = lireDernierLu(clientId) || new Date(Date.now() - 7 * 86400000).toISOString(); // 1re ouverture : 7 derniers jours
  const jourDepuis = depuis.slice(0, 10);
  const [seancesR, poidsR, repasR, photosR, mensR, bilansR, checkR] = await Promise.all([
    supabase.from("seances").select("*").eq("profil_id", clientId).gte("date", jourDepuis).order("date", { ascending: false }).limit(40),
    supabase.from("poids_historique").select("*").eq("profil_id", clientId).gte("date", jourDepuis),
    supabase.from("repas").select("*").eq("profil_id", clientId).gte("date", jourDepuis).limit(500),
    supabase.from("photos_bilan").select("*").eq("profil_id", clientId).gte("date", jourDepuis),
    supabase.from("mensurations").select("*").eq("profil_id", clientId).gte("date", jourDepuis),
    supabase.from("bilans_semaine").select("*").eq("profil_id", clientId).gte("date", jourDepuis),
    supabase.from("checkins_quotidiens").select("*").eq("profil_id", clientId).gte("date", jourDepuis),
  ]);
  const evts = [];
  const nv = (res) => (res.data || []).filter((r) => estNouveau(r, depuis));

  const seances = nv(seancesR);
  if (seances.length) {
    const series = await chargerSeriesDeSeances(seances.map((s) => s.id));
    const nb = {};
    for (const r of series) nb[r.seance_id] = (nb[r.seance_id] || 0) + 1;
    const { data: progs } = await supabase.from("programmes").select("*, programme_exercices(nom, series_echauffement)").eq("profil_id", clientId);
    const echauffementPour = (seance) => {
      const p = (progs || []).find((x) => x.id === seance.programme_id) || (progs || []).find((x) => x.nom === seance.nom_programme);
      return Object.fromEntries((p?.programme_exercices || []).map((e) => [e.nom, e.series_echauffement || 0]));
    };
    for (const s of dedoublonnerSeances(seances.filter((x) => nb[x.id] > 0 || estSeanceCourse(x)), (x) => (nb[x.id] || 0) + (estSeanceCourse(x) ? 1 : 0))) {
      if (estSeanceCourse(s)) {
        const km = Number(s.distance_km) || 0;
        const allure = km > 0 && s.duree_secondes ? s.duree_secondes / km : null;
        const prog = (progs || []).find((x) => x.id === s.programme_id) || (progs || []).find((x) => x.nom === s.nom_programme);
        evts.push({ type: "course", quand: momentDe(s), titre: `Course « ${s.nom_programme || "Course"} »`,
          detail: [km ? `${String(km).replace(".", ",")} km` : null, s.duree_secondes ? fmtDureeSec(s.duree_secondes) : null, allure ? fmtAllureSec(allure) : null, s.rpe_seance ? `ressenti ${s.rpe_seance}/10` : null].filter(Boolean).join(" · "),
          course: { seance: s, programme: prog || null } });
        continue;
      }
      let analyse = null;
      try { analyse = await analyserProgressionSeance(clientId, s, series.filter((r) => r.seance_id === s.id), echauffementPour(s)); } catch (e) { console.error("Analyse séance :", e); }
      evts.push({ type: "seance", quand: momentDe(s), titre: `Séance « ${s.nom_programme || "Séance"} »`,
        detail: `${nb[s.id]} série${nb[s.id] > 1 ? "s" : ""}${s.duree_secondes ? ` · ${Math.round(s.duree_secondes / 60)} min` : ""}${s.enregistree_auto ? " · non validée" : ""}`, alerte: !!s.enregistree_auto, analyse });
    }
  }
  for (const p of nv(poidsR)) {
    if (!(Number(p.poids) >= 25 && Number(p.poids) <= 300)) continue;
    evts.push({ type: "poids", quand: momentDe(p), titre: "Nouveau poids", detail: `${String(Number(p.poids)).replace(".", ",")} kg` });
  }
  const repasParJour = {};
  for (const r of nv(repasR)) {
    const j = String(r.date).slice(0, 10);
    if (!repasParJour[j]) repasParJour[j] = { n: 0, kcal: 0, prot: 0, gluc: 0, lip: 0, quand: momentDe(r), types: new Set(), date: j };
    const g = repasParJour[j];
    g.n++; g.kcal += Number(r.kcal) || 0; g.prot += Number(r.prot) || 0; g.gluc += Number(r.gluc) || 0; g.lip += Number(r.lip) || 0;
    if (r.type_repas) g.types.add(r.type_repas);
    if (momentDe(r) > g.quand) g.quand = momentDe(r);
  }
  for (const g of Object.values(repasParJour)) {
    // Totaux de TOUTE la journée (pas seulement les aliments ajoutés depuis le dernier « Lu »)
    const jour = (repasR.data || []).filter((r) => String(r.date).slice(0, 10) === g.date);
    const tot = jour.reduce((a, r) => ({ kcal: a.kcal + (Number(r.kcal) || 0), prot: a.prot + (Number(r.prot) || 0), gluc: a.gluc + (Number(r.gluc) || 0), lip: a.lip + (Number(r.lip) || 0) }), { kcal: 0, prot: 0, gluc: 0, lip: 0 });
    evts.push({ type: "nutrition", quand: g.quand, titre: "Nutrition remplie", detail: `${g.n} aliment${g.n > 1 ? "s" : ""}${g.types.size ? ` · ${g.types.size} repas` : ""} · ${Math.round(g.kcal)} kcal`,
      nutrition: { total: tot, objectif: client ? objectifsNutritionClientPourDate(client, g.date) : null } });
  }
  const photosParJour = {};
  for (const p of nv(photosR)) {
    const j = String(p.date).slice(0, 10);
    if (!photosParJour[j]) photosParJour[j] = { n: 0, quand: momentDe(p) };
    photosParJour[j].n++;
  }
  for (const g of Object.values(photosParJour)) evts.push({ type: "photo", quand: g.quand, titre: g.n > 1 ? "Nouvelles photos" : "Nouvelle photo", detail: `${g.n} photo${g.n > 1 ? "s" : ""} de suivi` });
  for (const m of nv(mensR)) evts.push({ type: "mensurations", quand: momentDe(m), titre: "Mensurations mises à jour", detail: "Nouvelles mesures enregistrées" });
  for (const b of nv(bilansR)) evts.push({ type: "bilan", quand: momentDe(b), titre: "Bilan de la semaine envoyé", detail: [b.satisfaction != null ? `Satisfaction ${b.satisfaction}/5` : null, b.motivation != null ? `Motivation ${b.motivation}/5` : null].filter(Boolean).join(" · ") || "À consulter dans Bilans" });
  // Check-ins quotidiens volontairement exclus des nouveautés (peu utiles pour le coach)
  if (false) for (const c of nv(checkR)) evts.push({ type: "checkin", quand: momentDe(c), titre: "Check-in du jour", detail: [c.fatigue != null ? `Fatigue ${c.fatigue}/5` : null, c.sommeil != null ? `Sommeil ${c.sommeil}/5` : null, c.energie != null ? `Énergie ${c.energie}/5` : null].filter(Boolean).join(" · ") });

  evts.sort((a, b) => b.quand - a.quand);
  return evts;
}

// Compteur « +N » de la liste des clients : même règles que la fenêtre « Quoi de neuf ? »
// (nouveau = après le dernier « Lu »), en requêtes groupées pour tous les clients à la fois.
export async function compterNouveautesClients(ids) {
  if (!ids || ids.length === 0) return {};
  await synchroniserVus(ids);
  const depuisPar = {};
  let plusAncien = null;
  for (const id of ids) {
    const d = lireDernierLu(id) || new Date(Date.now() - 7 * 86400000).toISOString();
    depuisPar[id] = d;
    if (!plusAncien || d < plusAncien) plusAncien = d;
  }
  const jour = plusAncien.slice(0, 10);
  const q = (table, cols) => supabase.from(table).select(cols).in("profil_id", ids).gte("date", jour).limit(5000);
  const [seR, poR, reR, phR, meR, biR, chR] = await Promise.all([
    q("seances", "*"),
    q("poids_historique", "*"),
    q("repas", "profil_id, date, created_at"),
    q("photos_bilan", "*"),
    q("mensurations", "*"),
    q("bilans_semaine", "*"),
    q("checkins_quotidiens", "*"),
  ]);
  const res = {};
  const ajouter = (row, type, cleRegroupement = null) => {
    const id = row.profil_id;
    if (!depuisPar[id] || !estNouveau(row, depuisPar[id])) return;
    const r = (res[id] = res[id] || { n: 0, dernier: null, types: {}, vus: new Set() });
    if (cleRegroupement) {
      const k = `${type}|${cleRegroupement}`;
      if (r.vus.has(k)) { const m = momentDe(row); if (m > r.dernier) r.dernier = m; return; }
      r.vus.add(k);
    }
    r.n++;
    r.types[type] = (r.types[type] || 0) + 1;
    const m = momentDe(row);
    if (!r.dernier || m > r.dernier) r.dernier = m;
  };
  for (const x of seR.data || []) ajouter(x, estSeanceCourse(x) ? "course" : "seance", `${String(x.date).slice(0, 10)}|${x.programme_id || x.nom_programme}`);
  for (const x of poR.data || []) if (Number(x.poids) >= 25 && Number(x.poids) <= 300) ajouter(x, "poids");
  for (const x of reR.data || []) ajouter(x, "nutrition", String(x.date).slice(0, 10));
  for (const x of phR.data || []) ajouter(x, "photo", String(x.date).slice(0, 10));
  for (const x of meR.data || []) ajouter(x, "mensurations");
  for (const x of biR.data || []) ajouter(x, "bilan");
  void chR; // check-ins quotidiens : pas comptés dans les nouveautés
  return res;
}

export const LIBELLES_NOUVEAUTE = { course: "course", seance: "séance", poids: "poids", nutrition: "nutrition", photo: "photos", mensurations: "mensurations", bilan: "bilan", checkin: "check-in" };

export const NOUVEAUTE_STYLE = {
  seance: { icon: Dumbbell, color: "#3AD6A0", tab: "programme" },
  course: { icon: Footprints, color: "#3AD6A0", tab: "programme" },
  poids: { icon: TrendingUp, color: "#F5B833", tab: "bilans" },
  nutrition: { icon: Apple, color: "#F28C38", tab: "nutrition" },
  photo: { icon: Camera, color: "#8CBEFF", tab: "bilans" },
  mensurations: { icon: Target, color: "#B794FF", tab: "bilans" },
  bilan: { icon: ClipboardList, color: "#8CBEFF", tab: "bilans" },
  checkin: { icon: CheckCircle2, color: "#7FA0FF", tab: "bilans" },
};
