import { supabase } from "../supabaseClient";

// Appel d'une fonction /api avec le jeton de session : le serveur vérifie qui appelle.
export async function appelApi(url, corps) {
  const { data: { session } } = await supabase.auth.getSession();
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}) },
    body: JSON.stringify(corps),
  });
}

export async function rattraperSeancesOubliees() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return null;
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch("/api/finaliser-seances", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}` },
      signal: ctrl.signal,
    });
    clearTimeout(minuteur);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Suppression vérifiée : Supabase ne renvoie pas d'erreur quand les droits (RLS) bloquent une suppression,
// il renvoie juste 0 ligne. On vérifie donc ce qui a vraiment été supprimé.
export async function supprimerLignes(table, ids) {
  const liste = Array.isArray(ids) ? ids : [ids];
  const { data, error } = await supabase.from(table).delete().in("id", liste).select("id");
  if (error) {
    console.error("Suppression", table, error);
    if (error.code === "23503" || /foreign key/i.test(error.message || "")) return { ok: false, message: "Séance liée à l'historique du client : lance le script SQL « suppression séances » dans Supabase" };
    return { ok: false, message: `Erreur suppression : ${error.message || error.code || "inconnue"}` };
  }
  if (!data || data.length === 0) return { ok: false, message: "La base a refusé la suppression (droits) : lance le script SQL « suppression séances » dans Supabase" };
  return { ok: true, n: data.length };
}

export const SIGNED_URL_EXPIRY = 315360000; // ~10 ans, pour les fichiers sur buckets privés (photos-bilan, documents-coach)
