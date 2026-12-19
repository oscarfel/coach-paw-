import { FileText, Upload, Zap } from "lucide-react";
import { GlisserSupprimer } from "../components/GlisserSupprimer";
import { useEffect, useRef, useState } from "react";
import { Card, IconBadge, SectionHead, SqueletteListe } from "../components/ui";
import { SIGNED_URL_EXPIRY } from "../lib/api";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

export function OutilsView({ coachId, clients, fireToast, section }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [targetClientId, setTargetClientId] = useState("tous");
  const fileRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from("documents_coach").select("*").eq("coach_id", coachId).order("created_at", { ascending: false });
      if (error) throw error;
      setDocuments(data || []);
    } catch (err) {
      console.error(err);
      fireToast("Erreur chargement documents");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [coachId]);

  const upload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fileName = `${coachId}/${Date.now()}_${file.name}`;
      const { error: uploadErr } = await supabase.storage.from("documents-coach").upload(fileName, file);
      if (uploadErr) throw uploadErr;
      const { data: urlData, error: signErr } = await supabase.storage.from("documents-coach").createSignedUrl(fileName, SIGNED_URL_EXPIRY);
      if (signErr) throw signErr;
      const { error } = await supabase.from("documents_coach").insert({
        coach_id: coachId,
        client_id: targetClientId === "tous" ? null : targetClientId,
        nom: file.name,
        url: urlData.signedUrl,
      });
      if (error) throw error;
      fireToast("Document envoyé", "green");
      load();
    } catch (err) {
      console.error(err);
      fireToast("Erreur envoi document");
    } finally {
      setUploading(false);
    }
  };

  const remove = async (id) => {
    if (!(await demanderConfirmation("Veux-tu vraiment supprimer ce document ?"))) return;
    try {
      const { error } = await supabase.from("documents_coach").delete().eq("id", id);
      if (error) throw error;
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression");
    }
  };

  return (
    <>
      {section === "drive" && (
        <>
          <SectionHead icon={FileText} title="Drive" />
          <Card style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13.5, color: C.textMuted, marginBottom: 12 }}>
              Envoie des PDF (programmes, guides, factures...) à un client précis ou à tous tes clients d'un coup.
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <select
                value={targetClientId}
                onChange={(e) => setTargetClientId(e.target.value)}
                style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5 }}
              >
                <option value="tous">Tous mes clients</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => fileRef.current && fileRef.current.click()}
              disabled={uploading}
              style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: uploading ? 0.6 : 1 }}
            >
              <Upload size={16} /> {uploading ? "Envoi..." : "Envoyer un PDF"}
            </button>
            <input ref={fileRef} type="file" accept="application/pdf" style={{ display: "none" }} onChange={(e) => upload(e.target.files[0])} />
          </Card>

          {loading ? (
            <SqueletteListe />
          ) : documents.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
              {documents.map((d) => {
                const c = clients.find((cl) => cl.id === d.client_id);
                return (
                  <GlisserSupprimer key={d.id} onSupprimer={() => remove(d.id)}>
                    <Card style={{ display: "flex", alignItems: "center", gap: 10, padding: 12 }}>
                      <IconBadge icon={FileText} color="#7FA0FF" size={42} iconSize={20} />
                      <div style={{ flex: 1, textAlign: "left" }}>
                        <div style={{ fontSize: 14.5, color: C.text, fontWeight: 600 }}>{d.nom}</div>
                        <div style={{ fontSize: 12.5, color: C.textMuted }}>{c ? `${c.prenom} ${c.nom}` : "Tous les clients"}</div>
                      </div>
                    </Card>
                  </GlisserSupprimer>
                );
              })}
            </div>
          )}
        </>
      )}

      {section === "automatisation" && (
        <>
          <SectionHead icon={Zap} title="Automatisation" />
          <Card>
            <div style={{ fontSize: 14.5, color: C.text, fontWeight: 600, marginBottom: 6 }}>Bientôt disponible</div>
            <div style={{ fontSize: 13.5, color: C.textMuted }}>
              On définira ensemble ce qu'il serait utile d'automatiser (rappels, relances, messages de bienvenue...) une fois que tu auras une idée plus précise de ce qui te ferait gagner du temps au quotidien.
            </div>
          </Card>
        </>
      )}
    </>
  );
}
