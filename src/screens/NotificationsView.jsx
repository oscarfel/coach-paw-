import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { Card, IconBadge, PillButton, SectionHead } from "../components/ui";
import { appelApi } from "../lib/api";
import { lireEnvoiPush } from "../lib/push";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";

export function NotificationsView({ coachId, clients, fireToast }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [targetClientId, setTargetClientId] = useState("tous");
  const [titre, setTitre] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [mode, setMode] = useState("maintenant"); // "maintenant" | "programmer"
  const [dateProgrammee, setDateProgrammee] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from("notifications").select("*").eq("coach_id", coachId).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      setNotifications(data || []);
    } catch (err) {
      console.error(err);
      fireToast("Erreur chargement notifications");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [coachId]);

  const send = async () => {
    if (!titre.trim() || !message.trim()) { fireToast("Ajoute un titre et un message"); return; }
    if (mode === "programmer" && !dateProgrammee) { fireToast("Choisis une date et une heure"); return; }
    setSending(true);
    try {
      // « Tous » = clients en suivi : les clients en autonomie ne reçoivent pas les envois groupés
      const targetIds = targetClientId === "tous" ? clients.filter((c) => c.suivi !== "autonome").map((c) => c.id) : [targetClientId];
      const programmee = mode === "programmer";
      const dateISO = programmee ? new Date(dateProgrammee).toISOString() : null;

      const rows = targetIds.map((clientId) => ({
        coach_id: coachId, client_id: clientId, titre, message, lu: false,
        date_prevue: dateISO, envoyee: !programmee,
      }));
      if (rows.length > 0) {
        const { error } = await supabase.from("notifications").insert(rows);
        if (error) throw error;
      }

      if (!programmee) {
        // Envoi immédiat : déclenche le push et compte les téléphones réellement atteints
        const resultats = await Promise.all(
          targetIds.map((clientId) =>
            appelApi("/api/send-push", ({ clientId, titre, message, manuel: true })
            ).then(lireEnvoiPush).catch(() => ({ sent: 0, total: 0, erreur: "Serveur de notifications injoignable" }))
          )
        );
        const erreur = resultats.find((r) => r.erreur);
        const telephones = resultats.reduce((n, r) => n + (r.sent || 0), 0);
        const sansNotif = resultats.filter((r) => !r.erreur && !r.sent).length;
        if (erreur && telephones === 0) fireToast("Message enregistré, mais push en échec : " + erreur.erreur);
        else if (telephones === 0) fireToast(targetIds.length > 1 ? "Message enregistré · aucun client n'a les notifications activées" : "Message enregistré · ce client n'a pas les notifications activées");
        else fireToast("Envoyé sur " + telephones + " téléphone" + (telephones > 1 ? "s" : "") + (sansNotif ? " · " + sansNotif + " client" + (sansNotif > 1 ? "s" : "") + " sans notifications" : ""), "green");
      } else {
        fireToast("Notification programmée pour le " + new Date(dateProgrammee).toLocaleString("fr-FR"), "green");
      }
      setTitre("");
      setMessage("");
      setDateProgrammee("");
      load();
    } catch (err) {
      console.error(err);
      fireToast("Erreur envoi notification");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 14 }}>
        Envoie une notification tout de suite, ou programme-la pour qu'elle parte automatiquement à une date et une heure précises (ex : rappel du bilan chaque dimanche soir).
      </div>
      <Card style={{ marginBottom: 20 }}>
        <SectionHead icon={Bell} title="Nouvelle notification" />
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <select
            value={targetClientId}
            onChange={(e) => setTargetClientId(e.target.value)}
            style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5 }}
          >
            <option value="tous">Tous mes clients en suivi</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>
            ))}
          </select>
          <input type="text" value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Titre" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5 }} />
          <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Message" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, resize: "none" }} />

          <div style={{ display: "flex", gap: 8 }}>
            <PillButton active={mode === "maintenant"} onClick={() => setMode("maintenant")} style={{ flex: 1, textAlign: "center" }}>Envoyer maintenant</PillButton>
            <PillButton active={mode === "programmer"} onClick={() => setMode("programmer")} style={{ flex: 1, textAlign: "center" }}>Programmer</PillButton>
          </div>

          {mode === "programmer" && (
            <input
              type="datetime-local"
              value={dateProgrammee}
              onChange={(e) => setDateProgrammee(e.target.value)}
              style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5 }}
            />
          )}

          <button onClick={send} disabled={sending} style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)", opacity: sending ? 0.6 : 1 }}>
            {sending ? "Envoi..." : mode === "programmer" ? "Programmer l'envoi" : "Envoyer"}
          </button>
        </div>
      </Card>

      {loading ? (
        <div style={{ color: C.textOnBgMuted, textAlign: "center", padding: 20 }}>Chargement...</div>
      ) : notifications.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {notifications.map((n) => {
            const c = clients.find((cl) => cl.id === n.client_id);
            return (
              <Card key={n.id} style={{ padding: 14, display: "flex", gap: 12, alignItems: "flex-start", textAlign: "left" }}>
                <IconBadge icon={Bell} color={n.lu ? "#7C88AD" : "#F5C542"} size={40} iconSize={19} />
                <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 16, color: C.text, fontWeight: 800 }}>{n.titre}</div>
                <div style={{ fontSize: 14, color: C.textMuted, marginTop: 3, lineHeight: 1.4 }}>{n.message}</div>
                <div style={{ fontSize: 12.5, color: C.textDim, marginTop: 6 }}>
                  {c ? `${c.prenom} ${c.nom}` : "Client"} · {n.lu ? "Lu" : "Non lu"}
                  {n.type === "relance_inactif" && <span style={{ color: C.amber }}> · Relance auto</span>}
                  {n.type === "rapport_hebdo" && <span style={{ color: C.green }}> · Rapport hebdo</span>}
                  {n.type === "rappel_bilan" && <span style={{ color: C.blue }}> · Rappel bilan</span>}
                  {n.type === "nouveau_bilan" && <span style={{ color: C.green }}> · Nouveau bilan reçu</span>}
                  {n.type?.startsWith("stagnation_") && <span style={{ color: C.red }}> · Stagnation</span>}
                  {n.type === "resume_quotidien" && <span style={{ color: C.blue }}> · Résumé du jour</span>}
                  {n.type?.startsWith("objectif_poids_") && <span style={{ color: C.green }}> · Objectif atteint</span>}
                  {!n.envoyee && n.date_prevue && (
                    <span style={{ color: C.amber }}> · Programmée pour le {new Date(n.date_prevue).toLocaleString("fr-FR")}</span>
                  )}
                </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
