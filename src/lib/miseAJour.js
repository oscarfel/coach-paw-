import { registerSW } from "virtual:pwa-register";

// Mise à jour automatique de l'app installée (PWA).
// Sans ça, le téléphone téléchargeait bien la nouvelle version mais gardait l'ancienne à
// l'écran tant que l'app n'était pas complètement fermée (sur iPhone : parfois des jours).
//
// - on vérifie s'il existe une nouvelle version à l'ouverture, à chaque retour dans l'app
//   et toutes les heures ;
// - dès qu'elle est prête, l'app se recharge toute seule (registerType « autoUpdate »).
//   Une séance en cours ne se perd pas : elle est gardée dans le téléphone.
export function activerMisesAJourAuto() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      let derniere = 0;
      const verifier = () => {
        if (Date.now() - derniere < 60 * 1000) return; // pas plus d'une fois par minute
        derniere = Date.now();
        registration.update().catch(() => { /* hors ligne : on réessaiera */ });
      };
      document.addEventListener("visibilitychange", () => { if (!document.hidden) verifier(); });
      setInterval(verifier, 60 * 60 * 1000);
    },
  });
}
