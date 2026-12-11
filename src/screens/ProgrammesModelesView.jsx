import { Calendar, ChevronRight, Dumbbell, Plus, Trash2, User } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, IconBadge, PillButton, SectionHead, SectionLabel } from "../components/ui";
import { formatDateDisplay } from "../lib/dates";
import { C, FONT_DISPLAY } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { SeanceForm } from "./SeanceForm";

export function ProgrammesModelesView({ coachId, clients, fireToast }) {
  const [modeles, setModeles] = useState([]);
  const [semaines, setSemaines] = useState([]);
  const [ongletActif, setOngletActif] = useState("seances"); // "seances" | "semaines"
  const [loading, setLoading] = useState(true);
  const [formMode, setFormMode] = useState(null); // null | "modele" | "pickClient" | "assign" | "nouvelleSemaine" | "detailSemaine" | "pickClientSemaine"
  const [editingModele, setEditingModele] = useState(null);
  const [assignClientId, setAssignClientId] = useState(null);
  const [selectedSemaine, setSelectedSemaine] = useState(null);
  const [nomSemaine, setNomSemaine] = useState("");
  const [descSemaine, setDescSemaine] = useState("");
  const [savingSemaine, setSavingSemaine] = useState(false);
  const [assigningSemaine, setAssigningSemaine] = useState(false);
  const JOURS_ORDRE_MODELE = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

  const load = async () => {
    setLoading(true);
    try {
      const [modelesRes, semainesRes] = await Promise.all([
        supabase.from("programmes_modeles").select("*").eq("coach_id", coachId).order("created_at", { ascending: false }),
        supabase.from("modeles_semaine").select("*").eq("coach_id", coachId).order("created_at", { ascending: false }),
      ]);
      if (modelesRes.error) throw modelesRes.error;
      if (semainesRes.error) throw semainesRes.error;
      setModeles((modelesRes.data || []).filter((m) => m.type_seance !== "course"));
      setSemaines(semainesRes.data || []);
    } catch (err) {
      console.error(err);
      fireToast("Erreur chargement modèles");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [coachId]);

  const modelesSansSemaine = modeles.filter((m) => !m.modele_semaine_id);
  const modelesDeSemaine = (semaineId) => modeles.filter((m) => m.modele_semaine_id === semaineId);

  const creerSemaine = async () => {
    if (!nomSemaine.trim()) return;
    setSavingSemaine(true);
    try {
      const { data, error } = await supabase.from("modeles_semaine").insert({ coach_id: coachId, nom: nomSemaine, description: descSemaine || null }).select().single();
      if (error) throw error;
      setSemaines((prev) => [data, ...prev]);
      setNomSemaine("");
      setDescSemaine("");
      setFormMode("detailSemaine");
      setSelectedSemaine(data);
      fireToast("Semaine type créée", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur création semaine type");
    } finally {
      setSavingSemaine(false);
    }
  };

  const supprimerSemaine = async (id) => {
    if (!confirm("Supprimer cette semaine type et toutes ses séances ?")) return;
    try {
      const { error } = await supabase.from("modeles_semaine").delete().eq("id", id);
      if (error) throw error;
      setSemaines((prev) => prev.filter((s) => s.id !== id));
      setModeles((prev) => prev.filter((m) => m.modele_semaine_id !== id));
      if (formMode === "detailSemaine") { setFormMode(null); setSelectedSemaine(null); }
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression");
    }
  };

  const assignerSemaineAuClient = async (clientId) => {
    setAssigningSemaine(true);
    try {
      const seancesDeSemaine = modelesDeSemaine(selectedSemaine.id);
      for (const s of seancesDeSemaine) {
        const { data: prog, error: progErr } = await supabase
          .from("programmes")
          .insert({ profil_id: clientId, nom: s.nom, muscle: s.muscle, jour_fixe: s.jour_fixe || null, echauffement_general: s.echauffement_general || null })
          .select()
          .single();
        if (progErr) throw progErr;
        const exercicesRows = (s.exercices || []).map((ex, i) => ({
          programme_id: prog.id, nom: ex.nom, sets: ex.sets, reps_par_serie: JSON.stringify(ex.repsParSerie || []),
          rest: ex.rest, tempo: ex.tempo, rpe: ex.rpe || null, note: ex.note, video_demo_url: ex.videoDemoUrl,
          ordre: ex.ordre ?? i, groupe_superset: ex.groupeSuperset || null,
          type_exercice: ex.type || "muscu", duree_minutes: ex.dureeMinutes || null,
          series_echauffement: ex.echauffement || 0, objectif_reps_max: ex.objectifRepsMax || null,
          objectif_reps_range_par_serie: JSON.stringify(ex.objectifRepsRangeParSerie || null),
        }));
        if (exercicesRows.length > 0) {
          const { error: exErr } = await supabase.from("programme_exercices").insert(exercicesRows);
          if (exErr) throw exErr;
        }
      }
      fireToast(`Semaine type assignée (${seancesDeSemaine.length} séance(s))`, "green");
      setFormMode(null);
      setSelectedSemaine(null);
    } catch (err) {
      console.error(err);
      fireToast("Erreur assignation semaine type : " + (err.message || err.code || "inconnue"));
    } finally {
      setAssigningSemaine(false);
    }
  };

  const remove = async (id) => {
    if (!confirm("Supprimer ce modèle ?")) return;
    try {
      const { error } = await supabase.from("programmes_modeles").delete().eq("id", id);
      if (error) throw error;
      setModeles((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression");
    }
  };

  if (formMode === "modele") {
    return (
      <SeanceForm
        estModele
        coachId={coachId}
        editingProgramme={editingModele}
        modeleSemaineId={selectedSemaine?.id}
        modeleJourFixe={editingModele?.jour_fixe}
        onClose={() => { setFormMode(selectedSemaine ? "detailSemaine" : null); setEditingModele(null); }}
        onCreated={load}
        fireToast={fireToast}
      />
    );
  }

  if (formMode === "assign" && assignClientId) {
    return (
      <SeanceForm
        clientId={assignClientId}
        editingProgramme={{ nom: editingModele.nom, muscle: editingModele.muscle, exercices: editingModele.exercices }}
        onClose={() => { setFormMode(null); setEditingModele(null); setAssignClientId(null); }}
        onCreated={() => fireToast("Programme envoyé au client", "green")}
        fireToast={fireToast}
      />
    );
  }

  if (formMode === "pickClient") {
    return (
      <div>
        <button onClick={() => { setFormMode(null); setEditingModele(null); }} style={{ background: "transparent", border: "none", color: C.textOnBgMuted, fontSize: 13.5, display: "flex", alignItems: "center", gap: 4, marginBottom: 14 }}>
          <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> Retour
        </button>
        <SectionHead icon={User} title={<>Assigner « {editingModele.nom} » à...</>} />
        {clients.length === 0 ? (
          <Card><div style={{ color: C.textMuted, fontSize: 14.5, textAlign: "center" }}>Aucun client pour le moment</div></Card>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
            {clients.map((c) => (
              <Card
                key={c.id}
                onClick={() => { setAssignClientId(c.id); setFormMode("assign"); }}
                style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <span style={{ fontSize: 14, color: C.text, fontWeight: 600 }}>{c.prenom} {c.nom}</span>
                <ChevronRight size={16} color={C.textDim} />
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (formMode === "nouvelleSemaine") {
    return (
      <div>
        <button onClick={() => setFormMode(null)} style={{ background: "transparent", border: "none", color: C.textOnBgMuted, fontSize: 13.5, display: "flex", alignItems: "center", gap: 4, marginBottom: 14 }}>
          <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> Retour
        </button>
        <SectionHead icon={Calendar} title="Nouvelle semaine type" />
        <div style={{ fontSize: 13.5, color: C.textOnBgMuted, marginBottom: 12 }}>
          ex : "Programme épaule faible", "Prise de masse débutant"...
        </div>
        <input
          type="text"
          value={nomSemaine}
          onChange={(e) => setNomSemaine(e.target.value)}
          placeholder="Nom de la semaine type"
          style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 14, marginBottom: 10 }}
        />
        <textarea
          value={descSemaine}
          onChange={(e) => setDescSemaine(e.target.value)}
          placeholder="Description (optionnel)"
          rows={2}
          style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 14.5, resize: "none", marginBottom: 14 }}
        />
        <button onClick={creerSemaine} disabled={savingSemaine || !nomSemaine.trim()} style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)", opacity: savingSemaine || !nomSemaine.trim() ? 0.6 : 1 }}>
          {savingSemaine ? "Création..." : "Créer et ajouter les séances"}
        </button>
      </div>
    );
  }

  if (formMode === "detailSemaine" && selectedSemaine) {
    const seances7 = modelesDeSemaine(selectedSemaine.id);
    return (
      <div>
        <button onClick={() => { setFormMode(null); setSelectedSemaine(null); }} style={{ background: "transparent", border: "none", color: C.textOnBgMuted, fontSize: 13.5, display: "flex", alignItems: "center", gap: 4, marginBottom: 14 }}>
          <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> Retour
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
          <SectionLabel onBg icon={Calendar}>{selectedSemaine.nom}</SectionLabel>
          <button onClick={() => supprimerSemaine(selectedSemaine.id)} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={16} /></button>
        </div>
        {selectedSemaine.description && <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 14 }}>{selectedSemaine.description}</div>}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
          {JOURS_ORDRE_MODELE.map((jour) => {
            const seance = seances7.find((s) => s.jour_fixe === jour);
            return (
              <Card
                key={jour}
                onClick={() => { setEditingModele(seance || { jour_fixe: jour }); setFormMode("modele"); }}
                style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: C.textMuted, textTransform: "capitalize", letterSpacing: 0, marginBottom: 2 }}>{jour}</div>
                  <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 14, color: seance ? C.text : C.textDim }}>{seance ? seance.nom : "Repos — appuyer pour créer"}</div>
                  {seance && (
                    <div style={{ fontSize: 12.5, color: C.textDim, marginTop: 2 }}>
                      {(seance.exercices || []).length} exercices · {(seance.exercices || []).reduce((sum, ex) => sum + (Number(ex.sets) || 0), 0)} séries
                    </div>
                  )}
                </div>
                <ChevronRight size={16} color={C.textMuted} />
              </Card>
            );
          })}
        </div>
        <button
          onClick={() => setFormMode("pickClientSemaine")}
          disabled={seances7.length === 0}
          style={{ width: "100%", background: seances7.length === 0 ? C.surface : C.blue, border: "none", color: seances7.length === 0 ? C.textDim : "#FFFFFF", borderRadius: 12, padding: "13px", fontWeight: 800, fontSize: 14 }}
        >
          Assigner cette semaine type à un client
        </button>
      </div>
    );
  }

  if (formMode === "pickClientSemaine" && selectedSemaine) {
    return (
      <div>
        <button onClick={() => setFormMode("detailSemaine")} style={{ background: "transparent", border: "none", color: C.textOnBgMuted, fontSize: 13.5, display: "flex", alignItems: "center", gap: 4, marginBottom: 14 }}>
          <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> Retour
        </button>
        <SectionHead icon={User} title={<>Assigner « {selectedSemaine.nom} » à...</>} />
        <div style={{ fontSize: 13, color: C.textOnBgMuted, marginBottom: 12 }}>
          Toutes les séances de cette semaine type seront ajoutées au programme du client, avec leurs jours fixes.
        </div>
        {clients.length === 0 ? (
          <Card><div style={{ color: C.textMuted, fontSize: 14.5, textAlign: "center" }}>Aucun client pour le moment</div></Card>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {clients.map((c) => (
              <Card
                key={c.id}
                onClick={() => !assigningSemaine && assignerSemaineAuClient(c.id)}
                style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", opacity: assigningSemaine ? 0.6 : 1 }}
              >
                <span style={{ fontSize: 14, color: C.text, fontWeight: 600 }}>{c.prenom} {c.nom}</span>
                <ChevronRight size={16} color={C.textDim} />
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <PillButton active={ongletActif === "seances"} onClick={() => setOngletActif("seances")} onBg style={{ flex: 1, justifyContent: "center" }}>Séances individuelles</PillButton>
        <PillButton active={ongletActif === "semaines"} onClick={() => setOngletActif("semaines")} onBg style={{ flex: 1, justifyContent: "center" }}>Semaines types</PillButton>
      </div>

      {ongletActif === "seances" ? (
        <>
          <button
            onClick={() => { setEditingModele(null); setSelectedSemaine(null); setFormMode("modele"); }}
            style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 14 }}
          >
            <Plus size={18} /> Créer un modèle
          </button>
          {loading ? (
            <div style={{ color: C.textOnBgMuted, textAlign: "center", padding: 30 }}>Chargement...</div>
          ) : modelesSansSemaine.length === 0 ? (
            <Card><div style={{ color: C.textMuted, fontSize: 14.5, textAlign: "center" }}>Aucun modèle individuel pour le moment</div></Card>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {modelesSansSemaine.map((m) => (
                <Card key={m.id} style={{ padding: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, textAlign: "left" }}>
                    <IconBadge icon={Dumbbell} color="#7FA0FF" size={46} iconSize={22} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 19, color: C.text }}>{m.nom}</div>
                      {m.muscle && <div style={{ fontSize: 13.5, color: C.textMuted, marginTop: 1 }}>{m.muscle}</div>}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "3px 10px" }}>{(m.exercices || []).length} exercices</span>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "3px 10px" }}>{(m.exercices || []).reduce((sum, ex) => sum + (Number(ex.sets) || 0), 0)} séries</span>
                    {m.updated_at && <span style={{ fontSize: 12.5, fontWeight: 600, color: C.textDim, padding: "3px 4px" }}>Modifié le {formatDateDisplay(m.updated_at)}</span>}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => { setEditingModele(m); setFormMode("modele"); }} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 14, padding: "11px 0", color: C.text, fontSize: 14, fontWeight: 600 }}>Modifier</button>
                    <button onClick={() => { setEditingModele(m); setFormMode("pickClient"); }} style={{ flex: 1, background: C.blueSoft, border: "none", borderRadius: 14, padding: "11px 0", color: C.blue, fontSize: 14, fontWeight: 700 }}>Assigner</button>
                    <button onClick={() => remove(m.id)} style={{ background: "transparent", border: "none", color: C.red, padding: "0 8px" }}><Trash2 size={16} /></button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div style={{ fontSize: 13.5, color: C.textOnBgMuted, marginBottom: 12 }}>
            Regroupe plusieurs séances sur 7 jours (ex: "Programme épaule faible") pour les assigner d'un coup à un client.
          </div>
          <button
            onClick={() => setFormMode("nouvelleSemaine")}
            style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 14 }}
          >
            <Plus size={18} /> Créer une semaine type
          </button>
          {loading ? (
            <div style={{ color: C.textOnBgMuted, textAlign: "center", padding: 30 }}>Chargement...</div>
          ) : semaines.length === 0 ? (
            <Card><div style={{ color: C.textMuted, fontSize: 14.5, textAlign: "center" }}>Aucune semaine type pour le moment</div></Card>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {semaines.map((s) => {
                const nbSeances = modelesDeSemaine(s.id).length;
                return (
                  <Card key={s.id} onClick={() => { setSelectedSemaine(s); setFormMode("detailSemaine"); }} style={{ cursor: "pointer", padding: 16, display: "flex", alignItems: "center", gap: 14 }}>
                    <IconBadge icon={Calendar} color="#F5C542" size={46} iconSize={22} />
                    <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 19, color: C.text }}>{s.nom}</div>
                      <div style={{ display: "flex", gap: 4, marginTop: 8 }}>
                        {[0,1,2,3,4,5,6].map((i) => <span key={i} style={{ flex: 1, height: 6, borderRadius: 999, background: i < nbSeances ? "linear-gradient(90deg, #4C7DF0, #F5C542)" : "rgba(255,255,255,0.1)" }} />)}
                      </div>
                      <div style={{ fontSize: 13, color: C.textMuted, marginTop: 6 }}>{nbSeances}/7 jours programmés</div>
                    </div>
                    <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ChevronRight size={18} color="#9DB8FF" /></div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}
