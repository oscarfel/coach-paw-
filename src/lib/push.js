import { supabase } from "../supabaseClient";
import { appelApi } from "./api";

export const VAPID_PUBLIC_KEY = "BDi0UWSmYcnYCJOGerkBTVhTIi7SKCtlwVtrvUNK1dJ0tdntd7aeer_d5FjkDmmwrrRJ8pXxMWeLkZuRT_8GBAE";

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export async function subscribeToPush(profilId, fireToast) {
  try {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      fireToast("Les notifications push ne sont pas supportées sur cet appareil/navigateur");
      return false;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      fireToast("Notifications refusées");
      return false;
    }
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
    }
    const subJson = subscription.toJSON();
    const { error } = await supabase.from("push_subscriptions").upsert(
      { profil_id: profilId, endpoint: subJson.endpoint, keys_p256dh: subJson.keys.p256dh, keys_auth: subJson.keys.auth },
      { onConflict: "profil_id,endpoint" }
    );
    if (error) throw error;
    fireToast("Notifications activées", "green");
    return true;
  } catch (err) {
    console.error(err);
    fireToast("Erreur activation des notifications");
    return false;
  }
}

// Lit la réponse de /api/send-push : { sent, total } ou une erreur lisible.
export async function lireEnvoiPush(res) {
  let j = null;
  try { j = await res.json(); } catch (e) { /* réponse non JSON = la fonction a planté */ }
  if (!res.ok) return { sent: 0, total: 0, erreur: (j && j.error) || ("Serveur de notifications en erreur (" + res.status + ")") };
  return { sent: (j && j.sent) || 0, total: (j && j.total) || 0, erreur: null, raison: j && (j.raison || null) };
}

export function attendre(promesse, ms) {
  return Promise.race([promesse, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

// Re-synchronise l'abonnement push de cet appareil à chaque ouverture de l'app.
// Sans ça, un abonnement expiré (supprimé côté serveur après une erreur 410, ou renouvelé
// par iOS / Chrome) n'était jamais recréé : l'écran affichait « Notifications activées »
// alors que plus aucun téléphone n'était enregistré.
export async function resyncPush(profilId) {
  try {
    if (!profilId || typeof navigator === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return false;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
    const registration = await attendre(navigator.serviceWorker.ready, 8000);
    let subscription = await registration.pushManager.getSubscription();
    // Abonnement créé avec une autre clé VAPID : il ne pourra jamais recevoir, on le refait.
    const cle = subscription && subscription.options && subscription.options.applicationServerKey;
    if (subscription && cle) {
      const a = new Uint8Array(cle), b = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
      if (a.length !== b.length || a.some((v, i) => v !== b[i])) { await subscription.unsubscribe(); subscription = null; }
    }
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
    }
    const j = subscription.toJSON();
    const { error } = await supabase.from("push_subscriptions").upsert(
      { profil_id: profilId, endpoint: j.endpoint, keys_p256dh: j.keys.p256dh, keys_auth: j.keys.auth },
      { onConflict: "profil_id,endpoint" }
    );
    if (error) throw error;
    return true;
  } catch (e) {
    console.warn("resyncPush", e);
    return false;
  }
}

// Envoie une notification test sur les appareils de ce profil et dit ce qui s'est passé.
export async function testerPush(profilId, fireToast) {
  const ok = await resyncPush(profilId);
  if (!ok) { fireToast("Cet appareil n'a pas pu s'abonner aux notifications"); return; }
  try {
    const res = await appelApi("/api/send-push", ({ coachId: profilId, titre: "Test CoWave", message: "Si tu vois ceci, les notifications marchent ✅", manuel: true }));
    const r = await lireEnvoiPush(res);
    if (r.erreur) fireToast(r.erreur);
    else if (r.raison) fireToast(r.raison);
    else if (r.sent > 0) fireToast("Test envoyé sur " + r.sent + " appareil" + (r.sent > 1 ? "s" : "") + " : ferme l'app et regarde", "green");
    else fireToast("Aucun appareil n'a accepté la notification (" + r.total + " enregistré" + (r.total > 1 ? "s" : "") + ")");
  } catch (e) {
    fireToast("Impossible de joindre le serveur de notifications");
  }
}
