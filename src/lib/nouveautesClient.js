import { supabase } from "../supabaseClient";

// ---------------------------------------------------------------------------
// Cloche « Nouveautés » du client : ce que le coach lui a envoyé depuis la dernière
// ouverture de la cloche (recettes, séances, notes, documents, listes de courses).
// La date de dernière ouverture est gardée dans profils.client_vu_le (partagée entre
// appareils), avec une copie locale en secours si la colonne n'existe pas encore.

const cleLocale = (profilId) => `client_vu_le_${profilId}`;

export function dateVuClient(profilRow) {
  let local = null;
  try { local = localStorage.getItem(cleLocale(profilRow?.id)); } catch { /* ignoré */ }
  const base = profilRow?.client_vu_le || null;
  const plusRecente = [local, base].filter(Boolean).sort((a, b) => new Date(b) - new Date(a))[0];
  if (plusRecente) return plusRecente;
  // Première fois : on part de maintenant (pas d'historique), seuls les prochains envois comptent
  const maintenant = new Date().toISOString();
  try { localStorage.setItem(cleLocale(profilRow?.id), maintenant); } catch { /* ignoré */ }
  return maintenant;
}

export async function marquerNouveautesVues(profilId, notesIds) {
  const maintenant = new Date().toISOString();
  try { localStorage.setItem(cleLocale(profilId), maintenant); } catch { /* ignoré */ }
  await supabase.from("profils").update({ client_vu_le: maintenant }).eq("id", profilId); // colonne absente : la copie locale suffit
  if (notesIds?.length) await supabase.from("notifications").update({ lu: true }).in("id", notesIds);
  return maintenant;
}

const apres = (date, depuis) => !!date && new Date(date) > new Date(depuis);
const sansErreur = (r) => (r.error ? { data: [] } : r);

export async function chargerNouveautesPourClient(profilId, coachId, depuis) {
  if (!profilId) return [];
  const maintenant = new Date();
  const [recettesR, progsR, notesR, docsR, listesR] = await Promise.all([
    coachId ? supabase.from("recettes").select("*").eq("coach_id", coachId).then(sansErreur) : { data: [] },
    supabase.from("programmes").select("id, nom, created_at, updated_at, type_seance").eq("profil_id", profilId).then(sansErreur),
    supabase.from("notifications").select("*").eq("client_id", profilId).order("created_at", { ascending: false }).limit(30).then(sansErreur),
    coachId ? supabase.from("documents_coach").select("*").eq("coach_id", coachId).then(sansErreur) : { data: [] },
    coachId ? supabase.from("listes_courses").select("id, nom, client_id, envoyee, updated_at, created_at").eq("coach_id", coachId).then(sansErreur) : { data: [] },
  ]);
  const pourMoi = (r) => !r.client_id || r.client_id === profilId;
  const evts = [];

  for (const n of notesR.data || []) {
    if (n.envoyee === false || (n.date_prevue && new Date(n.date_prevue) > maintenant)) continue;
    // Seulement les messages écrits par le coach : pas les envois automatiques
    // (rapport hebdo, rappel bilan, relance, bienvenue), qui passent déjà en notification push
    if (n.type && n.type !== "note") continue;
    if (!apres(n.created_at, depuis)) continue;
    evts.push({ type: "note", id: n.id, nonLue: !n.lu, quand: n.date_prevue || n.created_at, titre: n.titre || "Message de ton coach", detail: n.message || "", onglet: null });
  }
  for (const r of recettesR.data || []) {
    if (r.envoyee === false || !pourMoi(r)) continue;
    const quand = r.envoyee_le || r.created_at;
    if (apres(quand, depuis)) evts.push({ type: "recette", id: r.id, quand, titre: "Nouvelle recette", detail: r.nom, onglet: "nutrition" });
  }
  for (const p of progsR.data || []) {
    const course = p.type_seance && p.type_seance !== "muscu";
    if (apres(p.created_at, depuis)) evts.push({ type: course ? "course" : "seance", id: p.id, quand: p.created_at, titre: course ? "Nouvelle course" : "Nouvelle séance", detail: p.nom, onglet: "seances" });
    else if (apres(p.updated_at, depuis)) evts.push({ type: course ? "course" : "seance", id: p.id, quand: p.updated_at, titre: "Séance modifiée", detail: p.nom, onglet: "seances" });
  }
  for (const d of docsR.data || []) {
    if (pourMoi(d) && apres(d.created_at, depuis)) evts.push({ type: "document", id: d.id, quand: d.created_at, titre: "Nouveau document", detail: d.titre || d.nom || "", onglet: "profil" });
  }
  for (const l of listesR.data || []) {
    if (l.envoyee !== false && pourMoi(l) && apres(l.updated_at || l.created_at, depuis)) evts.push({ type: "courses", id: l.id, quand: l.updated_at || l.created_at, titre: "Liste de courses", detail: l.nom || "", onglet: "nutrition" });
  }
  return evts.sort((a, b) => new Date(b.quand) - new Date(a.quand));
}

// Il y a 7 jours : la cloche garde les nouveautés de la semaine pour pouvoir les relire
export const ilYaSeptJours = () => new Date(Date.now() - 7 * 864e5).toISOString();

// Nouveautés pas encore validées par le client
export const nonVues = (evts, vu) => evts.filter((e) => (e.type === "note" ? e.nonLue : new Date(e.quand) > new Date(vu)));
