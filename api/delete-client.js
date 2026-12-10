import { createClient } from '@supabase/supabase-js';
import { profilAppelant } from './_lib/appelant.js';

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  // Sécurité : seul le coach connecté peut supprimer, et seulement un de SES clients.
  // Avant, n'importe qui pouvait supprimer n'importe quel compte (même le tien) avec son identifiant.
  const moi = await profilAppelant(supabaseAdmin, req);
  if (!moi || moi.role !== 'coach') return res.status(403).json({ error: 'Réservé au coach connecté' });

  const { profilId } = req.body || {};
  if (!profilId) {
    return res.status(400).json({ error: 'profilId manquant' });
  }
  const { data: cible } = await supabaseAdmin.from('profils').select('id, role, coach_id, auth_user_id').eq('id', profilId).maybeSingle();
  if (!cible || cible.role !== 'client' || cible.coach_id !== moi.id) {
    return res.status(403).json({ error: 'Ce client ne fait pas partie des tiens' });
  }
  const authUserId = cible.auth_user_id; // pris dans la base, jamais dans la requête

  try {
    const { error: profilErr } = await supabaseAdmin.from('profils').delete().eq('id', profilId);
    if (profilErr) throw profilErr;

    if (authUserId) {
      const { error: authErr } = await supabaseAdmin.auth.admin.deleteUser(authUserId);
      if (authErr) console.error('Erreur suppression compte auth (fiche deja supprimee) :', authErr);
    }

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message || 'Erreur suppression client' });
  }
}
