import { Check, Dumbbell, GripVertical, Plus, Trash2, X, Zap, Footprints, Flame, Target } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CaseChoix, ChoixDeroulant, FeuilleBas, OptionFeuille } from "../components/feuilles";
import { GlisserSupprimer } from "../components/GlisserSupprimer";
import { ExercicePickerInline, RPEPickerModal, RepRangePickerModal, RepoPickerModal, TempoPickerModal } from "../components/muscuChoix";
import { Card, Field, SectionHead } from "../components/ui";
import { supprimerLignes } from "../lib/api";
import { aDejaGlisse } from "../lib/glisser";
import { nouvelIdBloc } from "../lib/ids";
import { JOURS_SEMAINE } from "../lib/jours";
import { ECHAUFFEMENT_PRESETS, couleurRpe, formatRepos, infoFourchette } from "../lib/muscu";
import { inputStyle, ICONE_LIGNE } from "../lib/styles";
import { C, FONT_MONO } from "../lib/theme";
import { getYouTubeEmbedId } from "../lib/videos";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

export function SeanceFormMuscu({ clientId, coachId, coachIdBibliotheque, editingProgramme, estModele, modeleSemaineId, modeleJourFixe, onClose, onCreated, fireToast, entete = null }) {
  const [selectedForSuperset, setSelectedForSuperset] = useState([]); // uids
  const [supersetAnime, setSupersetAnime] = useState(null);

  const toggleSelectForSuperset = (uid) => {
    if (navigator.vibrate) navigator.vibrate(6);
    setSelectedForSuperset((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  };

  // Regroupe les exercices cochés : ils sont rapprochés (à la place du 1er coché) puis liés en superset
  const groupSuperset = () => {
    if (selectedForSuperset.length < 2) {
      fireToast("Sélectionne au moins 2 exercices");
      return;
    }
    const groupNum = Date.now();
    setExercices((prev) => {
      const choisis = prev.filter((ex) => selectedForSuperset.includes(ex.uid));
      const premier = prev.findIndex((ex) => selectedForSuperset.includes(ex.uid));
      const autres = prev.filter((ex) => !selectedForSuperset.includes(ex.uid));
      const avant = prev.slice(0, premier).filter((ex) => !selectedForSuperset.includes(ex.uid)).length;
      const res = [...autres.slice(0, avant), ...choisis.map((ex) => ({ ...ex, groupeSuperset: groupNum })), ...autres.slice(avant)];
      // un ancien superset réduit à 1 exercice redevient un exercice simple
      const compte = {};
      res.forEach((ex) => { if (ex.groupeSuperset) compte[ex.groupeSuperset] = (compte[ex.groupeSuperset] || 0) + 1; });
      return res.map((ex) => (ex.groupeSuperset && compte[ex.groupeSuperset] < 2 ? { ...ex, groupeSuperset: null } : ex));
    });
    setSelectedForSuperset([]);
    setSupersetAnime(groupNum);
    if (navigator.vibrate) navigator.vibrate([12, 40, 12]);
    setTimeout(() => setSupersetAnime((g) => (g === groupNum ? null : g)), 900);
  };

  const degrouperSuperset = (groupeId) => {
    setExercices((prev) => prev.map((ex) => (ex.groupeSuperset === groupeId ? { ...ex, groupeSuperset: null } : ex)));
  };
  const [nom, setNom] = useState(editingProgramme?.nom || "");
  const [muscle, setMuscle] = useState(editingProgramme?.muscle || "");
  const [jourFixe, setJourFixe] = useState(editingProgramme?.jourFixe || editingProgramme?.jour_fixe || "");
  const [echauffementGeneral, setEchauffementGeneral] = useState(editingProgramme?.echauffement_general || "");
  const [expandedIdx, setExpandedIdx] = useState(null);
  const updateExercice = (idx, field, value) => {
    setExercices((prev) => prev.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex)));
  };
  const [exercices, setExercices] = useState(() => {
    const rawList = editingProgramme?.programme_exercices || editingProgramme?.exercices || [];
    return [...rawList].sort((a, b) => (a.ordre || 0) - (b.ordre || 0)).map((ex, i) => ({
      uid: ex.id ? `e${ex.id}` : `n${i}${nouvelIdBloc()}`,
      id: ex.id,
      nom: ex.nom,
      videoDemoUrl: ex.videoDemoUrl || ex.video_demo_url,
      sets: ex.sets,
      repsParSerie: ex.repsParSerie || (ex.reps_par_serie ? JSON.parse(ex.reps_par_serie) : []),
      rest: ex.rest,
      tempo: ex.tempo,
      rpe: ex.rpe,
      note: ex.note,
      groupeSuperset: ex.groupeSuperset || ex.groupe_superset,
      ordre: ex.ordre,
      type: ex.type || ex.type_exercice || "muscu",
      dureeMinutes: ex.dureeMinutes ?? ex.duree_minutes ?? null,
      echauffement: ex.echauffement ?? ex.series_echauffement ?? 0,
      objectifRepsMax: ex.objectifRepsMax ?? ex.objectif_reps_max ?? null,
      objectifRepsRangeParSerie: ex.objectifRepsRangeParSerie || (ex.objectif_reps_range_par_serie ? JSON.parse(ex.objectif_reps_range_par_serie) : []),
    }));
  });
  const [exSets, setExSets] = useState(3);
  const [exRest, setExRest] = useState(90);
  const [saving, setSaving] = useState(false);
  const [exRepsParSerie, setExRepsParSerie] = useState([10, 10, 10]);
  const [exType, setExType] = useState("muscu");
  const [exEchauffement, setExEchauffement] = useState(0);
  const [showRpePickerNew, setShowRpePickerNew] = useState(false);
  const [showTempoPickerNew, setShowTempoPickerNew] = useState(false);
  const [showRepoPickerNew, setShowRepoPickerNew] = useState(false);
  const [showRepoPickerIdx, setShowRepoPickerIdx] = useState(null);
  const [showRpePickerIdx, setShowRpePickerIdx] = useState(null);
  const [showTempoPickerIdx, setShowTempoPickerIdx] = useState(null);
  const [showRangePickerSi, setShowRangePickerSi] = useState(null);
  const [showEchauffementPicker, setShowEchauffementPicker] = useState(false);
  const [showExercicePickerPage, setShowExercicePickerPage] = useState(false);
  const [exDureeMinutes, setExDureeMinutes] = useState(15);
  const [exObjectifRepsRangeParSerie, setExObjectifRepsRangeParSerie] = useState([null, null, null]);
  const [showRangePickerSiNew, setShowRangePickerSiNew] = useState(null);

  useEffect(() => {
    setExRepsParSerie((prev) => {
      const arr = [...prev];
      while (arr.length < exSets) arr.push(10);
      while (arr.length > exSets) arr.pop();
      return arr;
    });
    setExObjectifRepsRangeParSerie((prev) => {
      const arr = [...prev];
      while (arr.length < exSets) arr.push(null);
      while (arr.length > exSets) arr.pop();
      return arr;
    });
  }, [exSets]);
  const [exTempo, setExTempo] = useState("");
  const [exRpe, setExRpe] = useState("");
  const [exNote, setExNote] = useState("");
  const [bibliotheque, setBibliotheque] = useState([]);
  const [showNewExercice, setShowNewExercice] = useState(false);
  const [newExNom, setNewExNom] = useState("");
  const [newExVideoUrl, setNewExVideoUrl] = useState("");
  const [selectedExId, setSelectedExId] = useState("");
  const [showAjoutExercice, setShowAjoutExercice] = useState(false);

  // Bibliothèque : la sienne, plus celle de son coach pour un client autonome (lecture seule,
  // avec les vidéos de démonstration). Les exercices ajoutés vont dans la sienne.
  useEffect(() => {
    if (!coachId) return;
    const ids = [coachId, coachIdBibliotheque].filter(Boolean);
    supabase.from("exercices_bibliotheque").select("*").in("coach_id", ids).order("nom").then(({ data }) => setBibliotheque(data || []));
  }, [coachId, coachIdBibliotheque]);

  const createExercice = async () => {
    if (!newExNom.trim()) return;
    if (newExVideoUrl.trim() && !getYouTubeEmbedId(newExVideoUrl.trim())) {
      fireToast("Lien YouTube non reconnu — colle un lien du type youtube.com/watch?v=... ou youtu.be/...");
      return;
    }
    try {
      const { data, error } = await supabase
        .from("exercices_bibliotheque")
        .insert({ coach_id: coachId, nom: newExNom, video_demo_url: newExVideoUrl.trim() || null })
        .select()
        .single();
      if (error) throw error;
      setBibliotheque((prev) => [...prev, data]);
      setSelectedExId(data.id);
      setNewExNom("");
      setNewExVideoUrl("");
      setShowNewExercice(false);
      fireToast("Exercice ajouté à la bibliothèque", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur : " + (err.message || "création exercice"));
    }
  };

  const addExercice = () => {
    if (!selectedExId) return;
    const ex = bibliotheque.find((b) => b.id === selectedExId);
    if (!ex) return;
    setExercices((prev) => [...prev, {
      uid: nouvelIdBloc(),
      nom: ex.nom, videoDemoUrl: ex.video_demo_url,
      sets: exType === "cardio" ? 1 : exSets,
      repsParSerie: exType === "cardio" ? [0] : exRepsParSerie,
      rest: exRest, tempo: exTempo, rpe: exRpe, note: exNote, ordre: prev.length,
      type: exType, dureeMinutes: exType === "cardio" ? exDureeMinutes : null,
      echauffement: exType === "cardio" ? 0 : (parseInt(exEchauffement) || 0),
      objectifRepsMax: null,
      objectifRepsRangeParSerie: exType === "cardio" ? [] : exObjectifRepsRangeParSerie,
    }]);
    setSelectedExId("");
    setExSets(3);
    setExRepsParSerie([10, 10, 10]);
    setExObjectifRepsRangeParSerie([null, null, null]);
    setExRest(90);
    setExTempo("");
    setExRpe("");
    setExNote("");
    setExType("muscu");
    setExDureeMinutes(15);
    setExEchauffement(0);
  };

  const removeExercice = async (idx) => {
    const nomEx = exercices[idx]?.nom || "cet exercice";
    if (!(await demanderConfirmation(`Veux-tu vraiment supprimer "${nomEx}" de la séance ?`))) return;
    const uid = exercices[idx]?.uid;
    setSelectedForSuperset((prev) => prev.filter((x) => x !== uid));
    setExpandedIdx(null);
    setExercices((prev) => {
      const res = prev.filter((_, i) => i !== idx);
      const compte = {};
      res.forEach((ex) => { if (ex.groupeSuperset) compte[ex.groupeSuperset] = (compte[ex.groupeSuperset] || 0) + 1; });
      return res.map((ex) => (ex.groupeSuperset && compte[ex.groupeSuperset] < 2 ? { ...ex, groupeSuperset: null } : ex));
    });
  };

  // Blocs affichés : un exercice seul, ou un superset (exercices consécutifs du même groupe)
  const unites = useMemo(() => {
    const u = [];
    const vus = new Set();
    exercices.forEach((ex, i) => {
      const g = ex.groupeSuperset;
      const dernier = u[u.length - 1];
      if (g && dernier && dernier.groupe === g) dernier.indices.push(i);
      else {
        u.push({ cle: g ? `g${g}${vus.has(g) ? `-${i}` : ""}` : ex.uid, groupe: g || null, indices: [i] });
        if (g) vus.add(g);
      }
    });
    return u.map((x) => (x.groupe && x.indices.length < 2 ? { ...x, groupe: null, cle: exercices[x.indices[0]].uid } : x));
  }, [exercices]);

  // Glisser-déposer (doigt ou souris) par la poignée — même mécanique que les blocs de course.
  // type "unite" : un exercice seul ou un superset entier ; type "membre" : un exercice à l'intérieur d'un superset.
  const uniteRefs = useRef({});
  const membreRefs = useRef({});
  const [drag, setDrag] = useState(null); // { type, cle, dernierY, dy }
  const ECART = 8;
  const debutDrag = (e, type, cle) => {
    e.preventDefault();
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignoré */ }
    if (navigator.vibrate) navigator.vibrate(10);
    setDrag({ type, cle, dernierY: e.clientY, dy: 0 });
  };
  const bougerDrag = (e) => {
    if (!drag) return;
    let dy = drag.dy + (e.clientY - drag.dernierY);
    const hauteur = (el, ecart) => (el ? el.offsetHeight + ecart : 0);
    if (drag.type === "unite") {
      const idx = unites.findIndex((u) => u.cle === drag.cle);
      const suiv = unites[idx + 1], prec = unites[idx - 1];
      const hS = suiv ? hauteur(uniteRefs.current[suiv.cle], ECART) : 0;
      const hP = prec ? hauteur(uniteRefs.current[prec.cle], ECART) : 0;
      const echanger = (j) => {
        const ordre = unites.map((u) => u.indices);
        [ordre[idx], ordre[j]] = [ordre[j], ordre[idx]];
        setExercices((prev) => ordre.flat().map((k) => prev[k]));
        if (navigator.vibrate) navigator.vibrate(5);
      };
      if (suiv && dy > hS / 2) { echanger(idx + 1); dy -= hS; }
      else if (prec && dy < -hP / 2) { echanger(idx - 1); dy += hP; }
    } else {
      const i = exercices.findIndex((ex) => ex.uid === drag.cle);
      const g = exercices[i]?.groupeSuperset;
      const suiv = exercices[i + 1]?.groupeSuperset === g ? exercices[i + 1] : null;
      const prec = exercices[i - 1]?.groupeSuperset === g ? exercices[i - 1] : null;
      const hS = suiv ? hauteur(membreRefs.current[suiv.uid], 6) : 0;
      const hP = prec ? hauteur(membreRefs.current[prec.uid], 6) : 0;
      const echanger = (j) => {
        setExercices((prev) => { const a = [...prev]; [a[i], a[j]] = [a[j], a[i]]; return a; });
        if (navigator.vibrate) navigator.vibrate(5);
      };
      if (suiv && dy > hS / 2) { echanger(i + 1); dy -= hS; }
      else if (prec && dy < -hP / 2) { echanger(i - 1); dy += hP; }
    }
    setDrag({ ...drag, dernierY: e.clientY, dy });
  };
  const finDrag = () => setDrag(null);

  const listeOrdonnee = () => exercices.map((ex, i) => ({ ...ex, ordre: i }));
  const supprimerSeance = async () => {
    if (!editingProgramme?.id) return;
    if (!(await demanderConfirmation(`Veux-tu vraiment supprimer définitivement la séance « ${editingProgramme.nom || nom} » ?${estModele ? "" : " Le client ne la verra plus dans son programme."}`))) return;
    setSaving(true);
    const res = await supprimerLignes(estModele ? "programmes_modeles" : "programmes", editingProgramme.id);
    setSaving(false);
    if (!res.ok) { fireToast(res.message); return; }
    fireToast("Séance supprimée", "green");
    onCreated && onCreated();
    onClose();
  };
  const submit = async () => {
    const exercices = listeOrdonnee();
    if (!nom.trim() || exercices.length === 0) {
      fireToast("Ajoute un nom et au moins un exercice");
      return;
    }
    try {
      setSaving(true);

      if (estModele) {
        const exercicesJson = exercices.map((ex) => ({
          nom: ex.nom, sets: ex.sets, repsParSerie: ex.repsParSerie, rest: ex.rest,
          tempo: ex.tempo, rpe: ex.rpe, note: ex.note, videoDemoUrl: ex.videoDemoUrl,
          ordre: ex.ordre, groupeSuperset: ex.groupeSuperset || null,
          type: ex.type || "muscu", dureeMinutes: ex.dureeMinutes || null,
          echauffement: ex.echauffement || 0, objectifRepsMax: ex.objectifRepsMax || null,
          objectifRepsRangeParSerie: ex.objectifRepsRangeParSerie || null,
        }));
        if (editingProgramme?.id) {
          const { error } = await supabase.from("programmes_modeles").update({ nom, muscle, exercices: exercicesJson, jour_fixe: modeleJourFixe || null, echauffement_general: echauffementGeneral || null, updated_at: new Date().toISOString() }).eq("id", editingProgramme.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("programmes_modeles").insert({ coach_id: coachId, nom, muscle, exercices: exercicesJson, modele_semaine_id: modeleSemaineId || null, jour_fixe: modeleJourFixe || null, echauffement_general: echauffementGeneral || null });
          if (error) throw error;
        }
        fireToast(editingProgramme?.id ? "Modèle modifié" : "Modèle créé", "green");
        onCreated();
        onClose();
        return;
      }

      let progId;
      if (editingProgramme?.id) {
        const { error: updateErr } = await supabase
          .from("programmes")
          .update({ nom, muscle, jour_fixe: jourFixe || null, echauffement_general: echauffementGeneral || null, updated_at: new Date().toISOString() })
          .eq("id", editingProgramme.id);
        if (updateErr) throw updateErr;
        progId = editingProgramme.id;

        // On ne touche que ce qui a vraiment changé : les exercices déjà existants (avec un id réel)
        // sont mis à jour EN PLACE (leur id ne change pas, donc leur historique reste intact) ;
        // seuls les nouveaux exercices sont insérés, et ceux retirés sont supprimés.
        const exercicesExistants = exercices.filter((ex) => ex.id && typeof ex.id !== "number");
        const exercicesNouveaux = exercices.filter((ex) => !ex.id || typeof ex.id === "number");
        const idsConserves = exercicesExistants.map((ex) => ex.id);

        if (idsConserves.length > 0) {
          await supabase.from("programme_exercices").delete().eq("programme_id", progId).not("id", "in", `(${idsConserves.join(",")})`);
        } else {
          await supabase.from("programme_exercices").delete().eq("programme_id", progId);
        }

        for (const ex of exercicesExistants) {
          const { error: updExErr } = await supabase
            .from("programme_exercices")
            .update({
              nom: ex.nom, sets: ex.sets, reps_par_serie: JSON.stringify(ex.repsParSerie), rest: ex.rest,
              tempo: ex.tempo, rpe: ex.rpe || null, note: ex.note, video_demo_url: ex.videoDemoUrl,
              ordre: ex.ordre, groupe_superset: ex.groupeSuperset || null, type_exercice: ex.type || "muscu",
              duree_minutes: ex.dureeMinutes || null, series_echauffement: ex.echauffement || 0,
              objectif_reps_max: ex.objectifRepsMax || null,
              objectif_reps_range_par_serie: JSON.stringify(ex.objectifRepsRangeParSerie || null),
            })
            .eq("id", ex.id);
          if (updExErr) throw updExErr;
        }

        if (exercicesNouveaux.length > 0) {
          const nouvellesRows = exercicesNouveaux.map((ex) => ({
            programme_id: progId, nom: ex.nom, sets: ex.sets, reps_par_serie: JSON.stringify(ex.repsParSerie),
            rest: ex.rest, tempo: ex.tempo, rpe: ex.rpe || null, note: ex.note, video_demo_url: ex.videoDemoUrl,
            ordre: ex.ordre, groupe_superset: ex.groupeSuperset || null, type_exercice: ex.type || "muscu",
            duree_minutes: ex.dureeMinutes || null, series_echauffement: ex.echauffement || 0,
            objectif_reps_max: ex.objectifRepsMax || null,
            objectif_reps_range_par_serie: JSON.stringify(ex.objectifRepsRangeParSerie || null),
          }));
          const { error: newExErr } = await supabase.from("programme_exercices").insert(nouvellesRows);
          if (newExErr) throw newExErr;
        }

        fireToast("Séance modifiée", "green");
        onCreated();
        onClose();
        return;
      } else {
        const { data: prog, error: progErr } = await supabase
          .from("programmes")
          .insert({ profil_id: clientId, nom, muscle, jour_fixe: jourFixe || null, echauffement_general: echauffementGeneral || null })
          .select()
          .single();
        if (progErr) throw progErr;
        progId = prog.id;
      }
      const rows = exercices.map((ex) => ({
        programme_id: progId,
        nom: ex.nom,
        sets: ex.sets,
        reps_par_serie: JSON.stringify(ex.repsParSerie),
        rest: ex.rest,
        tempo: ex.tempo,
        rpe: ex.rpe || null,
        note: ex.note,
        video_demo_url: ex.videoDemoUrl,
        ordre: ex.ordre,
        groupe_superset: ex.groupeSuperset || null,
        type_exercice: ex.type || "muscu",
        duree_minutes: ex.dureeMinutes || null,
        series_echauffement: ex.echauffement || 0,
        objectif_reps_max: ex.objectifRepsMax || null,
        objectif_reps_range_par_serie: JSON.stringify(ex.objectifRepsRangeParSerie || null),
      }));
      const { error: exErr } = await supabase.from("programme_exercices").insert(rows);
      if (exErr) throw exErr;
      fireToast("Séance créée", "green");
      onCreated();
      onClose();
    } catch (err) {
      console.error(err);
      fireToast("Erreur : " + (err.message || "création séance"));
    } finally {
      setSaving(false);
    }
  };

  const PALETTE_EX = ["#5B8CFF", "#3AD6A0", "#F5B833", "#FF7AA8", "#38C6F4", "#FF9F5A"];
  const VIOLET = "#A78BFA";
  // couleur stable par exercice (ne change pas quand on le déplace)
  const couleurUnite = (u) => {
    const ex = exercices[u.indices[0]];
    if (u.groupe) return VIOLET;
    if (ex?.type === "cardio") return "#3AD6A0";
    const h = String(ex?.uid || "").split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    return PALETTE_EX[h % PALETTE_EX.length];
  };
  const fmtRanges = (ex) => {
    const r = (ex.objectifRepsRangeParSerie || []).filter(Boolean);
    if (!r.length) return null;
    const t = r.map((x) => `${x.min}-${x.max}`);
    return t.every((x) => x === t[0]) ? `${t[0]} reps` : t.join(" / ");
  };
  // Durée estimée : ~45 s par série + repos (dans un superset, on ne se repose qu'après le dernier exercice)
  const estimation = (() => {
    let sec = 0, series = 0;
    exercices.forEach((ex, i) => {
      if (ex.type === "cardio") { sec += (Number(ex.dureeMinutes) || 0) * 60 + (Number(ex.rest) || 0); return; }
      const n = (Number(ex.sets) || 0) + (Number(ex.echauffement) || 0);
      series += Number(ex.sets) || 0;
      const finDeTour = !ex.groupeSuperset || exercices[i + 1]?.groupeSuperset !== ex.groupeSuperset;
      sec += n * 45 + Math.max(0, n - 1) * (finDeTour ? Number(ex.rest) || 0 : 15);
    });
    return { minutes: Math.round(sec / 60 / 5) * 5, series };
  })();
  const etiquette = { fontSize: 12, color: C.textMuted, fontWeight: 700, marginBottom: 5 };
  const champ = { ...inputStyle, padding: "10px 12px", fontSize: 15 };
  const iconBtn = { width: 34, height: 34, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, padding: 0, flexShrink: 0 };
  const segment = (options, valeur, onChange, col) => (
    <div style={{ display: "flex", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: 3, gap: 3 }}>
      {options.map(([v, l]) => (
        <button key={String(v)} type="button" onClick={() => onChange(v)} style={{ flex: 1, padding: "8px 4px", borderRadius: 9, fontSize: 13.5, fontWeight: 800, border: "none",
          color: valeur === v ? "#06171F" : C.textMuted, background: valeur === v ? col : "transparent", transition: "background .15s" }}>{l}</button>
      ))}
    </div>
  );
  const compteur = (valeur, moins, plus) => (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <button type="button" onClick={moins} style={{ ...iconBtn, width: 42, height: 44, fontSize: 20, fontWeight: 800, color: C.text }}>−</button>
      <div style={{ flex: 1, textAlign: "center", ...inputStyle, padding: "10px 0", fontSize: 17, fontWeight: 900, fontFamily: FONT_MONO }}>{valeur}</div>
      <button type="button" onClick={plus} style={{ ...iconBtn, width: 42, height: 44, fontSize: 20, fontWeight: 800, color: C.text }}>+</button>
    </div>
  );
  const grilleFourchettes = (ranges, ouvrir) => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(62px, 1fr))", gap: 6 }}>
      {ranges.map((range, si) => {
        const col = range ? infoFourchette(range)[1] : null;
        return (
          <button key={si} type="button" onClick={() => ouvrir(si)} style={{ borderRadius: 12, padding: "6px 4px 8px", textAlign: "center", background: range ? `${col}1A` : "rgba(255,255,255,0.04)", border: `1.5px solid ${range ? col + "88" : "rgba(255,255,255,0.1)"}` }}>
            <div style={{ fontSize: 11.5, color: C.textDim, fontWeight: 800 }}>S{si + 1}</div>
            <div style={{ fontSize: 13.5, fontWeight: 900, fontFamily: FONT_MONO, color: range ? col : C.textDim }}>{range ? `${range.min}-${range.max}` : "—"}</div>
          </button>
        );
      })}
    </div>
  );
  const optionsJour = [{ value: "", label: "Cycle", desc: "Le client fait les séances dans l'ordre, sans jour fixe" }, ...JOURS_SEMAINE.map((j) => ({ value: j, label: j.charAt(0).toUpperCase() + j.slice(1), desc: "Jour fixe" }))];
  const lignesEchauf = echauffementGeneral.split("\n").filter(Boolean);
  const presetsActifs = ECHAUFFEMENT_PRESETS.filter((p) => lignesEchauf.includes(p.texte));

  // Carte d'un exercice (seul ou dans un superset)
  const carteExercice = (ex, i, badge, col, poignee, glisse, dyMembre) => {
    const coche = selectedForSuperset.includes(ex.uid);
    const ranges = fmtRanges(ex);
    const chip = { fontSize: 11.5, fontWeight: 800, color: C.text, background: "rgba(255,255,255,0.06)", borderRadius: 7, padding: "2px 6px", whiteSpace: "nowrap", display: "inline-flex", gap: 4, alignItems: "baseline" };
    const chipLib = { fontSize: 11, fontWeight: 700, color: C.textDim };
    return (
      <div style={{ borderRadius: 16, background: glisse ? "#1D2650" : coche ? `${VIOLET}14` : "rgba(255,255,255,0.04)", border: `1.5px solid ${glisse || coche ? (coche ? VIOLET : col) : col + "55"}`,
        boxShadow: glisse ? `0 16px 34px rgba(0,0,0,0.55), 0 0 20px ${col}55` : coche ? `0 0 16px ${VIOLET}44` : "none",
        transform: dyMembre != null ? `translateY(${dyMembre}px) scale(1.03)` : "none", transition: dyMembre != null ? "none" : "transform .18s ease, box-shadow .18s, border-color .18s, background .18s",
        position: "relative", zIndex: dyMembre != null ? 6 : 1, animation: "carteIn .25s ease" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "8px 8px 8px 4px" }}>
          <div data-poignee="" onPointerDown={poignee} onPointerMove={bougerDrag} onPointerUp={finDrag} onPointerCancel={finDrag}
            style={{ display: "flex", alignItems: "center", gap: 2, padding: "6px 2px 6px 4px", cursor: glisse ? "grabbing" : "grab", touchAction: "none", flexShrink: 0 }} aria-label="Glisser pour déplacer">
            <GripVertical size={18} color={glisse ? col : C.textDim} />
            <span style={{ minWidth: 26, height: 26, padding: "0 4px", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, color: "#06171F", background: col }}>{badge}</span>
          </div>
          <button type="button" onClick={() => !drag && setExpandedIdx(i)} style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", textAlign: "left", cursor: "pointer", padding: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 900, color: C.text, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ex.nom}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", marginTop: 4 }}>
              {ex.type === "cardio"
                ? <span style={{ fontSize: 14, fontWeight: 900, color: col, marginRight: 3 }}><Footprints size={13} style={ICONE_LIGNE} />{ex.dureeMinutes || 0} min</span>
                : <span style={{ fontSize: 14, fontWeight: 900, color: col, marginRight: 3 }}>{ex.sets} série{ex.sets > 1 ? "s" : ""}{(ex.echauffement || 0) > 0 && <span style={{ fontSize: 12, color: C.amber }}> +{ex.echauffement} éch.</span>}</span>}
              {ranges && <span style={chip}><span style={chipLib}>Reps</span>{ranges.replace(" reps", "")}</span>}
              {Number(ex.rest) > 0 && <span style={chip}><span style={chipLib}>Repos</span>{formatRepos(ex.rest)}</span>}
              {ex.rpe ? <span style={chip}><span style={chipLib}>RPE</span><span style={{ color: couleurRpe(ex.rpe) }}>{String(ex.rpe).replace(".", ",")}</span></span> : null}
              {ex.tempo ? <span style={chip}><span style={chipLib}>Tempo</span><span style={{ fontFamily: FONT_MONO }}>{ex.tempo}</span></span> : null}
            </div>
          </button>
          <button type="button" onClick={() => toggleSelectForSuperset(ex.uid)} aria-label="Sélectionner pour un superset"
            style={{ ...iconBtn, width: 30, height: 30, borderRadius: 999, background: coche ? VIOLET : "rgba(255,255,255,0.05)", border: `1.5px solid ${coche ? VIOLET : "rgba(255,255,255,0.18)"}`, color: coche ? "#170B33" : C.textDim, transition: "all .18s", transform: coche ? "scale(1.08)" : "none" }}>
            {coche ? <Check size={15} strokeWidth={3.5} /> : <Zap size={14} />}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 440, maxHeight: "90vh", overflowY: "auto", overflowX: "hidden", textAlign: "left" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1 }}><SectionHead icon={Dumbbell} title={<>{estModele ? (editingProgramme?.id ? "Modifier le modèle" : "Nouveau modèle") : (editingProgramme?.id ? "Modifier la séance" : "Nouvelle séance de muscu")}</>} /></div>
          <button onClick={onClose} style={iconBtn}><X size={16} /></button>
        </div>
        {entete}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="Nom"><input style={champ} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="ex : Push" /></Field>
            <Field label="Muscles ciblés"><input style={champ} value={muscle} onChange={(e) => setMuscle(e.target.value)} placeholder="ex : Pecs / Épaules" /></Field>
          </div>
          {!estModele && <ChoixDeroulant label="Jour" valeur={jourFixe} onChange={setJourFixe} couleur="#F5B833" options={optionsJour} />}

          <div>
            <CaseChoix label="Échauffement général (optionnel)" valeur={presetsActifs.map((p) => p.label).join(" · ")} placeholder="Choisir un type d'échauffement…" onClick={() => setShowEchauffementPicker(true)} couleur="#F5B833" />
            <textarea value={echauffementGeneral} onChange={(e) => setEchauffementGeneral(e.target.value)} rows={2}
              placeholder="ex : 5 min de vélo + rotations articulaires — ou choisis un type ci-dessus"
              style={{ ...champ, marginTop: 8, fontSize: 13.5, resize: "none" }} />
          </div>
          {showEchauffementPicker && (
            <FeuilleBas titre="Type d'échauffement" sousTitre="Plusieurs choix possibles" couleur="#F5B833" onClose={() => setShowEchauffementPicker(false)}>
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                {ECHAUFFEMENT_PRESETS.map((preset) => {
                  const actif = lignesEchauf.includes(preset.texte);
                  return (
                    <OptionFeuille key={preset.key} multiple actif={actif} couleur="#F5B833" titre={preset.label} desc={preset.description}
                      onClick={() => setEchauffementGeneral((actif ? lignesEchauf.filter((l) => l !== preset.texte) : [...lignesEchauf, preset.texte]).join("\n"))} />
                  );
                })}
              </div>
              <button onClick={() => setShowEchauffementPicker(false)} style={{ width: "100%", marginTop: 14, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFF", borderRadius: 14, padding: 13, fontWeight: 800, fontSize: 15 }}>Valider</button>
            </FeuilleBas>
          )}

          {/* Aperçu de la séance : une barre par série (hauteur = RPE), une couleur par exercice */}
          <div style={{ borderRadius: 16, padding: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: C.textMuted, fontWeight: 700, marginBottom: 8 }}>
              <span>Aperçu</span>
              <span style={{ color: C.text }}>{exercices.length ? `≈ ${estimation.minutes} min · ${exercices.length} exo${exercices.length > 1 ? "s" : ""} · ${estimation.series} séries` : "—"}</span>
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 38 }} aria-hidden>
              {exercices.length === 0 && <span style={{ flex: 1, height: "30%", borderRadius: 4, background: "rgba(255,255,255,0.06)" }} />}
              {unites.map((u, n) => {
                const col = couleurUnite(u, n);
                return (
                  <div key={u.cle} style={{ flex: `${u.indices.reduce((a, k) => a + (exercices[k].type === "cardio" ? 3 : (exercices[k].sets || 1) + (exercices[k].echauffement || 0) * 0.6), 0)} 0 0`, display: "flex", alignItems: "flex-end", gap: 2, height: "100%", minWidth: 8 }}>
                    {u.indices.map((k, m) => {
                      const ex = exercices[k];
                      const op = u.groupe ? (m % 2 ? 0.6 : 1) : 1;
                      if (ex.type === "cardio") return <span key={k} style={{ flex: "3 0 0", height: "50%", background: col, opacity: op, borderRadius: "4px 4px 2px 2px", boxShadow: `0 0 6px ${col}55` }} />;
                      const h = Math.min(1, 0.35 + ((Number(ex.rpe) || 7.5) - 5) * 0.13);
                      return [
                        ...Array.from({ length: ex.echauffement || 0 }).map((_, z) => <span key={`${k}e${z}`} style={{ flex: "0.6 0 0", height: "26%", background: C.amber, opacity: 0.7, borderRadius: "3px 3px 2px 2px" }} />),
                        ...Array.from({ length: ex.sets || 1 }).map((_, z) => <span key={`${k}s${z}`} style={{ flex: "1 0 0", minWidth: 3, height: `${h * 100}%`, background: col, opacity: op, borderRadius: "4px 4px 2px 2px", boxShadow: `0 0 6px ${col}55` }} />),
                      ];
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>Exercices</div>
            {exercices.length > 0 && (
              <div style={{ display: "flex", gap: 12 }}>
                <button onClick={async () => { if (await demanderConfirmation("Retirer l'échauffement de tous les exercices de cette séance ?", { bouton: "Retirer" })) setExercices((prev) => prev.map((ex) => ({ ...ex, echauffement: 0 }))); }}
                  style={{ background: "transparent", border: "none", color: C.amber, fontSize: 11.5, fontWeight: 700, padding: 0 }}>Retirer l'échauffement</button>
                <button onClick={async () => { if (await demanderConfirmation("Vider tous les exercices de cette séance ?", { bouton: "Vider" })) { setExercices([]); setSelectedForSuperset([]); } }}
                  style={{ background: "transparent", border: "none", color: C.red, fontSize: 11.5, fontWeight: 700, padding: 0 }}>Tout vider</button>
              </div>
            )}
          </div>

          {exercices.length === 0 ? (
            <div style={{ borderRadius: 16, padding: "20px 14px", textAlign: "center", border: "1.5px dashed rgba(140,190,255,0.35)", color: C.textMuted, fontSize: 13.5 }}>
              Aucun exercice pour l'instant.<br />Ajoute ton premier exercice ci-dessous.
            </div>
          ) : (
            <div style={{ fontSize: 12, color: C.textDim, marginTop: -8 }}>⋮⋮ pour déplacer · ⚡ sur 2 exos = superset</div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: ECART }}>
            {unites.map((u, n) => {
              const col = couleurUnite(u, n);
              const glisse = drag?.type === "unite" && drag.cle === u.cle;
              const styleUnite = {
                transform: glisse ? `translateY(${drag.dy}px) scale(1.03)` : "none",
                transition: glisse ? "none" : "transform .18s ease",
                position: "relative", zIndex: glisse ? 5 : 1,
              };
              if (!u.groupe) {
                const i = u.indices[0];
                return (
                  <div key={u.cle} ref={(el) => { uniteRefs.current[u.cle] = el; }} style={styleUnite}>
                    <GlisserSupprimer rayon={16} actif={!drag} onSupprimer={() => removeExercice(i)}>{carteExercice(exercices[i], i, n + 1, col, (e) => debutDrag(e, "unite", u.cle), glisse, null)}</GlisserSupprimer>
                  </div>
                );
              }
              const dernier = exercices[u.indices[u.indices.length - 1]];
              const nouveau = supersetAnime === u.groupe;
              return (
                <div key={u.cle} ref={(el) => { uniteRefs.current[u.cle] = el; }}
                  style={{ ...styleUnite, borderRadius: 18, padding: "6px 6px 8px", background: `linear-gradient(180deg, ${VIOLET}26, ${VIOLET}0A)`, border: `1.5px solid ${VIOLET}`,
                    boxShadow: glisse ? `0 18px 36px rgba(0,0,0,0.55), 0 0 26px ${VIOLET}88` : `0 0 16px ${VIOLET}38`,
                    animation: nouveau ? "supersetIn .7s cubic-bezier(.2,.9,.3,1.1)" : "none" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "2px 4px 6px 0" }}>
                    <div data-poignee="" onPointerDown={(e) => debutDrag(e, "unite", u.cle)} onPointerMove={bougerDrag} onPointerUp={finDrag} onPointerCancel={finDrag}
                      style={{ display: "flex", alignItems: "center", gap: 2, padding: "4px 2px", cursor: glisse ? "grabbing" : "grab", touchAction: "none" }} aria-label="Glisser le superset">
                      <GripVertical size={18} color={glisse ? VIOLET : C.textDim} />
                      <span style={{ width: 26, height: 26, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12.5, fontWeight: 900, color: "#170B33", background: VIOLET }}>{n + 1}</span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 900, color: VIOLET }}><Zap size={14} style={ICONE_LIGNE} />Superset</div>
                      <div style={{ fontSize: 11.5, color: C.textMuted, fontWeight: 600 }}>{Number(dernier.rest) > 0 ? `Repos ${formatRepos(dernier.rest)} après le tour` : "Pas de repos après le tour"}</div>
                    </div>
                    <button type="button" onClick={() => degrouperSuperset(u.groupe)} style={{ background: "rgba(167,139,250,0.14)", border: `1px solid ${VIOLET}88`, color: VIOLET, fontSize: 11.5, fontWeight: 800, borderRadius: 999, padding: "5px 10px" }}>Dégrouper</button>
                  </div>
                  <div style={{ position: "relative", paddingLeft: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ position: "absolute", left: 3, top: 14, bottom: 14, width: 2.5, borderRadius: 2, background: `linear-gradient(${VIOLET}, ${VIOLET}33)` }} />
                    {u.indices.map((i, m) => {
                      const ex = exercices[i];
                      const glisseM = drag?.type === "membre" && drag.cle === ex.uid;
                      return (
                        <div key={ex.uid} ref={(el) => { membreRefs.current[ex.uid] = el; }} style={{ position: "relative" }}>
                          <span style={{ position: "absolute", left: -13, top: "50%", width: 8, height: 8, marginTop: -4, borderRadius: "50%", background: VIOLET, boxShadow: `0 0 8px ${VIOLET}` }} />
                          <GlisserSupprimer rayon={16} actif={!drag} onSupprimer={() => removeExercice(i)}>{carteExercice(ex, i, `${n + 1}${String.fromCharCode(65 + m)}`, VIOLET, (e) => debutDrag(e, "membre", ex.uid), glisseM, glisseM ? drag.dy : null)}</GlisserSupprimer>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {exercices.length > 0 && !aDejaGlisse() && (
            <div style={{ fontSize: 12, color: C.textDim, textAlign: "center", marginTop: -4 }}>Glisse un exercice vers la gauche pour le supprimer</div>
          )}

          {selectedForSuperset.length > 0 && (
            <div style={{ display: "flex", gap: 8, animation: "carteIn .2s ease" }}>
              <button type="button" onClick={() => setSelectedForSuperset([])} style={{ ...iconBtn, width: 48, height: 48, borderRadius: 14 }} aria-label="Annuler la sélection"><X size={18} /></button>
              <button type="button" onClick={groupSuperset} disabled={selectedForSuperset.length < 2}
                style={{ flex: 1, borderRadius: 14, padding: "12px", fontWeight: 900, fontSize: 14.5, border: "none", color: selectedForSuperset.length >= 2 ? "#170B33" : VIOLET,
                  background: selectedForSuperset.length >= 2 ? `linear-gradient(135deg, #C4B5FD, ${VIOLET})` : "rgba(167,139,250,0.12)",
                  boxShadow: selectedForSuperset.length >= 2 ? `0 6px 22px ${VIOLET}66` : "none", animation: selectedForSuperset.length >= 2 ? "boutonPulse 1.4s ease-in-out infinite" : "none" }}>
                {selectedForSuperset.length >= 2 ? `Grouper en superset (${selectedForSuperset.length})` : "Sélectionne encore 1 exercice"}
              </button>
            </div>
          )}

          <button type="button" onClick={() => setShowAjoutExercice(true)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "13px", borderRadius: 16, fontWeight: 800, fontSize: 15, color: "#8CBEFF", background: "rgba(91,140,255,0.1)", border: "1.5px dashed rgba(140,190,255,0.7)" }}>
            <Plus size={18} /> Ajouter un exercice
          </button>

          <div style={{ display: "flex", gap: 8 }}>
            {editingProgramme?.id && (
              <button onClick={supprimerSeance} disabled={saving} aria-label="Supprimer la séance" style={{ width: 52, flexShrink: 0, background: "rgba(255,93,108,0.08)", border: "1.5px solid rgba(255,93,108,0.55)", color: C.red, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center" }}><Trash2 size={18} /></button>
            )}
            <button onClick={onClose} style={{ flex: 1, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, borderRadius: 14, padding: "14px", fontWeight: 700, fontSize: 15 }}>Annuler</button>
            <button onClick={submit} disabled={saving} style={{ flex: 1.6, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "14px", fontWeight: 800, fontSize: 15, opacity: saving ? 0.6 : 1 }}>
              {saving ? "Enregistrement..." : editingProgramme?.id ? "Enregistrer" : estModele ? "Créer le modèle" : "Créer la séance"}
            </button>
          </div>
        </div>

        {/* Modifier un exercice */}
        {expandedIdx !== null && exercices[expandedIdx] && (() => {
          const ex = exercices[expandedIdx];
          const i = expandedIdx;
          const changerSeries = (n) => {
            const arr = [...(ex.repsParSerie || [])];
            while (arr.length < n) arr.push(10);
            while (arr.length > n) arr.pop();
            const r = [...(ex.objectifRepsRangeParSerie || [])];
            while (r.length < n) r.push(r[r.length - 1] || null);
            while (r.length > n) r.pop();
            updateExercice(i, "sets", n);
            updateExercice(i, "repsParSerie", arr);
            updateExercice(i, "objectifRepsRangeParSerie", r);
          };
          return (
            <FeuilleBas titre={ex.nom} sousTitre={ex.groupeSuperset ? "Fait partie d'un superset" : null} couleur="#5B8CFF" zIndex={200} onClose={() => setExpandedIdx(null)}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {ex.type === "cardio" ? (
                  <div><div style={etiquette}>Durée (minutes)</div><input type="number" inputMode="numeric" style={{ ...champ, fontWeight: 800 }} value={ex.dureeMinutes || ""} onChange={(e) => updateExercice(i, "dureeMinutes", parseInt(e.target.value) || 0)} /></div>
                ) : (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      <div><div style={etiquette}>Séries</div>{compteur(ex.sets, () => changerSeries(Math.max(1, ex.sets - 1)), () => changerSeries(ex.sets + 1))}</div>
                      <CaseChoix label="Repos" valeur={formatRepos(ex.rest)} onClick={() => setShowRepoPickerIdx(i)} couleur="#3AD6A0" />
                    </div>
                    <div><div style={{ ...etiquette, color: C.amber }}><Flame size={13} style={ICONE_LIGNE} />Séries d'échauffement</div>{segment([[0, "Aucune"], [1, "1"], [2, "2"], [3, "3"]], ex.echauffement || 0, (v) => updateExercice(i, "echauffement", v), C.amber)}</div>
                    <div>
                      <div style={etiquette}><Target size={13} style={ICONE_LIGNE} />Répétitions par série <span style={{ color: C.textDim, fontWeight: 500 }}>(touche une série)</span></div>
                      {grilleFourchettes(Array.from({ length: ex.sets }).map((_, si) => (ex.objectifRepsRangeParSerie || [])[si] || null), setShowRangePickerSi)}
                    </div>
                  </>
                )}
                {ex.type === "cardio" && <CaseChoix label="Repos après" valeur={formatRepos(ex.rest)} onClick={() => setShowRepoPickerIdx(i)} couleur="#3AD6A0" />}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <CaseChoix label="Tempo" valeur={ex.tempo} placeholder="Aucun" onClick={() => setShowTempoPickerIdx(i)} couleur="#8CBEFF" />
                  <CaseChoix label="RPE" valeur={ex.rpe ? `RPE ${String(ex.rpe).replace(".", ",")}` : ""} placeholder="Aucun" onClick={() => setShowRpePickerIdx(i)} couleur={ex.rpe ? couleurRpe(ex.rpe) : "#F5B833"} />
                </div>
                <div><div style={etiquette}>Note</div><textarea value={ex.note || ""} onChange={(e) => updateExercice(i, "note", e.target.value)} rows={2} placeholder="ex : coudes serrés" style={{ ...champ, fontSize: 14, resize: "none" }} /></div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={() => setExpandedIdx(null)} style={{ flex: 1, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFF", borderRadius: 14, padding: 13, fontWeight: 800, fontSize: 15 }}>Terminé</button>
                </div>
              </div>
            </FeuilleBas>
          );
        })()}
        {showRpePickerIdx !== null && (
          <RPEPickerModal value={exercices[showRpePickerIdx]?.rpe} onSelect={(v) => updateExercice(showRpePickerIdx, "rpe", v)} onClose={() => setShowRpePickerIdx(null)} />
        )}
        {showTempoPickerIdx !== null && (
          <TempoPickerModal value={exercices[showTempoPickerIdx]?.tempo} onSelect={(v) => updateExercice(showTempoPickerIdx, "tempo", v)} onClose={() => setShowTempoPickerIdx(null)} />
        )}
        {showRepoPickerIdx !== null && (
          <RepoPickerModal value={exercices[showRepoPickerIdx]?.rest} onSelect={(v) => updateExercice(showRepoPickerIdx, "rest", v)} onClose={() => setShowRepoPickerIdx(null)} />
        )}
        {showRangePickerSi !== null && expandedIdx !== null && exercices[expandedIdx] && (
          <RepRangePickerModal
            titre={`Série ${showRangePickerSi + 1}`}
            value={(exercices[expandedIdx].objectifRepsRangeParSerie || [])[showRangePickerSi] || null}
            onSelect={(r) => {
              const arr = [...(exercices[expandedIdx].objectifRepsRangeParSerie || [])];
              while (arr.length < exercices[expandedIdx].sets) arr.push(null);
              arr[showRangePickerSi] = r;
              updateExercice(expandedIdx, "objectifRepsRangeParSerie", arr);
            }}
            onClose={() => setShowRangePickerSi(null)}
          />
        )}

        {/* Nouvel exercice */}
        {showAjoutExercice && (
          <FeuilleBas titre="Nouvel exercice" couleur="#F5B833" zIndex={200} onClose={() => setShowAjoutExercice(false)}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {showNewExercice ? (
                <div style={{ borderRadius: 14, padding: 10, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", gap: 8 }}>
                  <input type="text" placeholder="Nom du nouvel exercice" value={newExNom} onChange={(e) => setNewExNom(e.target.value)} style={champ} />
                  <input type="text" placeholder="Lien YouTube non répertorié (optionnel)" value={newExVideoUrl} onChange={(e) => setNewExVideoUrl(e.target.value)} style={{ ...champ, fontSize: 13.5 }} />
                  <div style={{ display: "flex", gap: 6 }}>
                    <button onClick={() => setShowNewExercice(false)} style={{ flex: 1, background: "transparent", border: "1px solid rgba(255,255,255,0.15)", color: C.textMuted, borderRadius: 12, padding: 10, fontSize: 13, fontWeight: 700 }}>Annuler</button>
                    <button onClick={createExercice} style={{ flex: 1, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFF", borderRadius: 12, padding: 10, fontSize: 13, fontWeight: 800 }}>Créer</button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <CaseChoix label="Exercice" valeur={selectedExId ? bibliotheque.find((b) => b.id === selectedExId)?.nom : ""} placeholder="Choisir dans ma bibliothèque…" onClick={() => setShowExercicePickerPage(!showExercicePickerPage)} couleur="#F5B833" />
                  </div>
                  <button type="button" onClick={() => setShowNewExercice(true)} style={{ ...iconBtn, width: 46, height: 46, borderRadius: 12, color: "#8CBEFF" }} aria-label="Créer un exercice"><Plus size={18} /></button>
                </div>
              )}
              {showExercicePickerPage && (
                <ExercicePickerInline bibliotheque={bibliotheque} onSelect={(id) => { setSelectedExId(id); setShowExercicePickerPage(false); }} />
              )}
              {segment([["muscu", "Musculation"], ["cardio", "Cardio"]], exType, setExType, "#8CBEFF")}
              {exType === "cardio" ? (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div><div style={etiquette}>Durée (minutes)</div><input type="number" inputMode="numeric" value={exDureeMinutes} onChange={(e) => setExDureeMinutes(parseInt(e.target.value) || 15)} style={{ ...champ, fontWeight: 800 }} /></div>
                  <CaseChoix label="Repos après" valeur={formatRepos(exRest)} onClick={() => setShowRepoPickerNew(true)} couleur="#3AD6A0" />
                </div>
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div><div style={etiquette}>Séries</div>{compteur(exSets, () => setExSets(Math.max(1, exSets - 1)), () => setExSets(exSets + 1))}</div>
                    <CaseChoix label="Repos" valeur={formatRepos(exRest)} onClick={() => setShowRepoPickerNew(true)} couleur="#3AD6A0" />
                  </div>
                  <div><div style={{ ...etiquette, color: C.amber }}><Flame size={13} style={ICONE_LIGNE} />Séries d'échauffement</div>{segment([[0, "Aucune"], [1, "1"], [2, "2"], [3, "3"]], exEchauffement, setExEchauffement, C.amber)}</div>
                  <div>
                    <div style={etiquette}><Target size={13} style={ICONE_LIGNE} />Répétitions par série <span style={{ color: C.textDim, fontWeight: 500 }}>(laisse vide si pas d'objectif)</span></div>
                    {grilleFourchettes(exObjectifRepsRangeParSerie, setShowRangePickerSiNew)}
                  </div>
                </>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <CaseChoix label="Tempo" valeur={exTempo} placeholder="Aucun" onClick={() => setShowTempoPickerNew(true)} couleur="#8CBEFF" />
                <CaseChoix label="RPE" valeur={exRpe ? `RPE ${String(exRpe).replace(".", ",")}` : ""} placeholder="Aucun" onClick={() => setShowRpePickerNew(true)} couleur={exRpe ? couleurRpe(exRpe) : "#F5B833"} />
              </div>
              <textarea placeholder="Note spéciale (optionnel)" value={exNote} onChange={(e) => setExNote(e.target.value)} rows={2} style={{ ...champ, fontSize: 14, resize: "none" }} />
              <button type="button" disabled={!selectedExId} onClick={() => { addExercice(); setShowAjoutExercice(false); }}
                style={{ background: selectedExId ? "linear-gradient(135deg,#FFD166,#F5B833)" : "rgba(245,184,51,0.15)", border: "none", color: selectedExId ? "#3D2600" : C.amber, borderRadius: 14, padding: 14, fontSize: 15, fontWeight: 900, boxShadow: selectedExId ? "0 6px 20px rgba(245,184,51,0.4)" : "none" }}>
                {selectedExId ? "Ajouter à la séance" : "Choisis d'abord un exercice"}
              </button>
            </div>
          </FeuilleBas>
        )}
        {showRpePickerNew && <RPEPickerModal value={exRpe} onSelect={setExRpe} onClose={() => setShowRpePickerNew(false)} />}
        {showTempoPickerNew && <TempoPickerModal value={exTempo} onSelect={setExTempo} onClose={() => setShowTempoPickerNew(false)} />}
        {showRepoPickerNew && <RepoPickerModal value={exRest} onSelect={setExRest} onClose={() => setShowRepoPickerNew(false)} />}
        {showRangePickerSiNew !== null && (
          <RepRangePickerModal
            titre={`Série ${showRangePickerSiNew + 1}`}
            value={exObjectifRepsRangeParSerie[showRangePickerSiNew] || null}
            onSelect={(r) => setExObjectifRepsRangeParSerie((prev) => prev.map((x, idx) => (idx === showRangePickerSiNew ? r : x)))}
            onClose={() => setShowRangePickerSiNew(null)}
          />
        )}
      </Card>
    </div>
  );
}
