import { randomInt } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { profilAppelant } from './_lib/appelant.js';

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Sans caractères ambigus (0/O, 1/l/I) pour être dicté ou recopié facilement
const CARACTERES = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const genererMotDePasse = (longueur = 10) =>
  Array.from({ length: longueur }, () => CARACTERES[randomInt(CARACTERES.length)]).join('');

// Le coach génère un nouveau mot de passe pour UN DE SES clients.
// Le mot de passe est créé ici (côté serveur), jamais choisi par le navigateur,
// et le compte visé est retrouvé dans la base à partir du profil : on ne fait
// jamais confiance à un identifiant de compte envoyé par le navigateur.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const moi = await profilAppelant(supabaseAdmin, req);
  if (!moi || moi.role !== 'coach') return res.status(403).json({ error: 'Réservé au coach connecté' });

  const { profilId } = req.body || {};
  if (!profilId) return res.status(400).json({ error: 'profilId manquant' });

  const { data: cible } = await supabaseAdmin
    .from('profils')
    .select('id, role, coach_id, auth_user_id')
    .eq('id', profilId)
    .maybeSingle();
  if (!cible || cible.role !== 'client' || cible.coach_id !== moi.id) {
    return res.status(403).json({ error: 'Ce client ne fait pas partie des tiens' });
  }
  if (!cible.auth_user_id) {
    return res.status(400).json({ error: "Ce client n'a pas de compte de connexion" });
  }

  try {
    const motDePasse = genererMotDePasse();
    const { error } = await supabaseAdmin.auth.admin.updateUserById(cible.auth_user_id, { password: motDePasse });
    if (error) throw error;
    return res.status(200).json({ motDePasse });
  } catch (err) {
    console.error('Réinitialisation mot de passe :', err);
    return res.status(500).json({ error: err.message || 'Erreur réinitialisation du mot de passe' });
  }
}
