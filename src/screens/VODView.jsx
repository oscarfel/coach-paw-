import { ChevronRight, Dumbbell, VideoOff, Video as VideoIcon, X, Pencil, Video } from "lucide-react";
import { GlisserSupprimer } from "../components/GlisserSupprimer";
import { useEffect, useMemo, useState } from "react";
import { Card, IconBadge, SectionHead, SectionLabel, SqueletteListe, EtatVide } from "../components/ui";
import { VideoPlayer, VideoThumb } from "../components/video";
import { GROUPES_MUSCULAIRES } from "../lib/exercices";
import { C, FONT_DISPLAY } from "../lib/theme";
import { getYouTubeEmbedId } from "../lib/videos";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

// Dossier à part : exercices sans vidéo (ils restent aussi dans leur groupe musculaire)
const EN_ATTENTE = "En attente de vidéo";
const BLEU_CLAIR = "#8CBEFF";

export function VODView({ coachId, fireToast }) {
  const [exercices, setExercices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [nomExercice, setNomExercice] = useState("");
  const [nouvelExVideoUrl, setNouvelExVideoUrl] = useState("");
  const [groupeExercice, setGroupeExercice] = useState(GROUPES_MUSCULAIRES[0]);
  const [editingId, setEditingId] = useState(null);
  const [editingNom, setEditingNom] = useState("");
  const [editingGroupe, setEditingGroupe] = useState(GROUPES_MUSCULAIRES[0]);
  const [selectedGroupeVOD, setSelectedGroupeVOD] = useState(null);
  const [previewVideoUrl, setPreviewVideoUrl] = useState(null);
  const [editingVideoId, setEditingVideoId] = useState(null);
  const [editingVideoUrl, setEditingVideoUrl] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from("exercices_bibliotheque").select("*").eq("coach_id", coachId).order("nom", { ascending: true });
      if (error) throw error;
      setExercices(data || []);
    } catch (err) {
      console.error(err);
      fireToast("Erreur chargement exercices");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [coachId]);

  const upload = async () => {
    if (!nomExercice.trim()) { fireToast("Donne un nom à l'exercice avant de l'ajouter"); return; }
    const lien = nouvelExVideoUrl.trim();
    if (lien && !getYouTubeEmbedId(lien)) {
      fireToast("Lien YouTube non reconnu — colle un lien du type youtube.com/watch?v=... ou youtu.be/...");
      return;
    }
    setUploading(true);
    try {
      const { error } = await supabase.from("exercices_bibliotheque").insert({ coach_id: coachId, nom: nomExercice, video_demo_url: lien || null, groupe_musculaire: groupeExercice });
      if (error) throw error;
      fireToast("Exercice ajouté", "green");
      setNomExercice("");
      setNouvelExVideoUrl("");
      load();
    } catch (err) {
      console.error(err);
      fireToast("Erreur : " + (err.message || "création exercice"));
    } finally {
      setUploading(false);
    }
  };

  const startEdit = (ex) => { setEditingId(ex.id); setEditingNom(ex.nom); setEditingGroupe(ex.groupe_musculaire || GROUPES_MUSCULAIRES[0]); };

  const saveEdit = async () => {
    if (!editingNom.trim()) return;
    try {
      const { error } = await supabase.from("exercices_bibliotheque").update({ nom: editingNom, groupe_musculaire: editingGroupe }).eq("id", editingId);
      if (error) throw error;
      setExercices((prev) => prev.map((ex) => (ex.id === editingId ? { ...ex, nom: editingNom, groupe_musculaire: editingGroupe } : ex)));
      fireToast("Exercice modifié", "green");
      setEditingId(null);
    } catch (err) {
      console.error(err);
      fireToast("Erreur modification");
    }
  };

  const replaceVideo = async (id, url) => {
    const lien = (url || "").trim();
    if (lien && !getYouTubeEmbedId(lien)) {
      fireToast("Lien YouTube non reconnu — colle un lien du type youtube.com/watch?v=... ou youtu.be/...");
      return;
    }
    try {
      const exerciceConcerne = exercices.find((ex) => ex.id === id);
      const { error } = await supabase.from("exercices_bibliotheque").update({ video_demo_url: lien || null }).eq("id", id);
      if (error) throw error;
      setExercices((prev) => prev.map((ex) => (ex.id === id ? { ...ex, video_demo_url: lien || null } : ex)));

      // Propage aussi vers toutes les séances déjà créées avec cet exercice (sinon les clients
      // qui l'avaient déjà dans leur programme gardent l'ancienne version, sans vidéo)
      if (exerciceConcerne) {
        const { error: propagErr } = await supabase
          .from("programme_exercices")
          .update({ video_demo_url: lien || null })
          .eq("nom", exerciceConcerne.nom);
        if (propagErr) console.error("Erreur propagation vidéo:", propagErr);
      }

      fireToast("Vidéo mise à jour partout où l'exercice est utilisé", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur : " + (err.message || "mise à jour vidéo"));
    }
  };

  const remove = async (id) => {
    if (!(await demanderConfirmation("Veux-tu vraiment supprimer cet exercice de la bibliothèque ?"))) return;
    try {
      const { error } = await supabase.from("exercices_bibliotheque").delete().eq("id", id);
      if (error) throw error;
      setExercices((prev) => prev.filter((ex) => ex.id !== id));
      fireToast("Exercice supprimé", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression");
    }
  };

  const groupes = useMemo(() => {
    const map = {};
    for (const ex of exercices) {
      const g = ex.groupe_musculaire || "Autre";
      if (!map[g]) map[g] = [];
      map[g].push(ex);
    }
    return GROUPES_MUSCULAIRES.filter((g) => map[g]).map((g) => [g, map[g]]);
  }, [exercices]);

  const sansVideo = useMemo(() => exercices.filter((ex) => !(ex.video_demo_url || "").trim()), [exercices]);
  const enAttente = selectedGroupeVOD === EN_ATTENTE;
  const exercicesAffiches = enAttente ? sansVideo : (groupes.find(([g]) => g === selectedGroupeVOD)?.[1] || []);

  const renderExerciceRow = (ex) => (
    <GlisserSupprimer key={ex.id} actif={editingId !== ex.id} onSupprimer={() => remove(ex.id)}>
      <Card style={{ padding: 12 }}>
        {editingId === ex.id ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="text" autoFocus value={editingNom} onChange={(e) => setEditingNom(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") saveEdit(); }}
                style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "8px 10px", color: C.text, fontSize: 14.5 }}
              />
              <button onClick={() => setEditingId(null)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={16} /></button>
            </div>
            <select value={editingGroupe} onChange={(e) => setEditingGroupe(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "8px 10px", color: C.text, fontSize: 14.5 }}>
              {GROUPES_MUSCULAIRES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <button onClick={saveEdit} style={{ background: C.blue, border: "none", borderRadius: 8, padding: "8px", color: "#FFFFFF", fontSize: 13.5, fontWeight: 700 }}>Enregistrer</button>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              onClick={() => ex.video_demo_url && setPreviewVideoUrl(ex.video_demo_url)}
              style={{ width: 36, height: 36, borderRadius: 8, background: C.card, border: `1px solid ${C.cardBorderLight}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden", cursor: ex.video_demo_url ? "pointer" : "default" }}
            >
              {ex.video_demo_url ? (
                <VideoThumb url={ex.video_demo_url} />
              ) : (
                <Dumbbell size={16} color={C.textDim} />
              )}
            </div>
            <div style={{ flex: 1, fontSize: 14.5, color: C.text, fontWeight: 600 }}>
              {ex.nom}
              {enAttente && <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 500, marginTop: 2 }}>{ex.groupe_musculaire || "Autre"}</div>}
            </div>
            <button onClick={() => { setEditingVideoId(ex.id); setEditingVideoUrl(ex.video_demo_url || ""); }} style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12.5 }}>
              {ex.video_demo_url ? "Changer vidéo" : "+ Vidéo"}
            </button>
            <button onClick={() => startEdit(ex)} style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 15 }}><Pencil size={15} /></button>
          </div>
        )}
      </Card>
    </GlisserSupprimer>
  );

  return (
    <>
      <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 14 }}>
        Ta bibliothèque d'exercices avec vidéos de démo. Elle est directement utilisée quand tu crées une séance — les exercices que tu ajoutes ici apparaissent dans "Choisir un exercice".
      </div>
      <Card style={{ marginBottom: 20 }}>
        <input
          type="text"
          value={nomExercice}
          onChange={(e) => setNomExercice(e.target.value)}
          placeholder="Nom de l'exercice (ex : Squat barre)"
          style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 10 }}
        />
        <select value={groupeExercice} onChange={(e) => setGroupeExercice(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 10 }}>
          {GROUPES_MUSCULAIRES.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <input
          type="text"
          value={nouvelExVideoUrl}
          onChange={(e) => setNouvelExVideoUrl(e.target.value)}
          placeholder="Lien YouTube non répertorié (optionnel)"
          style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 10 }}
        />
        <button
          onClick={upload}
          disabled={uploading}
          style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)", opacity: uploading ? 0.6 : 1 }}
        >
          {uploading ? "Ajout..." : "+ Ajouter l'exercice"}
        </button>
      </Card>

      {loading ? (
        <SqueletteListe />
      ) : exercices.length === 0 ? (
        <Card><EtatVide icone={Video} texte={"Aucun exercice pour le moment"} /></Card>
      ) : selectedGroupeVOD ? (
        <div>
          <button
            onClick={() => setSelectedGroupeVOD(null)}
            style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(110,150,255,0.4)", borderRadius: 999, color: C.text, fontSize: 14, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4, padding: "8px 16px 8px 10px", marginBottom: 14 }}
          >
            <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> Retour aux groupes
          </button>
          <SectionLabel icon={enAttente ? VideoOff : Dumbbell} onBg>{selectedGroupeVOD}</SectionLabel>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {exercicesAffiches.map(renderExerciceRow)}
            {enAttente && sansVideo.length === 0 && <Card><EtatVide icone={Video} texte={"Tous tes exercices ont une vidéo"} /></Card>}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {sansVideo.length > 0 && (
            <Card onClick={() => setSelectedGroupeVOD(EN_ATTENTE)} style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(140,190,255,0.12)", border: `2px dashed ${BLEU_CLAIR}`, boxShadow: "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left" }}>
                <IconBadge icon={VideoOff} color={BLEU_CLAIR} size={46} iconSize={22} />
                <div>
                  <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, color: BLEU_CLAIR }}>{EN_ATTENTE}</div>
                  <div style={{ fontSize: 13.5, color: C.textMuted, marginTop: 2 }}>{sansVideo.length} exercice{sansVideo.length > 1 ? "s" : ""} sans vidéo</div>
                </div>
              </div>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(140,190,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ChevronRight size={18} color={BLEU_CLAIR} /></div>
            </Card>
          )}
          {groupes.map(([groupe, exs]) => (
            <Card key={groupe} onClick={() => setSelectedGroupeVOD(groupe)} style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left" }}>
                <IconBadge icon={Dumbbell} color="#7FA0FF" size={46} iconSize={22} />
                <div>
                  <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, color: C.text }}>{groupe}</div>
                  <div style={{ fontSize: 13.5, color: C.textMuted, marginTop: 2 }}>{exs.length} exercice{exs.length > 1 ? "s" : ""}</div>
                </div>
              </div>
              <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ChevronRight size={18} color="#9DB8FF" /></div>
            </Card>
          ))}
        </div>
      )}
      {editingVideoId !== null && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 190, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setEditingVideoId(null)}>
          <Card style={{ width: "100%", maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <SectionHead icon={VideoIcon} title="Lien vidéo de l'exercice" />
              <button onClick={() => setEditingVideoId(null)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
            </div>
            <input
              type="text"
              autoFocus
              value={editingVideoUrl}
              onChange={(e) => setEditingVideoUrl(e.target.value)}
              placeholder="Lien YouTube non répertorié"
              style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 12 }}
            />
            <div style={{ display: "flex", gap: 8 }}>
              {editingVideoUrl && (
                <button onClick={() => { setEditingVideoUrl(""); }} style={{ flex: 1, background: "transparent", border: `1px solid ${C.cardBorderLight}`, color: C.red, borderRadius: 10, padding: "10px", fontSize: 14.5, fontWeight: 600 }}>
                  Retirer
                </button>
              )}
              <button
                onClick={async () => { await replaceVideo(editingVideoId, editingVideoUrl); setEditingVideoId(null); }}
                style={{ flex: 1, background: C.blue, border: "none", color: "#FFFFFF", borderRadius: 10, padding: "10px", fontSize: 14.5, fontWeight: 700 }}
              >
                Enregistrer
              </button>
            </div>
          </Card>
        </div>
      )}
      {previewVideoUrl && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 180, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setPreviewVideoUrl(null)}>
          <div style={{ width: "100%", maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
              <button onClick={() => setPreviewVideoUrl(null)} style={{ background: "transparent", border: "none", color: "#FFFFFF" }}><X size={22} /></button>
            </div>
            <VideoPlayer url={previewVideoUrl} />
          </div>
        </div>
      )}
    </>
  );
}
