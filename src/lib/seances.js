import { supabase } from "../supabaseClient";
import { todayIso } from "./dates";

// Rattrapage des séances non validées : le serveur transforme en vraies séances celles
// dont le client a rempli des séries puis oublié d'appuyer sur « Terminer » (1h sans
// activité). Appelé à l'ouverture de l'app (client) et du tableau de bord (coach), en plus
// du scheduler externe. Silencieux en cas d'échec (ex : en local sans /api).
// ENREGISTREMENT EN DIRECT DES SÉANCES
// Pendant la séance, chaque série remplie est envoyée tout de suite comme une vraie séance
// (tables seances + series), marquée enregistree_auto. Le coach la voit donc même si le
// client n'appuie jamais sur « Terminer ». Quand le client valide, saveSession supprime ce
// brouillon (doublon même programme / même jour) et enregistre la version finale.
// N'utilise que des insertions / suppressions, déjà autorisées pour le client.
export function seriesDepuisLogs(programme, logs) {
  const rows = [];
  for (const ex of programme.exercices || []) {
    const log = logs[ex.id];
    if (!log || !log.sets?.length) continue;
    log.sets.forEach((set, idx) => {
      rows.push({
        exercice_nom: ex.nom,
        poids: Number.isFinite(Number(set.poids)) ? Number(set.poids) : 0,
        reps: Number.isFinite(Number(set.reps)) ? Number(set.reps) : 0,
        rpe: set.rpe === "" || set.rpe == null || Number.isNaN(Number(set.rpe)) ? null : String(set.rpe),
        tempo: set.tempo || "",
        video_url: typeof log.video === "string" && /^https?:/.test(log.video) ? log.video : null,
        numero_serie: idx + 1,
      });
    });
  }
  return rows;
}

// Synchronise UNE seule séance brouillon par séance réelle : la ligne « seances » est créée
// une fois, puis seules les nouvelles séries sont ajoutées (jamais de nouvelle séance à
// chaque série). Une série modifiée après envoi est remplacée seulement si la suppression de
// l'ancienne a bien eu lieu (vérifiée), sinon on garde l'ancienne : jamais de doublon.
// live = { id, date, envoyees: [{ sid, cle, sig }] } (mémorisé dans le téléphone)
export const signatureSerie = (r) => [r.exercice_nom, r.numero_serie, r.poids, r.reps, r.rpe, r.tempo, r.video_url || ""].join("|");

export async function synchroniserBrouillonSeance({ profilId, programme, logs, seconds, dateIso, live }) {
  const rows = seriesDepuisLogs(programme, logs);
  if (!profilId || rows.length === 0) return live || null;
  let id = live?.id || null;
  let envoyees = Array.isArray(live?.envoyees) ? live.envoyees : [];
  const date = live?.date || dateIso || todayIso();

  if (id) {
    const { data: existe, error: errExiste } = await supabase.from("seances").select("id").eq("id", id).maybeSingle();
    if (!errExiste && !existe) { id = null; envoyees = []; } // supprimée entre-temps (validée ailleurs, purgée…)
  }
  if (!id) {
    const base = {
      profil_id: profilId,
      nom_programme: programme.nom,
      programme_id: programme.id || null,
      duree_secondes: Math.max(0, Math.round(seconds || 0)),
      date,
      envoyee_au_coach: true,
    };
    let { data: seance, error } = await supabase.from("seances").insert({ ...base, enregistree_auto: true }).select("id").single();
    if (error && /enregistree_auto/.test(error.message || "")) {
      ({ data: seance, error } = await supabase.from("seances").insert(base).select("id").single());
    }
    if (error) throw error;
    id = seance.id;
    envoyees = [];
  } else {
    supabase.from("seances").update({ duree_secondes: Math.max(0, Math.round(seconds || 0)) }).eq("id", id).then(() => {});
  }

  const cleDe = (r) => `${r.exercice_nom}#${r.numero_serie}`;
  const actuelles = new Map(rows.map((r) => [cleDe(r), r]));
  const parCle = new Map(envoyees.map((e) => [e.cle, e]));
  const aRemplacer = envoyees.filter((e) => !actuelles.has(e.cle) || signatureSerie(actuelles.get(e.cle)) !== e.sig);
  let supprimees = new Set();
  if (aRemplacer.length) {
    const { data: del } = await supabase.from("series").delete().in("id", aRemplacer.map((e) => e.sid)).select("id");
    supprimees = new Set((del || []).map((d) => String(d.id)));
  }
  const gardees = envoyees.filter((e) => !aRemplacer.includes(e) || !supprimees.has(String(e.sid)));
  const clesGardees = new Set(gardees.map((e) => e.cle));
  const nouvelles = rows.filter((r) => !clesGardees.has(cleDe(r)));
  let ajoutees = [];
  if (nouvelles.length) {
    const { data: ins, error: errIns } = await supabase.from("series").insert(nouvelles.map((r) => ({ ...r, seance_id: id }))).select("id");
    if (errIns) throw errIns;
    ajoutees = nouvelles.map((r, k) => ({ sid: ins?.[k]?.id, cle: cleDe(r), sig: signatureSerie(r) })).filter((e) => e.sid != null);
  }
  void parCle;
  return { id, date, envoyees: [...gardees, ...ajoutees] };
}

// La base peut refuser une suppression SANS renvoyer d'erreur (règle RLS absente) : on
// vérifie donc le nombre de lignes réellement supprimées et on lève une erreur claire.
export async function supprimerBrouillonSeance(id) {
  if (!id) return;
  const { error: errSeries } = await supabase.from("series").delete().eq("seance_id", id);
  if (errSeries) throw errSeries;
  const { data, error } = await supabase.from("seances").delete().eq("id", id).select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("Suppression du brouillon refusée par la base (script 20261211_suppression_seances_faites.sql à lancer ?)");
  }
}

// Charge les séries de nombreuses séances sans être tronqué : Supabase ne renvoie que
// 1000 lignes par requête (et dans l'ordre d'insertion, donc les plus ANCIENNES d'abord) —
// c'est ce qui faisait afficher « dernière fois » une séance d'il y a plusieurs semaines.
// On découpe les ids par paquets et on pagine chaque paquet.
export async function chargerSeriesDeSeances(ids) {
  const resultat = [];
  const uniques = [...new Set((ids || []).filter((x) => x != null))];
  for (let i = 0; i < uniques.length; i += 40) {
    const paquet = uniques.slice(i, i + 40);
    for (let debut = 0; ; debut += 1000) {
      const { data, error } = await supabase.from("series").select("*").in("seance_id", paquet).order("id", { ascending: true }).range(debut, debut + 999);
      if (error) { console.error("Chargement des séries :", error.message); break; }
      resultat.push(...(data || []));
      if (!data || data.length < 1000) break;
    }
  }
  return resultat;
}

// Affichage robuste : une seule séance par client / jour / programme (la plus complète,
// la validée en priorité), même si la base contient encore des doublons.
export function dedoublonnerSeances(liste, nbSeries = (x) => (x.series || []).length) {
  const meilleur = new Map();
  for (const x of liste || []) {
    const k = `${x.profil_id}|${String(x.date).slice(0, 10)}|${x.programme_id || x.nom_programme}`;
    const cur = meilleur.get(k);
    if (!cur) { meilleur.set(k, x); continue; }
    const a = nbSeries(x), b = nbSeries(cur);
    if (a > b || (a === b && cur.enregistree_auto && x.enregistree_auto === false)) meilleur.set(k, x);
  }
  const garder = new Set(meilleur.values());
  return (liste || []).filter((x) => garder.has(x));
}
