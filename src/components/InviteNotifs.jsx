import { Bell, X } from "lucide-react";
import { useState } from "react";
import { subscribeToPush } from "../lib/push";
import { C } from "../lib/theme";

// Bandeau qui invite à activer les notifications (coach et clients).
export function InviteNotifs({ profilId, fireToast }) {
  const cle = "cowave_invite_notifs_" + new Date().toISOString().slice(0, 10);
  const ios = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = typeof window !== "undefined" && ((window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true);
  const supporte = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
  const [masque, setMasque] = useState(() => { try { return localStorage.getItem(cle) === "1"; } catch (e) { return false; } });
  const [perm, setPerm] = useState(() => (supporte ? Notification.permission : "unsupported"));
  const fermer = () => { setMasque(true); try { localStorage.setItem(cle, "1"); } catch (e) { /* rien */ } };

  let texte = null, bouton = false;
  if (ios && !standalone) texte = "Pour recevoir les notifications sur iPhone : bouton Partager → « Sur l'écran d'accueil », puis ouvre CoWave depuis l'icône.";
  else if (supporte && perm === "default") { texte = "Active les notifications pour être prévenu même app fermée."; bouton = true; }
  if (!texte || masque) return null;

  return (
    <div style={{ position: "fixed", left: 12, right: 12, top: "calc(env(safe-area-inset-top, 0px) + 10px)", zIndex: 950, display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 16, background: "rgba(16,22,40,0.96)", border: "1px solid rgba(110,150,255,0.55)", boxShadow: "0 8px 28px rgba(0,0,0,0.5)", maxWidth: 520, margin: "0 auto" }}>
      <Bell size={18} color="#8CBEFF" style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, fontSize: 12.5, color: C.text, lineHeight: 1.4 }}>{texte}</div>
      {bouton && (
        <button onClick={async () => { await subscribeToPush(profilId, fireToast); setPerm(Notification.permission); }} style={{ flexShrink: 0, background: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#fff", borderRadius: 10, padding: "8px 12px", fontWeight: 800, fontSize: 12.5 }}>Activer</button>
      )}
      <button onClick={fermer} aria-label="Fermer" style={{ flexShrink: 0, background: "none", border: "none", color: C.textMuted, padding: 4 }}><X size={16} /></button>
    </div>
  );
}
