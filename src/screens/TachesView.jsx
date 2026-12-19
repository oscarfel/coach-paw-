import { Check, ClipboardList, Plus } from "lucide-react";
import { GlisserSupprimer } from "../components/GlisserSupprimer";
import { useEffect, useState } from "react";
import { MiniDatePicker } from "../components/MiniDatePicker";
import { Card, PillButton, SectionHead, SqueletteListe, EtatVide } from "../components/ui";
import { formatDateDisplay } from "../lib/dates";
import { C, FONT_DISPLAY } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

export function TachesView({ coachId, fireToast }) {
  const [taches, setTaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("a_faire");
  const [showForm, setShowForm] = useState(false);
  const [editingTache, setEditingTache] = useState(null);
  const [titre, setTitre] = useState("");
  const [dateEcheance, setDateEcheance] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from("taches").select("*").eq("coach_id", coachId).order("date_echeance", { ascending: true });
      if (error) throw error;
      setTaches(data || []);
    } catch (err) {
      console.error(err);
      fireToast("Erreur chargement tâches");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [coachId]);

  const openNew = () => { setEditingTache(null); setTitre(""); setDateEcheance(""); setShowForm(true); };
  const openEdit = (t) => { setEditingTache(t); setTitre(t.titre); setDateEcheance(t.date_echeance || ""); setShowForm(true); };

  const save = async () => {
    if (!titre.trim()) { fireToast("Ajoute un titre"); return; }
    try {
      if (editingTache) {
        const { error } = await supabase.from("taches").update({ titre, date_echeance: dateEcheance || null }).eq("id", editingTache.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("taches").insert({ coach_id: coachId, titre, date_echeance: dateEcheance || null, statut: "a_faire" });
        if (error) throw error;
      }
      fireToast(editingTache ? "Tâche modifiée" : "Tâche créée", "green");
      setShowForm(false);
      load();
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement tâche");
    }
  };

  const toggleStatut = async (t) => {
    const nouveauStatut = t.statut === "a_faire" ? "termine" : "a_faire";
    try {
      const { error } = await supabase.from("taches").update({ statut: nouveauStatut }).eq("id", t.id);
      if (error) throw error;
      setTaches((prev) => prev.map((x) => (x.id === t.id ? { ...x, statut: nouveauStatut } : x)));
    } catch (err) {
      console.error(err);
      fireToast("Erreur mise à jour");
    }
  };

  const remove = async (id) => {
    if (!(await demanderConfirmation("Veux-tu vraiment supprimer cette tâche ?"))) return;
    try {
      const { error } = await supabase.from("taches").delete().eq("id", id);
      if (error) throw error;
      setTaches((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression");
    }
  };

  const filtered = taches.filter((t) => t.statut === filter);

  return (
    <>
      <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 16, textAlign: "left" }}>
        Gérez vos tâches quotidiennes et suivez leur avancement.
      </div>
      <button
        onClick={openNew}
        style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)" }}
      >
        <Plus size={20} strokeWidth={3} /> Créer une tâche
      </button>

      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <PillButton active={filter === "a_faire"} onClick={() => setFilter("a_faire")} style={{ flex: 1, textAlign: "center" }}>
          À faire ({taches.filter((t) => t.statut === "a_faire").length})
        </PillButton>
        <PillButton active={filter === "termine"} onClick={() => setFilter("termine")} style={{ flex: 1, textAlign: "center" }}>
          Terminées
        </PillButton>
      </div>

      {loading ? (
        <SqueletteListe />
      ) : filtered.length === 0 ? (
        <Card><EtatVide icone={ClipboardList} texte={"Aucune tâche ici"} /></Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((t) => (
            <GlisserSupprimer key={t.id} onSupprimer={() => remove(t.id)}>
              <Card style={{ display: "flex", alignItems: "center", gap: 14, padding: 16, ...(t.statut === "termine" ? { border: "1.5px solid rgba(58,214,160,0.6)", boxShadow: "0 0 18px rgba(58,214,160,0.3), 0 10px 28px rgba(0,0,0,0.4)" } : {}) }}>
                <button
                  onClick={() => toggleStatut(t)}
                  style={{ width: 24, height: 24, borderRadius: "50%", border: `2px solid ${t.statut === "termine" ? C.green : C.cardBorderLight}`, background: t.statut === "termine" ? C.green : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                >
                  {t.statut === "termine" && <Check size={13} color="#FFFFFF" />}
                </button>
                <div style={{ flex: 1, cursor: "pointer" }} onClick={() => openEdit(t)}>
                  <div style={{ fontSize: 16, color: t.statut === "termine" ? C.textMuted : C.text, fontWeight: 700, textAlign: "left", textDecoration: t.statut === "termine" ? "line-through" : "none" }}>{t.titre}</div>
                  {t.date_echeance && <span style={{ display: "inline-block", fontSize: 12.5, color: "#F5C542", fontWeight: 700, background: "rgba(245,197,66,0.14)", borderRadius: 999, padding: "3px 10px", marginTop: 6 }}>{formatDateDisplay(t.date_echeance)}</span>}
                </div>
              </Card>
            </GlisserSupprimer>
          ))}
        </div>
      )}

      {showForm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={() => setShowForm(false)}>
          <Card style={{ width: "100%", maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <SectionHead icon={ClipboardList} title={<>{editingTache ? "Modifier la tâche" : "Nouvelle tâche"}</>} />
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textDim, marginBottom: 5, fontWeight: 600, textTransform: "none" }}>Titre</div>
                <input type="text" value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="ex : Préparer le programme d'Oscar" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13 }} />
              </div>
              <div>
                <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textDim, marginBottom: 5, fontWeight: 600, textTransform: "none" }}>Date d'échéance</div>
                <MiniDatePicker value={dateEcheance} onChange={setDateEcheance} />
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                <button onClick={() => setShowForm(false)} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 0", color: C.textMuted, fontWeight: 600, fontSize: 13 }}>Annuler</button>
                <button onClick={save} style={{ flex: 1, background: C.blue, border: "none", borderRadius: 10, padding: "10px 0", color: "#06171F", fontWeight: 700, fontSize: 13 }}>{editingTache ? "Enregistrer" : "Créer"}</button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
