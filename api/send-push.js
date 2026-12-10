import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';
import { profilAppelant } from './_lib/appelant.js';

// Variables d'environnement Vercel nécessaires. Si l'une manque, on le dit clairement
// au lieu de faire planter la fonction au chargement (erreur 500 muette).
const VARIABLES = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
const manquantes = VARIABLES.filter((v) => !process.env[v]);

let supabase = null;
let configErreur = manquantes.length ? 'Variables Vercel manquantes : ' + manquantes.join(', ') : null;
if (!configErreur) {
  try {
    webpush.setVapidDetails('mailto:contact@coach-paw.app', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  } catch (e) {
    configErreur = 'Clés VAPID invalides : ' + e.message;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  if (configErreur) {
    console.error(configErreur);
    return res.status(500).json({ error: configErreur });
  }

  const { clientId, coachId, titre, message, manuel } = req.body || {};

  if (!titre || !message || (!clientId && !coachId)) {
    return res.status(400).json({ error: 'Paramètres manquants' });
  }

  const profilId = clientId || coachId;

  // Sécurité : seule une personne connectée peut envoyer, et seulement à quelqu'un de lié
  // à elle (elle-même, son coach, ou un de ses clients). Sinon n'importe qui pourrait
  // envoyer des notifications à tes clients en devinant leur identifiant.
  const moi = await profilAppelant(supabase, req);
  if (!moi) return res.status(401).json({ error: 'Session expirée : reconnecte-toi' });
  if (profilId !== moi.id) {
    const { data: cible } = await supabase.from('profils').select('id, coach_id').eq('id', profilId).maybeSingle();
    const autorise = cible && (
      (moi.role === 'coach' && cible.coach_id === moi.id) || // le coach écrit à son client
      (moi.coach_id && cible.id === moi.coach_id)           // le client prévient son coach
    );
    if (!autorise) return res.status(403).json({ error: 'Envoi non autorisé' });
  }

  try {
    // Un profil peut avoir ses notifications automatiques coupées par le coach
    // (notifications_actives = false) : dans ce cas on n'envoie rien du tout.
    const { data: profil } = await supabase.from('profils').select('*').eq('id', profilId).single();
    // Un message écrit à la main par le coach (manuel) passe quand même.
    if (!manuel && profil && profil.notifications_actives === false) {
      return res.status(200).json({ sent: 0, total: 0, raison: 'Notifications automatiques coupées pour ce profil' });
    }
    // Clients en autonomie : pas de notifications automatiques (seulement tes messages écrits à la main)
    if (!manuel && profil && profil.suivi === 'autonome') {
      return res.status(200).json({ sent: 0, total: 0, raison: 'Client en autonomie : notifications automatiques coupées' });
    }

    let query = supabase.from('push_subscriptions').select('*');
    query = clientId ? query.eq('profil_id', clientId) : query.eq('profil_id', coachId);
    const { data: subscriptions, error } = await query;

    if (error) throw error;
    if (!subscriptions || subscriptions.length === 0) {
      return res.status(200).json({ sent: 0, total: 0, raison: 'Aucun appareil abonné pour ce profil' });
    }

    const payload = JSON.stringify({ title: titre, body: message, url: '/' });

    const results = await Promise.allSettled(
      subscriptions.map((sub) =>
        webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.keys_p256dh, auth: sub.keys_auth },
          },
          payload
        )
      )
    );

    // Nettoyage : supprime les abonnements expirés/invalides (code 410 Gone)
    const expiredIds = [];
    results.forEach((r, i) => {
      if (r.status === 'rejected' && (r.reason?.statusCode === 410 || r.reason?.statusCode === 404)) {
        expiredIds.push(subscriptions[i].id);
      }
    });
    if (expiredIds.length > 0) {
      await supabase.from('push_subscriptions').delete().in('id', expiredIds);
    }

    const sent = results.filter((r) => r.status === 'fulfilled').length;
    const echecs = results
      .filter((r) => r.status === 'rejected')
      .map((r) => ({ code: r.reason?.statusCode || null, detail: String(r.reason?.body || r.reason?.message || '').slice(0, 200) }));
    if (echecs.length) console.error('send-push échecs', profilId, echecs);
    // 401/403 sur tous les appareils = la clé VAPID privée de Vercel ne correspond pas à la clé publique de l'app.
    const vapid = echecs.some((e) => e.code === 401 || e.code === 403);
    return res.status(200).json({
      sent, total: subscriptions.length, echecs,
      raison: sent === 0 && vapid ? 'Clés VAPID différentes entre Vercel et l\'app (erreur 403)' : null,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Erreur envoi notification push : ' + (err.message || err) });
  }
}
