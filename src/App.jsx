import { useState, useEffect, useMemo, useRef } from "react";
import {
  Dumbbell, Apple, TrendingUp, TrendingDown, User, Square, Video, Camera, Plus, X, Check,
  Footprints, Target, Flame, ChevronRight, ChevronDown, Clock, ClipboardList, Trash2, CheckCircle2,
  RotateCcw, Search, Folder, AlertCircle, Calendar, Bell, Zap,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { supabase } from "./supabaseClient";
import { C, FONT_DISPLAY, FONT_BODY } from "./lib/theme";
import { formatDerniereConnexion, formatDureeSuivi, fmtTime, todayIso, parseDateFlexible, formatDateDisplay, isoLocal } from "./lib/dates";
import { appelApi, rattraperSeancesOubliees, supprimerLignes } from "./lib/api";
import { subscribeToPush, resyncPush, testerPush } from "./lib/push";
import { EMPTY_MEALS, profilToUser, userToProfilUpdate, fetchProfilByAuthUserId, loadProfilData } from "./lib/profil";
import { seriesDepuisLogs, synchroniserBrouillonSeance, chargerSeriesDeSeances, dedoublonnerSeances } from "./lib/seances";
import { ROW_STYLE } from "./lib/styles";
import { FontImports, Card, IconBadge, SectionHead, AvatarInitiales, SectionLabel, PillButton } from "./components/ui";
import { useToast } from "./components/outils";
import { Profil } from "./screens/Profil";
import { NotificationsView } from "./screens/NotificationsView";
import { MesAlimentsView } from "./screens/MesAlimentsView";
import { TachesView } from "./screens/TachesView";
import { VODView } from "./screens/VODView";
import { RecettesCoachView } from "./screens/RecettesCoachView";
import { CoursesCoachView } from "./screens/CoursesCoachView";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL, jourDuJourFr } from "./lib/jours";
import { appShellStyle } from "./lib/layout";
import { estimerCourse, semaineDuPlan, programmeVisibleCetteSemaine, estSeanceCourse } from "./lib/course";
import { PastillesCourse } from "./components/course";
import { PlanCourseGenerateur } from "./screens/PlanCourseGenerateur";
import { PlanCourseCoachView } from "./screens/PlanCourseCoachView";
import { CourseSessionView } from "./screens/CourseSessionView";
import { CourseProgrammeCoach } from "./screens/CourseProgrammeCoach";
import { ProgrammesCourseView } from "./screens/ProgrammesCourseView";
import { calculerMacros, MICROS_REPAS, completerMicrosRepas } from "./lib/nutrition";
import { PlanAlimentaireModal } from "./screens/PlanAlimentaireModal";
import { Nutrition } from "./screens/Nutrition";
import { CalendrierNutritionCoach } from "./screens/CalendrierNutritionCoach";
import { AlimentationView } from "./screens/AlimentationView";
import { REP_RANGES, getProgressionColor } from "./lib/muscu";
import { EtiquetteNonValidee, PopupSeanceNonValidee } from "./components/seances";
import { RoutineMobilitePlayer, RoutinesListeClientModal, RoutinePreviewModal, RoutineMobiliteModal } from "./components/routines";
import { SessionView } from "./screens/SessionView";
import { SeanceForm } from "./screens/SeanceForm";
import { EntrainementHome } from "./screens/EntrainementHome";
import { ProgrammesModelesView } from "./screens/ProgrammesModelesView";
import { SIGNED_URL_EXPIRY } from "./lib/api";
import { loadingScreenStyle } from "./lib/layout";
import { PHOTO_CATS } from "./lib/bilans";
import { marquerLu, chargerNouveautesClient, compterNouveautesClients, LIBELLES_NOUVEAUTE, NOUVEAUTE_STYLE } from "./lib/nouveautes";
import { PhotoProfilObligatoireModal, DailyCheckinModal } from "./components/modalesClient";
import { BottomNav, LogoutButton, SideMenu } from "./components/navigation";
import { InviteNotifs } from "./components/InviteNotifs";
import { AddClientForm, GestionSuiviClients, ResetPasswordCard, MiniCalendarClient, JourDetailModal } from "./components/coachClient";
import { NouveautesClientModal } from "./components/nouveautes";
import { Bilans } from "./screens/Bilans";
import { LoginScreen } from "./screens/LoginScreen";
import { OutilsView } from "./screens/OutilsView";
import { ATraiterCoach } from "./screens/ATraiterCoach";
import { TaSemaineCoach } from "./screens/TaSemaineCoach";

/* ------------------------------------------------------------------ */
/*  DESIGN TOKENS                                                      */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/*  SMALL UI PRIMITIVES                                                */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/*  DATA (démo)                                                        */
/* ------------------------------------------------------------------ */
const PROGRAMMES = [
  {
    id: "push",
    nom: "Push",
    muscle: "Pecs / Épaules / Triceps",
    duree: "≈ 55 min",
    exercices: [
      { id: "dc", nom: "Développé couché barre", sets: 4, rest: 120 },
      { id: "dm", nom: "Développé militaire haltères", sets: 3, rest: 90 },
      { id: "dips", nom: "Dips lestés", sets: 3, rest: 90 },
      { id: "elat", nom: "Élévations latérales", sets: 3, rest: 60 },
    ],
  },
  {
    id: "pull",
    nom: "Pull",
    muscle: "Dos / Biceps",
    duree: "≈ 50 min",
    exercices: [
      { id: "tract", nom: "Tractions lestées", sets: 4, rest: 120 },
      { id: "rowb", nom: "Rowing barre", sets: 4, rest: 90 },
      { id: "tirv", nom: "Tirage vertical", sets: 3, rest: 75 },
      { id: "curl", nom: "Curl barre EZ", sets: 3, rest: 60 },
    ],
  },
  {
    id: "legs",
    nom: "Legs",
    muscle: "Jambes / Fessiers",
    duree: "≈ 60 min",
    exercices: [
      { id: "squat", nom: "Squat barre basse", sets: 4, rest: 150 },
      { id: "sdt", nom: "Soulevé de terre roumain", sets: 3, rest: 120 },
      { id: "legpress", nom: "Presse à cuisses", sets: 3, rest: 90 },
      { id: "mollet", nom: "Mollets debout", sets: 4, rest: 60 },
    ],
  },
];


function RepRangePersonnalise({ range, onSet }) {
  const estCustom = range && !REP_RANGES.some((r) => r.min === range.min && r.max === range.max);
  const [open, setOpen] = useState(false);
  const [min, setMin] = useState(estCustom ? range.min : "");
  const [max, setMax] = useState(estCustom ? range.max : "");

  if (open) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <input type="number" value={min} onChange={(e) => setMin(e.target.value)} placeholder="min" style={{ width: 42, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "5px", color: C.text, fontSize: 12, textAlign: "center" }} />
        <span style={{ color: C.textDim, fontSize: 12 }}>-</span>
        <input type="number" value={max} onChange={(e) => setMax(e.target.value)} placeholder="max" style={{ width: 42, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "5px", color: C.text, fontSize: 12, textAlign: "center" }} />
        <button
          type="button"
          onClick={() => {
            const mn = parseInt(min), mx = parseInt(max);
            if (mn > 0 && mx >= mn) { onSet({ min: mn, max: mx }); setOpen(false); }
          }}
          style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 8, padding: "5px 8px", fontSize: 11, fontWeight: 700 }}
        >
          OK
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      style={{
        border: `1px solid ${estCustom ? C.blue : C.cardBorderLight}`, borderRadius: 999, padding: "5px 10px",
        background: estCustom ? C.blueSoft : "transparent", color: estCustom ? C.blue : C.textMuted, fontSize: 12, fontWeight: 700,
      }}
    >
      {estCustom ? `${range.min}-${range.max}` : "+ Perso"}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  BOTTOM NAV (transparente, icônes bleu clair)                       */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  ENTRAINEMENT — LISTE                                               */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  ENTRAINEMENT — SESSION EN COURS                                    */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  NUTRITION                                                          */
/* ------------------------------------------------------------------ */


function decrireTempo(t) {
  const c = String(t || "").toUpperCase().split("");
  if (c.length !== 4) return "";
  const d = (x) => (x === "X" ? "explosif" : `${x} s`);
  return `${d(c[0])} descente · ${c[1] === "0" ? "sans pause" : `${c[1]} s pause`} · montée ${c[2] === "X" ? "explosive" : `${c[2]} s`}`;
}



function EnregistreurVideoModal({ onClose, onRecorded }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const [enregistrement, setEnregistrement] = useState(false);
  const [secondes, setSecondes] = useState(0);
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({
        video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: "environment" },
        audio: true,
      })
      .then((stream) => {
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch((err) => {
        console.error("Erreur accès caméra:", err);
        setErreur("Impossible d'accéder à la caméra. Vérifie les autorisations dans les réglages.");
      });
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const demarrer = () => {
    if (!streamRef.current) return;
    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported("video/mp4") ? "video/mp4" : "video/webm";
    const recorder = new MediaRecorder(streamRef.current, { mimeType, videoBitsPerSecond: 400000 });
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    recorder.start();
    recorderRef.current = recorder;
    setEnregistrement(true);
    setSecondes(0);
    timerRef.current = setInterval(() => setSecondes((s) => s + 1), 1000);
  };

  const arreter = () => {
    if (recorderRef.current) recorderRef.current.stop();
    if (timerRef.current) clearInterval(timerRef.current);
    setEnregistrement(false);
    setTimeout(async () => {
      const mimeType = recorderRef.current?.mimeType || "video/webm";
      const blob = new Blob(chunksRef.current, { type: mimeType });
      setEnvoi(true);
      await onRecorded(blob, mimeType);
      setEnvoi(false);
    }, 300);
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 210, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: 16 }}>
        <span style={{ color: "#FFFFFF", fontSize: 14, fontWeight: 700 }}>
          {enregistrement ? `🔴 ${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}` : "Filmer ton exécution"}
        </span>
        <button onClick={onClose} style={{ background: "transparent", border: "none", color: "#FFFFFF" }}><X size={22} /></button>
      </div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
        {erreur ? (
          <div style={{ color: "#FF5D6C", fontSize: 13, textAlign: "center", padding: 30 }}>{erreur}</div>
        ) : (
          <video ref={videoRef} autoPlay muted playsInline style={{ width: "100%", maxHeight: "70vh", objectFit: "contain" }} />
        )}
      </div>
      <div style={{ padding: 30, display: "flex", justifyContent: "center" }}>
        {envoi ? (
          <div style={{ color: "#FFFFFF", fontSize: 13 }}>Envoi en cours...</div>
        ) : !erreur && (
          <button
            onClick={enregistrement ? arreter : demarrer}
            style={{
              width: 72, height: 72, borderRadius: "50%",
              background: enregistrement ? "#FF5D6C" : "#FFFFFF",
              border: "4px solid rgba(255,255,255,0.5)",
            }}
          />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  LISTE DE COURSES (partagé coach / client)                          */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/*  BILANS                                                             */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  PROFIL                                                             */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  AUTH & COACH                                                       */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  COURSE À PIED                                                      */
/*  Séances de course construites en blocs par le coach, faites par le  */
/*  client avec sa montre, résultat saisi à la fin. Plans mensuels de  */
/*  4 semaines générés automatiquement (programmes.plan_semaine 1-4).  */
/* ------------------------------------------------------------------ */



/* ---------- Coach : créer / modifier une séance de course ---------- */

/* ---------- Coach : générateur de plan du mois ---------- */

/* ---------- Client : voir la séance et saisir le résultat ---------- */

/* ---------- Coach : résultat d'une course ---------- */


/* ---------- Coach : bibliothèque course (Programmes > Course) : séances + plans du mois types ---------- */

/* ---------- Recettes structurées (coach) ---------- */

/* ---------- Client : recettes envoyées par le coach ---------- */


function ClientDetailView({ client, onBack, onLogout, fireToast, onDeleted }) {
  const [showPlanCourse, setShowPlanCourse] = useState(false);
  const [showPlanVue, setShowPlanVue] = useState(false);
  const [showPopupNonValideeCoach, setShowPopupNonValideeCoach] = useState(false);
  const [tab, setTab] = useState("programme");
  // Fenêtre « Quoi de neuf ? » : seulement s'il y a du nouveau depuis le dernier « Lu »
  const [nouveautes, setNouveautes] = useState([]);
  const [showNouveautes, setShowNouveautes] = useState(false);
  useEffect(() => {
    let actif = true;
    chargerNouveautesClient(client.id, client)
      .then((evts) => { if (actif && evts.length > 0) { setNouveautes(evts); setShowNouveautes(true); } })
      .catch((err) => console.error("Nouveautés client :", err));
    return () => { actif = false; };
  }, [client.id]);
  const [openBilans, setOpenBilans] = useState({});
  const [loading, setLoading] = useState(true);
  const [seances, setSeances] = useState([]);
  const [seriesBySeance, setSeriesBySeance] = useState({});
  const [weightHistory, setWeightHistory] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [repas, setRepas] = useState([]);

  const [showSeanceForm, setShowSeanceForm] = useState(false);
  const [editingProgramme, setEditingProgramme] = useState(null);
  const [selectedProgramme, setSelectedProgramme] = useState(null);
  const [customProgrammes, setCustomProgrammes] = useState([]);
  const [checkinsQuotidiens, setCheckinsQuotidiens] = useState([]);
  const [poidsRawDates, setPoidsRawDates] = useState([]);
  const [poidsRawList, setPoidsRawList] = useState([]);
  const [photosHistoryCoach, setPhotosHistoryCoach] = useState([]);
  const [zoomPhoto, setZoomPhoto] = useState(null);
  const [mensurationsCoach, setMensurationsCoach] = useState([]);
  const [notifActivees, setNotifActivees] = useState(null); // null = en cours de vérification
  const [notePrivee, setNotePrivee] = useState(client.note_privee || "");
  const [connexionsRecentes, setConnexionsRecentes] = useState([]);

  useEffect(() => {
    supabase.from("connexions_log").select("connected_at").eq("profil_id", client.id).order("connected_at", { ascending: false }).limit(5)
      .then(({ data }) => setConnexionsRecentes(data || []));
  }, [client.id]);
  const [savingNote, setSavingNote] = useState(false);
  const [masque, setMasque] = useState(client.masque || false);
  const [deleting, setDeleting] = useState(false);
  // notifications_actives est true par défaut (colonne absente = true) : seule une désactivation
  // explicite par le coach doit couper les notifs push envoyées à ce client.
  const [notifsCoachActivees, setNotifsCoachActivees] = useState(client.notifications_actives !== false);
  const [savingNotifsCoach, setSavingNotifsCoach] = useState(false);
  const [suppressionPhotoId, setSuppressionPhotoId] = useState(null);

  const supprimerPhotoBilan = async (photo) => {
    if (!confirm("Supprimer définitivement cette photo ?")) return;
    setSuppressionPhotoId(photo.id);
    try {
      const { error } = await supabase.from("photos_bilan").delete().eq("id", photo.id);
      if (error) throw error;
      // Best-effort : on essaie aussi de virer le fichier du storage pour ne pas garder
      // de photos orphelines. Si l'URL signée ne matche pas le format attendu, on ignore.
      try {
        const m = photo.url.match(/\/photos-bilan\/([^?]+)/);
        if (m) await supabase.storage.from("photos-bilan").remove([decodeURIComponent(m[1])]);
      } catch { /* ignore, la ligne DB est supprimée, c'est le principal */ }
      setPhotosHistoryCoach((prev) => prev.filter((p) => p.id !== photo.id));
      fireToast("Photo supprimée", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression photo");
    } finally {
      setSuppressionPhotoId(null);
    }
  };

  const toggleNotifsCoach = async () => {
    const nouvelEtat = !notifsCoachActivees;
    setSavingNotifsCoach(true);
    setNotifsCoachActivees(nouvelEtat);
    try {
      const { error } = await supabase.from("profils").update({ notifications_actives: nouvelEtat }).eq("id", client.id);
      if (error) throw error;
      fireToast(nouvelEtat ? "Notifications réactivées pour ce client" : "Notifications désactivées pour ce client", "green");
    } catch (err) {
      console.error(err);
      setNotifsCoachActivees(!nouvelEtat);
      fireToast("Erreur mise à jour notifications");
    } finally {
      setSavingNotifsCoach(false);
    }
  };

  const enregistrerNote = async () => {
    setSavingNote(true);
    try {
      const { error } = await supabase.from("profils").update({ note_privee: notePrivee }).eq("id", client.id);
      if (error) throw error;
      fireToast("Note enregistrée", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement note");
    } finally {
      setSavingNote(false);
    }
  };

  const toggleMasque = async () => {
    const nouveauMasque = !masque;
    setMasque(nouveauMasque);
    try {
      const { error } = await supabase.from("profils").update({ masque: nouveauMasque }).eq("id", client.id);
      if (error) throw error;
      fireToast(nouveauMasque ? "Client masqué de la liste principale" : "Client de nouveau visible", "green");
    } catch (err) {
      console.error(err);
      setMasque(!nouveauMasque);
      fireToast("Erreur");
    }
  };

  const supprimerClient = async () => {
    if (!confirm(`Supprimer définitivement le profil de ${client.prenom} ${client.nom} ? Toutes ses données (séances, nutrition, bilans, photos) seront perdues. Cette action est irréversible.`)) return;
    if (!confirm("Vraiment sûr(e) ? Cette action ne peut pas être annulée.")) return;
    setDeleting(true);
    try {
      const res = await appelApi("/api/delete-client", ({ profilId: client.id, authUserId: client.auth_user_id })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur suppression");
      fireToast("Client supprimé", "green");
      onDeleted?.();
    } catch (err) {
      console.error(err);
      fireToast(err.message || "Erreur suppression client");
      setDeleting(false);
    }
  };
  const [routinesMobilite, setRoutinesMobilite] = useState([]);
  const [showRoutineModal, setShowRoutineModal] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState(null);

  useEffect(() => {
    let active = true;
    supabase.from("routines_mobilite").select("*").eq("profil_id", client.id).order("created_at", { ascending: true }).then(({ data, error }) => {
      if (!active) return;
      if (error) { console.error("Erreur chargement routines mobilité:", error); return; }
      setRoutinesMobilite((data || []).map((r) => ({
        ...r,
        jours: typeof r.jours === "string" ? JSON.parse(r.jours) : (r.jours || []),
        exercices: typeof r.exercices === "string" ? JSON.parse(r.exercices) : (r.exercices || []),
      })));
    });
    return () => { active = false; };
  }, [client.id]);

  const saveRoutineMobilite = async (routine) => {
    try {
      if (editingRoutine?.id) {
        const { error } = await supabase.from("routines_mobilite").update({
          nom: routine.nom, jours: JSON.stringify(routine.jours), duree_travail: routine.duree_travail,
          duree_repos: routine.duree_repos, exercices: JSON.stringify(routine.exercices),
        }).eq("id", editingRoutine.id);
        if (error) throw error;
        setRoutinesMobilite((prev) => prev.map((r) => (r.id === editingRoutine.id ? { ...r, ...routine } : r)));
      } else {
        const { data, error } = await supabase.from("routines_mobilite").insert({
          profil_id: client.id, coach_id: client.coach_id, nom: routine.nom, jours: JSON.stringify(routine.jours),
          duree_travail: routine.duree_travail, duree_repos: routine.duree_repos, exercices: JSON.stringify(routine.exercices),
        }).select("*").single();
        if (error) throw error;
        setRoutinesMobilite((prev) => [...prev, { ...data, jours: routine.jours, exercices: routine.exercices }]);
      }
      fireToast("Routine enregistrée", "green");
      setShowRoutineModal(false);
      setEditingRoutine(null);
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement de la routine");
      throw err;
    }
  };

  const supprimerRoutineMobilite = async (id) => {
    if (!confirm("Supprimer cette routine ?")) return;
    try {
      const { error } = await supabase.from("routines_mobilite").delete().eq("id", id);
      if (error) throw error;
      setRoutinesMobilite((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression de la routine");
    }
  };

  const [showPlanEditor, setShowPlanEditor] = useState(false);
  const [planAlimentaire, setPlanAlimentaire] = useState(() => {
    const kcal = client.objectif_calories || 2400;
    const pctProt = client.pct_prot || 30;
    const pctGluc = client.pct_gluc || 45;
    const pctLip = client.pct_lip || 25;
    const protParKg = client.prot_par_kg ?? null;
    const lipParKg = client.lip_par_kg ?? null;
    const poidsClient = client.poids_actuel || 0;
    const prot = protParKg != null ? Math.round(protParKg * poidsClient) : Math.round((kcal * pctProt / 100) / 4);
    const lip = lipParKg != null ? Math.round(lipParKg * poidsClient) : Math.round((kcal * pctLip / 100) / 9);
    const gluc = (protParKg != null || lipParKg != null)
      ? Math.max(0, Math.round((kcal - prot * 4 - lip * 4) / 4))
      : Math.round((kcal * pctGluc / 100) / 4);
    return { kcal, pctProt, pctGluc, pctLip, protParKg, lipParKg, prot, gluc, lip };
  });
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [seancesRes, poidsRes, checkinsRes, repasRes, programmesRes, dailyRes, photosRes, mensurationsRes, pushRes] = await Promise.all([
          supabase.from("seances").select("*").eq("profil_id", client.id).order("date", { ascending: false }).limit(60),
          supabase.from("poids_historique").select("*").eq("profil_id", client.id).order("date", { ascending: true }),
          supabase.from("bilans_semaine").select("*").eq("profil_id", client.id).order("date", { ascending: false }).limit(1),
          supabase.from("repas").select("*").eq("profil_id", client.id).order("date", { ascending: false }).limit(30),
          supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", client.id).order("created_at", { ascending: false }),
          supabase.from("checkins_quotidiens").select("*").eq("profil_id", client.id).order("date", { ascending: false }).limit(30),
          supabase.from("photos_bilan").select("*").eq("profil_id", client.id).order("date", { ascending: false }),
          supabase.from("mensurations").select("*").eq("profil_id", client.id).order("date", { ascending: false }).limit(5),
          supabase.from("push_subscriptions").select("id").eq("profil_id", client.id).limit(1),
        ]);
        if (!active) return;

        const seancesData = seancesRes.data || [];
        setSeances(seancesData);
        setWeightHistory((poidsRes.data || []).filter((r) => Number(r.poids) >= 25 && Number(r.poids) <= 300).map((r) => ({ date: formatDateDisplay(r.date), poids: Number(r.poids) })));
        setPoidsRawDates((poidsRes.data || []).map((r) => r.date));
        setPoidsRawList(poidsRes.data || []);
        setCheckins(checkinsRes.data || []);
        setRepas(repasRes.data || []);
        setCustomProgrammes(
          (programmesRes.data || []).map((p) => ({
            ...p,
            programme_exercices: [...(p.programme_exercices || [])].sort((a, b) => (a.ordre || 0) - (b.ordre || 0)),
          }))
        );
        setCheckinsQuotidiens(dailyRes.data || []);
        setPhotosHistoryCoach(photosRes.data || []);
        setMensurationsCoach(mensurationsRes.data || []);
        setNotifActivees((pushRes.data || []).length > 0);

        if (seancesData.length > 0) {
          const ids = seancesData.map((s) => s.id);
          const seriesData = await chargerSeriesDeSeances(ids);
          if (!active) return;
          const grouped = {};
          for (const row of seriesData || []) {
            if (!grouped[row.seance_id]) grouped[row.seance_id] = [];
            grouped[row.seance_id].push(row);
          }
          setSeriesBySeance(grouped);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [client.id]);

  // NOTE : il y avait ici un nettoyage automatique qui supprimait en base les séances
  // sans aucune série enregistrée. Supprimé : ce nettoyage tournait dès le premier
  // chargement de l'écran coach, et rien ne garantissait que la série d'une séance tout
  // juste envoyée par le client avait fini d'arriver avant ce contrôle — un simple écart
  // de timing suffisait à faire disparaître une séance pourtant réelle. On ne supprime
  // plus jamais rien automatiquement ; une séance sans série est simplement masquée à
  // l'affichage ci-dessous (voir seancesAvecSeries), sans toucher à la base.
  const seancesAvecSeries = useMemo(
    () => dedoublonnerSeances(seances.filter((s) => (seriesBySeance[s.id] || []).length > 0 || estSeanceCourse(s)), (x) => (seriesBySeance[x.id] || []).length + (estSeanceCourse(x) ? 1 : 0)),
    [seances, seriesBySeance]
  );

  // Rafraîchit l'historique des séances à chaque fois que le coach ouvre le détail d'un
  // programme. Sans ça, l'écran restait figé sur les données chargées à l'ouverture de la
  // fiche client (un seul fetch au montage, aucun abonnement temps réel) : si le client
  // envoyait sa séance pendant que le coach avait déjà cette page ouverte — le cas le plus
  // courant en usage réel —, "le client n'a pas encore réalisé cette séance" restait affiché
  // indéfiniment jusqu'à un rechargement complet de la page. C'est ce vieux problème de
  // fraîcheur des données, pas un bug d'enregistrement, qui causait ce symptôme précis.
  useEffect(() => {
    if (!selectedProgramme) return;
    let active = true;
    (async () => {
      const { data: seancesFraiches } = await supabase
        .from("seances")
        .select("*")
        .eq("profil_id", client.id)
        .order("date", { ascending: false })
        .limit(60);
      if (!active || !seancesFraiches) return;
      setSeances(seancesFraiches);
      if (seancesFraiches.length > 0) {
        const ids = seancesFraiches.map((s) => s.id);
        const seriesFraiches = await chargerSeriesDeSeances(ids);
        if (!active) return;
        const grouped = {};
        for (const row of seriesFraiches || []) {
          if (!grouped[row.seance_id]) grouped[row.seance_id] = [];
          grouped[row.seance_id].push(row);
        }
        setSeriesBySeance(grouped);
      }
    })();
    return () => { active = false; };
  }, [selectedProgramme?.id, client.id]);

  const seancesDatesSet = useMemo(() => new Set(seancesAvecSeries.map((s) => s.date)), [seancesAvecSeries]);
  const poidsDatesSet = useMemo(() => new Set(poidsRawDates), [poidsRawDates]);
  const nutritionDatesSet = useMemo(() => new Set(repas.map((r) => r.date)), [repas]);
  const [selectedJourDetail, setSelectedJourDetail] = useState(null);
  const bilansDatesSet = useMemo(() => new Set(checkins.map((c) => String(c.date).slice(0, 10))), [checkins]);

  const detailTabs = [
    { key: "programme", label: "Programme", icon: Dumbbell },
    { key: "bilans", label: "Bilans", icon: TrendingUp },
    { key: "nutrition", label: "Nutrition", icon: Apple },
    { key: "routines", label: "Routine", icon: RotateCcw },
    { key: "profil", label: "Profil", icon: User },
  ];

  if (showPlanVue && !selectedProgramme) {
    return (
      <>
        <PlanCourseCoachView
          client={client}
          programmesPlan={customProgrammes.filter((p) => p.plan_semaine && p.plan_debut && estSeanceCourse(p))}
          seances={seancesAvecSeries}
          onBack={() => setShowPlanVue(false)}
          onRecharger={() => { supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", client.id).order("created_at", { ascending: false }).then(({ data }) => setCustomProgrammes((data || []).map((p) => ({ ...p, programme_exercices: [...(p.programme_exercices || [])].sort((a, b) => (a.ordre || 0) - (b.ordre || 0)) })))); }}
          onRegenerer={() => setShowPlanCourse(true)}
          onSupprime={(ids) => { setCustomProgrammes((prev) => prev.filter((x) => !ids.includes(x.id))); setShowPlanVue(false); }}
          fireToast={fireToast}
        />
        {showPlanCourse && (
          <PlanCourseGenerateur client={client} fireToast={fireToast} onClose={() => setShowPlanCourse(false)} onCreated={() => { supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", client.id).order("created_at", { ascending: false }).then(({ data }) => setCustomProgrammes((data || []).map((p) => ({ ...p, programme_exercices: [...(p.programme_exercices || [])].sort((a, b) => (a.ordre || 0) - (b.ordre || 0)) })))); }} />
        )}
      </>
    );
  }

  if (selectedProgramme && estSeanceCourse(selectedProgramme)) {
    return (
      <>
        <CourseProgrammeCoach
          programme={selectedProgramme}
          seances={seancesAvecSeries}
          onBack={() => setSelectedProgramme(null)}
          onEdit={() => { setEditingProgramme(selectedProgramme); setShowSeanceForm(true); }}
        />
        {showSeanceForm && (
          <SeanceForm
            clientId={client.id}
            coachId={client.coach_id}
            editingProgramme={editingProgramme}
            onClose={() => { setShowSeanceForm(false); setEditingProgramme(null); }}
            onCreated={() => {
              supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", client.id).order("created_at", { ascending: false }).then(({ data }) => {
                const liste = (data || []).map((p) => ({ ...p, programme_exercices: [...(p.programme_exercices || [])].sort((a, b) => (a.ordre || 0) - (b.ordre || 0)) }));
                setCustomProgrammes(liste);
                const maj = liste.find((p) => p.id === selectedProgramme.id);
                if (maj) setSelectedProgramme(maj); else setSelectedProgramme(null); // séance supprimée
              });
            }}
            fireToast={fireToast}
          />
        )}
      </>
    );
  }

  if (selectedProgramme) {
    const historiqueFiltré = seancesAvecSeries.filter((s) => s.programme_id === selectedProgramme.id || s.nom_programme === selectedProgramme.nom);
    return (
      <div style={appShellStyle}>
        <FontImports />
        <div style={{ width: "100%", maxWidth: 440, padding: "24px 16px 40px", position: "relative", textAlign: "left" }}>
          <button onClick={() => setSelectedProgramme(null)} style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(110,150,255,0.4)", borderRadius: 999, color: C.text, fontWeight: 700, fontSize: 14, display: "inline-flex", alignItems: "center", gap: 4, padding: "8px 16px 8px 10px", marginBottom: 16 }}>
            <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} /> Retour
          </button>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <IconBadge icon={Dumbbell} color="#7FA0FF" size={48} iconSize={23} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 26, lineHeight: 1.1, color: C.textOnBg }}>{selectedProgramme.nom}</div>
                <div style={{ fontSize: 13.5, color: C.textOnBgMuted, marginTop: 2 }}>{selectedProgramme.muscle}</div>
              </div>
            </div>
            <button onClick={() => { setEditingProgramme(selectedProgramme); setShowSeanceForm(true); }} style={{ background: C.blue, border: "none", color: "#FFFFFF", borderRadius: 14, padding: "10px 16px", fontWeight: 800, fontSize: 14, flexShrink: 0 }}>Modifier</button>
          </div>
          <SectionHead icon={TrendingUp} title="Dernière séance" />
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            {[[C.green, "Progrès"], [C.amber, "Stagnation"], [C.red, "Régression"], [C.blue, "Première fois"]].map(([col, lab]) => (
              <span key={lab} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: C.text, background: "rgba(255,255,255,0.06)", border: `1px solid ${col}55`, borderRadius: 999, padding: "5px 11px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: col, boxShadow: `0 0 8px ${col}` }} />{lab}
              </span>
            ))}
          </div>
          {historiqueFiltré.length === 0 ? (
            <Card><div style={{ color: C.textMuted, fontSize: 13 }}>Le client n'a pas encore réalisé cette séance</div></Card>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {historiqueFiltré.slice(0, 1).map((s, sIdx) => {
                // Regroupe les séries par exercice (dans l'ordre d'apparition), et détermine
                // les groupes superset à partir de la définition du programme.
                const seriesDeLaSeance = seriesBySeance[s.id] || [];
                const groupeSupersetParNom = {};
                const echauffementParNom = {};
                const objectifParNom = {};
                for (const pe of selectedProgramme.programme_exercices || []) {
                  if (pe.groupe_superset) groupeSupersetParNom[pe.nom] = pe.groupe_superset;
                  echauffementParNom[pe.nom] = pe.series_echauffement || 0;
                  objectifParNom[pe.nom] = { rpe: pe.rpe || null, tempo: pe.tempo || null };
                }
                const parExercice = [];
                for (const sr of seriesDeLaSeance) {
                  let entry = parExercice.find((e) => e.nom === sr.exercice_nom);
                  if (!entry) {
                    entry = { nom: sr.exercice_nom, series: [], groupeSuperset: groupeSupersetParNom[sr.exercice_nom] || null, objectif: objectifParNom[sr.exercice_nom] || null };
                    parExercice.push(entry);
                  }
                  entry.series.push(sr);
                }
                // Les séries d'échauffement sont toujours enregistrées en premier (numero_serie
                // le plus bas) : on retire ce nombre de séries par exercice, connu depuis la
                // définition du programme, pour n'afficher au coach que les vraies séries de travail.
                for (const entry of parExercice) {
                  entry.series.sort((a, b) => (a.numero_serie || 0) - (b.numero_serie || 0));
                  const nbEchauffement = echauffementParNom[entry.nom] || 0;
                  if (nbEchauffement > 0) entry.series = entry.series.slice(nbEchauffement);
                }
                // Un exercice dont il ne reste plus aucune série après retrait de l'échauffement
                // (le client n'a validé que l'échauffement, sans série de travail) ne doit pas
                // afficher une carte vide.
                const parExerciceAffiche = parExercice.filter((e) => e.series.length > 0);
                // Regroupe les blocs consécutifs de même superset
                const blocs = [];
                let bi = 0;
                while (bi < parExerciceAffiche.length) {
                  const ex = parExerciceAffiche[bi];
                  if (ex.groupeSuperset) {
                    const groupe = [ex];
                    let bj = bi + 1;
                    while (bj < parExerciceAffiche.length && parExerciceAffiche[bj].groupeSuperset === ex.groupeSuperset) {
                      groupe.push(parExerciceAffiche[bj]);
                      bj++;
                    }
                    blocs.push({ type: "superset", exs: groupe });
                    bi = bj;
                  } else {
                    blocs.push({ type: "single", exs: [ex] });
                    bi++;
                  }
                }

                const compteurs = { p: 0, s: 0, r: 0 };
                let volumeTotal = 0;
                for (const e of parExerciceAffiche) {
                  for (const sr of e.series) {
                    volumeTotal += (Number(sr.poids) || 0) * (Number(sr.reps) || 0);
                    const col = getProgressionColor(historiqueFiltré, seriesBySeance, sIdx, sr.exercice_nom, sr.poids, sr.reps);
                    if (col === C.green) compteurs.p++; else if (col === C.amber) compteurs.s++; else if (col === C.red) compteurs.r++;
                  }
                }
                const nbSeries = parExerciceAffiche.reduce((t, e) => t + e.series.length, 0);
                const renderExercice = (ex) => {
                  const objectifTexte = ex.objectif && (ex.objectif.tempo || ex.objectif.rpe)
                    ? [ex.objectif.tempo ? `Tempo ${ex.objectif.tempo}` : null, ex.objectif.rpe ? `RPE cible ${ex.objectif.rpe}` : null].filter(Boolean).join(" · ")
                    : null;
                  const cell = { fontSize: 11.5, color: C.textDim, fontWeight: 700 };
                  return (
                  <div key={ex.nom} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 18, padding: "14px 14px 10px" }}>
                    <div style={{ fontSize: 16, color: C.text, fontWeight: 800, textAlign: "left" }}>{ex.nom}</div>
                    {objectifTexte && (
                      <div style={{ fontSize: 12, color: "#F5C542", fontWeight: 600, marginTop: 3, textAlign: "left" }}>{objectifTexte}</div>
                    )}
                    <div style={{ display: "grid", gridTemplateColumns: "34px 1fr 54px 52px 22px", gap: 6, alignItems: "center", padding: "10px 6px 6px" }}>
                      <span style={cell}>Série</span><span style={cell}>Charge × reps</span><span style={{ ...cell, textAlign: "center" }}>RPE</span><span style={{ ...cell, textAlign: "center" }}>Tempo</span><span />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {ex.series.map((sr, i) => {
                        const couleur = getProgressionColor(historiqueFiltré, seriesBySeance, sIdx, sr.exercice_nom, sr.poids, sr.reps);
                        const Fleche = couleur === C.green ? TrendingUp : couleur === C.red ? TrendingDown : null;
                        return (
                          <div key={i} style={{ display: "grid", gridTemplateColumns: "34px 1fr 54px 52px 22px", gap: 6, alignItems: "center", background: `${couleur}1F`, borderLeft: `4px solid ${couleur}`, borderRadius: 12, padding: "10px 8px 10px 8px" }}>
                            <span style={{ fontSize: 13, fontWeight: 800, color: couleur }}>S{i + 1}</span>
                            <span style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{sr.poids} kg <span style={{ color: C.textMuted, fontWeight: 700 }}>× {sr.reps}</span></span>
                            <span style={{ fontSize: 13.5, fontWeight: 700, color: C.textMuted, textAlign: "center" }}>{sr.rpe ?? "—"}</span>
                            <span style={{ fontSize: 12.5, fontWeight: 600, color: C.textMuted, textAlign: "center" }}>{sr.tempo || "—"}</span>
                            <span style={{ display: "flex", justifyContent: "center" }}>{Fleche ? <Fleche size={15} color={couleur} strokeWidth={3} /> : couleur === C.amber ? <span style={{ fontSize: 15, color: couleur, fontWeight: 800, lineHeight: 1 }}>=</span> : null}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  );
                };

                return (
                  <Card key={s.id} style={{ padding: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 8 }}>
                      <div style={{ fontSize: 19, fontWeight: 800, color: C.text }}>{formatDateDisplay(s.date)}</div>
                      <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 700, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "4px 11px" }}><Clock size={13} /> {fmtTime(s.duree_secondes || 0)}</span>
                    </div>
                    {s.enregistree_auto && <div style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 700, color: "#F5B833", background: "rgba(245,184,51,0.12)", border: "1px solid rgba(245,184,51,0.45)", borderRadius: 999, padding: "3px 10px", marginBottom: 12 }}><AlertCircle size={13} /> Non validée par le client · enregistrée automatiquement</div>}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8, marginBottom: 14 }}>
                      <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: 14, padding: "10px 6px", textAlign: "center" }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>{parExerciceAffiche.length}</div>
                        <div style={{ fontSize: 11.5, color: C.textMuted }}>exercices</div>
                      </div>
                      <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: 14, padding: "10px 6px", textAlign: "center" }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>{nbSeries}</div>
                        <div style={{ fontSize: 11.5, color: C.textMuted }}>séries</div>
                      </div>
                    </div>
                    {nbSeries > 0 && (
                      <div style={{ marginBottom: 14 }}>
                        <div style={{ display: "flex", height: 8, borderRadius: 999, overflow: "hidden", background: "rgba(255,255,255,0.08)" }}>
                          <div style={{ width: `${(compteurs.p / nbSeries) * 100}%`, background: C.green }} />
                          <div style={{ width: `${(compteurs.s / nbSeries) * 100}%`, background: C.amber }} />
                          <div style={{ width: `${(compteurs.r / nbSeries) * 100}%`, background: C.red }} />
                        </div>
                        <div style={{ display: "flex", gap: 12, marginTop: 7, fontSize: 12.5, fontWeight: 700 }}>
                          <span style={{ color: C.green }}>{compteurs.p} progrès</span>
                          <span style={{ color: C.amber }}>{compteurs.s} stagnation</span>
                          <span style={{ color: C.red }}>{compteurs.r} régression</span>
                        </div>
                      </div>
                    )}
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {blocs.map((bloc, bidx) =>
                        bloc.type === "superset" ? (
                          <div key={bidx} style={{ border: `2px solid ${C.blue}`, boxShadow: "0 0 16px rgba(76,125,240,0.35)", borderRadius: 20, padding: 8, display: "flex", flexDirection: "column", gap: 8 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                              <Zap size={12} color={C.blue} />
                              <span style={{ fontSize: 12.5, fontWeight: 700, color: C.blue, textTransform: "none", letterSpacing: 0 }}>Superset</span>
                            </div>
                            {bloc.exs.map(renderExercice)}
                          </div>
                        ) : (
                          renderExercice(bloc.exs[0])
                        )
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
          {showSeanceForm && (
            <SeanceForm
              clientId={client.id}
              coachId={client.coach_id}
              editingProgramme={editingProgramme}
              onClose={() => { setShowSeanceForm(false); setEditingProgramme(null); }}
              onCreated={() => {
                supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", client.id).order("created_at", { ascending: false }).then(({ data }) => setCustomProgrammes((data || []).map((p) => ({ ...p, programme_exercices: [...(p.programme_exercices || [])].sort((a, b) => (a.ordre || 0) - (b.ordre || 0)) }))));
              }}
              fireToast={fireToast}
            />
          )}
        </div>
      </div>
    );
  }
  return (
    <div style={appShellStyle}>
      <FontImports />
      {showNouveautes && (
        <NouveautesClientModal
          client={client}
          evenements={nouveautes}
          onLu={() => { marquerLu(client.id); setShowNouveautes(false); }}
          onFermer={() => setShowNouveautes(false)}
          onOuvrirOnglet={(t) => { setShowNouveautes(false); setTab(t); }}
        />
      )}
      <div style={{ width: "100%", maxWidth: 440, padding: "24px 16px 40px", position: "relative", textAlign: "left" }}>
        <button onClick={onBack} style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(110,150,255,0.4)", borderRadius: 999, color: C.text, fontWeight: 700, fontSize: 14, display: "inline-flex", alignItems: "center", gap: 4, padding: "8px 16px 8px 10px", marginBottom: 18 }}>
          <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} /> Retour
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
          <AvatarInitiales prenom={client.prenom} nom={client.nom} photo={client.photo_url} size={68} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 28, lineHeight: 1.1, color: C.textOnBg }}>{client.prenom} {client.nom}</div>
            {client.objectif_principal && (
              <span style={{ display: "inline-block", marginTop: 8, fontSize: 13, fontWeight: 700, color: "#7FA0FF", background: "rgba(76,125,240,0.18)", border: "1px solid rgba(76,125,240,0.5)", borderRadius: 999, padding: "4px 12px" }}>{client.objectif_principal}</span>
            )}
          </div>
        </div>

        {(() => {
          const dernierPoids = weightHistory.length ? weightHistory[weightHistory.length - 1].poids : client.poids_actuel;
          const premierPoids = weightHistory.length ? weightHistory[0].poids : null;
          const deltaPoids = weightHistory.length > 1 ? dernierPoids - premierPoids : null;
          const ilYa30 = Date.now() - 30 * 86400000;
          const seances30 = seancesAvecSeries.filter((x) => new Date(x.date).getTime() >= ilYa30).length;
          const dernierBilan = checkins.length ? checkins[checkins.length - 1] : null;
          const tuile = { display: "flex", flexDirection: "column", justifyContent: "center", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(110,150,255,0.35)", borderRadius: 18, padding: "12px 10px", textAlign: "center", boxShadow: "0 0 14px rgba(76,125,240,0.18)" };
          return (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 18 }}>
              <div onClick={() => { setTab("bilans"); setTimeout(() => { const el = document.getElementById("coach-poids-chart"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 150); }} style={{ ...tuile, cursor: "pointer", border: "1.5px solid rgba(255,170,50,0.9)", boxShadow: "0 0 0 1px rgba(255,150,30,0.4), 0 0 22px rgba(255,150,30,0.55), 0 0 8px rgba(255,190,80,0.55)" }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: C.text }}>{dernierPoids != null ? Number(dernierPoids).toFixed(1).replace(".", ",") : "—"}<span style={{ fontSize: 12, color: C.textMuted, fontWeight: 700 }}> kg</span></div>
                <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2 }}>Poids{client.poids_objectif ? ` · obj. ${client.poids_objectif}` : ""}</div>
                {deltaPoids != null && deltaPoids !== 0 && <div style={{ fontSize: 12, fontWeight: 800, color: "#F5C542", marginTop: 3 }}>{deltaPoids > 0 ? "+" : ""}{deltaPoids.toFixed(1).replace(".", ",")} kg</div>}
              </div>
              <div style={tuile}>
                <div style={{ fontSize: 22, fontWeight: 800, color: C.text }}>{seances30}</div>
                <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2 }}>Séances · 30 j</div>
              </div>
              <div onClick={() => { setTab("bilans"); setTimeout(() => { const el = document.getElementById("coach-bilans-list"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 150); }} style={{ ...tuile, cursor: "pointer", border: "1.5px solid rgba(140,190,255,0.9)", boxShadow: "0 0 0 1px rgba(140,190,255,0.35), 0 0 22px rgba(120,180,255,0.55), 0 0 8px rgba(160,205,255,0.5)" }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: dernierBilan ? C.text : C.textDim }}>{dernierBilan ? formatDateDisplay(dernierBilan.date) : "—"}</div>
                <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2 }}>Dernier bilan</div>
              </div>
            </div>
          );
        })()}

        <div style={{ display: "flex", gap: 8, marginBottom: 18, overflowX: "auto", paddingBottom: 6, marginLeft: -4, paddingLeft: 4, scrollbarWidth: "none" }}>
          {detailTabs.map((t) => {
            const Icon = t.icon;
            const on = tab === t.key;
            return (
              <button key={t.key} onClick={() => setTab(t.key)} style={{ flexShrink: 0, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 7, padding: "11px 16px", borderRadius: 999, fontSize: 14.5, fontWeight: 700, color: on ? "#FFFFFF" : C.textMuted, background: on ? "linear-gradient(90deg, #4C7DF0, #3B6FE0)" : "rgba(255,255,255,0.05)", border: on ? "1px solid rgba(160,190,255,0.7)" : "1px solid rgba(110,150,255,0.35)", boxShadow: on ? "0 4px 16px rgba(76,125,240,0.55)" : "none" }}>
                <Icon size={16} /> {t.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div style={{ color: C.textOnBgMuted, textAlign: "center", padding: 40 }}>Chargement...</div>
        ) : tab === "programme" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button onClick={() => setShowPlanCourse(true)} style={{ background: "rgba(58,214,160,0.12)", border: "1.5px solid rgba(58,214,160,0.7)", color: "#3AD6A0", borderRadius: 18, padding: "13px", fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: "0 0 16px rgba(58,214,160,0.3)" }}>
              <Footprints size={17} /> Plan course du mois
            </button>
            {showPlanCourse && (
              <PlanCourseGenerateur
                client={client}
                fireToast={fireToast}
                onClose={() => setShowPlanCourse(false)}
                onCreated={() => { supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", client.id).order("created_at", { ascending: false }).then(({ data }) => setCustomProgrammes((data || []).map((p) => ({ ...p, programme_exercices: [...(p.programme_exercices || [])].sort((a, b) => (a.ordre || 0) - (b.ordre || 0)) })))); }}
              />
            )}
            <button onClick={() => setShowSeanceForm(true)} style={{ background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              <Plus size={16} /> Créer une séance
            </button>
            {customProgrammes.length > 0 && (() => {
              const JOURS_ORDRE = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
              const programmesActifs = customProgrammes.filter((p) => programmeVisibleCetteSemaine(p.plan_semaine, p.plan_debut));
              const programmesPlan = customProgrammes.filter((p) => p.plan_semaine && p.plan_debut);
              const avecJour = programmesActifs.filter((p) => p.jour_fixe);
              const sansJour = programmesActifs.filter((p) => !p.jour_fixe);

              // Jours de la semaine en cours déjà validés par le client, pour le suivi vert
              const now = new Date();
              const decalage = (now.getDay() + 6) % 7;
              const lundi = new Date(now);
              lundi.setDate(now.getDate() - decalage);
              const lundiIso = `${lundi.getFullYear()}-${String(lundi.getMonth() + 1).padStart(2, "0")}-${String(lundi.getDate()).padStart(2, "0")}`;
              const joursValidesCetteSemaine = new Set();
              for (const s of seancesAvecSeries) {
                const dateSeanceIso = String(s.date).slice(0, 10);
                if (dateSeanceIso < lundiIso) continue;
                const p = avecJour.find((prog) => prog.id === s.programme_id) || avecJour.find((prog) => prog.nom === s.nom_programme);
                if (p) { joursValidesCetteSemaine.add(p.jour_fixe); joursValidesCetteSemaine.add(`id:${p.id}`); }
              }
              // Jours "validés" uniquement par une séance enregistrée automatiquement (non validée par le client)
              const joursNonValidesCetteSemaine = new Set();
              const joursNormaux = new Set();
              for (const s of seancesAvecSeries) {
                if (String(s.date).slice(0, 10) < lundiIso) continue;
                const p = avecJour.find((prog) => prog.id === s.programme_id) || avecJour.find((prog) => prog.nom === s.nom_programme);
                if (!p) continue;
                (s.enregistree_auto ? joursNonValidesCetteSemaine : joursNormaux).add(`id:${p.id}`);
              }
              for (const j of joursNormaux) joursNonValidesCetteSemaine.delete(j);

              const renderProgCard = (p) => (
                <Card key={p.id} onClick={() => setSelectedProgramme(p)} style={{ cursor: "pointer" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      {p.jour_fixe && (
                        <div style={{ fontSize: 11.5, fontWeight: 600, color: C.blue, textTransform: "capitalize", letterSpacing: 0, marginBottom: 2 }}>{p.jour_fixe}</div>
                      )}
                      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 19, color: C.text }}>{p.nom}</div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button onClick={(e) => { e.stopPropagation(); setEditingProgramme(p); setShowSeanceForm(true); }} style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.blue, borderRadius: 8, padding: "6px 10px", fontSize: 11 }}>Modifier</button>
                      <button onClick={async (e) => { e.stopPropagation(); if (!confirm("Supprimer cette séance ?")) return; const res = await supprimerLignes("programmes", p.id); if (!res.ok) { fireToast(res.message); return; } setCustomProgrammes((prev) => prev.filter((x) => x.id !== p.id)); }} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <div style={{ fontSize: 13.5, color: C.textMuted, marginBottom: 6 }}>{p.muscle}</div>
                  <div style={{ fontSize: 12.5, color: C.textDim }}>
                    {estSeanceCourse(p) ? `Course · ≈ ${estimerCourse(p.course_blocs || []).minutes} min${p.plan_semaine ? ` · semaine ${p.plan_semaine}/4` : ""}` : `${(p.programme_exercices || []).length} exercices · ${(p.programme_exercices || []).reduce((sum, ex) => sum + (ex.sets || 0), 0)} séries`}
                  </div>
                  {p.updated_at && (
                    <div style={{ fontSize: 10, color: C.textDim, marginTop: 3 }}>Modifié le {formatDateDisplay(p.updated_at)}</div>
                  )}
                </Card>
              );
              return (
                <>
                  {avecJour.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 6 }}>
                      <SectionLabel icon={Calendar} onBg>Semaine type</SectionLabel>
                      {showPopupNonValideeCoach && <PopupSeanceNonValidee pourCoach onClose={() => setShowPopupNonValideeCoach(false)} />}
                      {JOURS_ORDRE.flatMap((jour) => {
                        const progsDuJour = avecJour.filter((prog) => prog.jour_fixe === jour);
                        return (progsDuJour.length ? progsDuJour : [null]).map((p, kIdx) => {
                        const estValide = p ? joursValidesCetteSemaine.has(`id:${p.id}`) : false;
                        const course = estSeanceCourse(p);
                        return (
                          <Card
                            key={`${jour}-${p ? p.id : kIdx}`}
                            onClick={() => p && setSelectedProgramme(p)}
                            style={{
                              cursor: p ? "pointer" : "default", display: "flex", alignItems: "center", gap: 14, padding: 16,
                              border: estValide ? `2px solid ${C.green}` : undefined,
                              boxShadow: estValide ? "inset 0 1px 0 rgba(255,255,255,0.12), 0 0 0 1px rgba(58,214,160,0.45), 0 0 26px rgba(58,214,160,0.55), 0 10px 28px rgba(0,0,0,0.4)" : undefined,
                            }}
                          >
                            <div style={{ width: 48, height: 48, borderRadius: 16, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: estValide ? "rgba(58,214,160,0.2)" : "rgba(255,255,255,0.06)", border: `1px solid ${estValide ? "rgba(58,214,160,0.5)" : "rgba(255,255,255,0.08)"}` }}>
                              {estValide ? <Check size={24} color={C.green} strokeWidth={3} /> : p ? (course ? <Footprints size={22} color="#3AD6A0" /> : <Dumbbell size={22} color="#9DB8FF" />) : <span style={{ fontSize: 20 }}>😴</span>}
                            </div>
                            <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                              <div style={{ fontSize: 12.5, fontWeight: 700, color: estValide ? C.green : C.textMuted, textTransform: "capitalize", letterSpacing: 0 }}>
                                {jour}{estValide && " · Validé cette semaine"}
                                {estValide && p && joursNonValidesCetteSemaine.has(`id:${p.id}`) && <EtiquetteNonValidee onClick={() => setShowPopupNonValideeCoach(true)} />}
                              </div>
                              <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 19, color: p ? C.text : C.textDim, marginTop: 2 }}>{p ? p.nom : "Repos"}</div>
                              {p && course && <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}><PastillesCourse blocs={p.course_blocs || []} /></div>}
                              {p && !course && (
                                <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}>
                                  <span style={{ fontSize: 12, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "3px 9px" }}>{(p.programme_exercices || []).length} exercices</span>
                                  <span style={{ fontSize: 12, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "3px 9px" }}>{(p.programme_exercices || []).reduce((sum, ex) => sum + (ex.sets || 0), 0)} séries</span>
                                </div>
                              )}
                            </div>
                            {p && <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ChevronRight size={18} color="#9DB8FF" /></div>}
                          </Card>
                        );
                        });
                      })}
                    </div>
                  )}
                  {programmesPlan.length > 0 && (() => {
                    const debut = programmesPlan[0].plan_debut;
                    const semCourante = semaineDuPlan(debut);
                    const statut = semCourante < 1 ? "Commence le " + formatDateDisplay(String(debut).slice(0, 10)) : semCourante > 4 ? "Plan terminé · crée le mois suivant" : `Semaine ${semCourante}/4 en cours`;
                    const faites = programmesPlan.filter((p) => seancesAvecSeries.some((x) => x.programme_id === p.id)).length;
                    return (
                      <Card onClick={() => setShowPlanVue(true)} style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 12, border: "1.5px solid rgba(58,214,160,0.6)", boxShadow: "0 0 18px rgba(58,214,160,0.25), 0 10px 28px rgba(0,0,0,0.4)" }}>
                        <IconBadge icon={Footprints} color="#3AD6A0" size={44} iconSize={21} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Plan course du mois</div>
                          <div style={{ fontSize: 12.5, color: C.textMuted }}>{programmesPlan[0].plan_objectif || "Course à pied"} · {faites}/{programmesPlan.length} faites</div>
                          <div style={{ fontSize: 12.5, color: semCourante > 4 ? "#F5B833" : "#3AD6A0", fontWeight: 700, marginTop: 2 }}>{statut}</div>
                        </div>
                        <ChevronRight size={20} color="#3AD6A0" />
                      </Card>
                    );
                  })()}
                  {sansJour.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      <SectionLabel icon={Dumbbell} onBg>{avecJour.length > 0 ? "Autres séances (cycle)" : "Séances personnalisées"}</SectionLabel>
                      {sansJour.map(renderProgCard)}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        ) : tab === "routines" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              onClick={() => { setEditingRoutine(null); setShowRoutineModal(true); }}
              style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 13 }}
            >
              <Plus size={16} /> Ajouter une routine
            </button>
            {routinesMobilite.length === 0 ? (
              <Card><div style={{ color: C.textMuted, fontSize: 13 }}>Aucune routine de mobilité pour ce client</div></Card>
            ) : (
              routinesMobilite.map((r) => (
                <Card key={r.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 14, color: C.text, marginBottom: 3 }}>{r.nom}</div>
                      <div style={{ fontSize: 11.5, color: C.textMuted }}>
                        {r.exercices.length} exercice{r.exercices.length > 1 ? "s" : ""} · {r.duree_travail}s effort / {r.duree_repos}s repos
                      </div>
                      <div style={{ display: "flex", gap: 4, marginTop: 6, flexWrap: "wrap" }}>
                        {JOURS_SEMAINE.map((j) => (
                          <span key={j} style={{ fontSize: 10, fontWeight: 700, padding: "3px 6px", borderRadius: 6, background: r.jours.includes(j) ? C.blueSoft : C.surface, color: r.jours.includes(j) ? C.blue : C.textDim }}>
                            {JOURS_SEMAINE_LABEL[j]}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      <button onClick={() => { setEditingRoutine(r); setShowRoutineModal(true); }} style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.blue, borderRadius: 8, padding: "6px 10px", fontSize: 11 }}>Modifier</button>
                      <button onClick={() => supprimerRoutineMobilite(r.id)} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={14} /></button>
                    </div>
                  </div>
                </Card>
              ))
            )}
            {showRoutineModal && (
              <RoutineMobiliteModal
                routineActuelle={editingRoutine}
                onClose={() => { setShowRoutineModal(false); setEditingRoutine(null); }}
                onSave={saveRoutineMobilite}
              />
            )}
          </div>
        ) : tab === "bilans" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <MiniCalendarClient seancesDates={seancesDatesSet} poidsDates={poidsDatesSet} bilansDates={bilansDatesSet} nutritionDates={nutritionDatesSet} onSelectDay={setSelectedJourDetail} />
            {selectedJourDetail && (() => {
              const checkinDuJour = checkins.find((c) => c.date === selectedJourDetail);
              const poidsDuJour = poidsRawList.find((p) => p.date === selectedJourDetail);
              const seanceDuJour = seances.find((s) => s.date === selectedJourDetail);
              const seriesDeLaSeance = seanceDuJour ? (seriesBySeance[seanceDuJour.id] || []) : [];
              const repasDuJour = repas.filter((r) => r.date === selectedJourDetail);
              return (
                <JourDetailModal
                  date={selectedJourDetail}
                  checkin={checkinDuJour}
                  poids={poidsDuJour}
                  seance={seanceDuJour}
                  seriesDeLaSeance={seriesDeLaSeance}
                  repasJour={repasDuJour}
                  onClose={() => setSelectedJourDetail(null)}
                />
              );
            })()}
            <Card>
              <SectionHead icon={Flame} title="Fatigue, sommeil, énergie" color="#F5C542" />
              {checkinsQuotidiens.length === 0 ? (
                <div style={{ color: C.textMuted, fontSize: 14 }}>Aucun check-in quotidien pour le moment</div>
              ) : (
                <>
                  <div style={{ fontSize: 13, color: C.textDim, marginBottom: 12 }}>
                    Moyenne sur les {checkinsQuotidiens.length} derniers jours renseignés
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                    {[
                      { label: "Fatigue", key: "fatigue", col: "#FF8FA0" },
                      { label: "Sommeil", key: "sommeil", col: "#7FA0FF" },
                      { label: "Énergie", key: "energie", col: "#3AD6A0" },
                    ].map((m) => {
                      const avg = checkinsQuotidiens.reduce((a, c) => a + (c[m.key] || 0), 0) / checkinsQuotidiens.length;
                      return (
                        <div key={m.key} style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${m.col}44`, borderRadius: 18, padding: "12px 8px", textAlign: "center" }}>
                          <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 600, marginBottom: 4 }}>{m.label}</div>
                          <div style={{ fontSize: 28, color: C.text, fontWeight: 800, lineHeight: 1.1 }}>{avg.toFixed(1)}<span style={{ fontSize: 13, color: C.textMuted, fontWeight: 700 }}>/5</span></div>
                          <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", margin: "10px 6px 0" }}>
                            <div style={{ height: "100%", width: `${(avg / 5) * 100}%`, borderRadius: 999, background: m.col }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </Card>
            <Card id="coach-poids-chart" style={{ scrollMarginTop: 12 }}>
              <SectionHead icon={TrendingUp} title="Évolution du poids" color="#7FA0FF" />
              {weightHistory.length > 0 ? (
                <>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: 40, fontWeight: 800, color: C.text, lineHeight: 1 }}>{Number(weightHistory[weightHistory.length - 1].poids).toFixed(1).replace(".", ",")}</span>
                    <span style={{ fontSize: 17, fontWeight: 700, color: C.textMuted }}>kg</span>
                    {weightHistory.length > 1 && (() => {
                      const d = weightHistory[weightHistory.length - 1].poids - weightHistory[0].poids;
                      return <span style={{ marginLeft: "auto", background: "rgba(245,184,51,0.2)", border: "1px solid rgba(245,184,51,0.5)", color: "#F8D27A", borderRadius: 12, padding: "5px 11px", fontSize: 13.5, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>{d <= 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />} {d > 0 ? "+" : ""}{d.toFixed(1).replace(".", ",")} kg</span>;
                    })()}
                  </div>
                  <div style={{ height: 180 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={weightHistory} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="coachWgrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#4C7DF0" stopOpacity={0.55} />
                            <stop offset="100%" stopColor="#4C7DF0" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="coachWstroke" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#7FA0FF" />
                            <stop offset="100%" stopColor="#F5C542" />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: C.textDim }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={28} />
                        <YAxis orientation="right" domain={["dataMin - 1", "dataMax + 1"]} tick={{ fontSize: 11, fill: C.textDim }} axisLine={false} tickLine={false} width={34} tickFormatter={(v) => Math.round(v)} />
                        <Tooltip contentStyle={{ background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 12, fontSize: 13 }} />
                        <Area type="monotone" dataKey="poids" stroke="url(#coachWstroke)" strokeWidth={3.5} fill="url(#coachWgrad)"
                          dot={(pr) => (pr.index === weightHistory.length - 1
                            ? <circle key={pr.index} cx={pr.cx} cy={pr.cy} r={7} fill="#FFFFFF" stroke="#F5C542" strokeWidth={4} />
                            : <g key={pr.index} />)}
                          activeDot={{ r: 6, fill: "#FFFFFF", stroke: "#4C7DF0", strokeWidth: 3 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <div style={{ color: C.textMuted, fontSize: 14 }}>Aucune donnée de poids</div>
              )}
            </Card>
            <Card id="coach-bilans-list" style={{ scrollMarginTop: 12 }}>
              <SectionHead icon={ClipboardList} title="Bilans de semaine" count={checkins.length || null} color="#3AD6A0" />
              {checkins.length === 0 ? (
                <div style={{ color: C.textMuted, fontSize: 14 }}>Aucun bilan envoyé</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {checkins.slice().reverse().map((c, i) => {
                  const ouvert = openBilans[c.id ?? i] ?? (i === 0);
                  const QA = ({ q, a, sur5 }) => a === null || a === undefined || a === "" ? null : (
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ fontSize: 13.5, color: C.textMuted, fontWeight: 600, marginBottom: 7 }}>{q}</div>
                      {sur5 ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ flex: 1, height: 8, borderRadius: 999, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
                            <div style={{ width: `${(a / 5) * 100}%`, height: "100%", borderRadius: 999, background: "linear-gradient(90deg, #4C7DF0, #F5C542)" }} />
                          </div>
                          <span style={{ fontSize: 15, color: C.text, fontWeight: 800 }}>{a}<span style={{ color: C.textMuted, fontWeight: 600 }}>/5</span></span>
                        </div>
                      ) : (
                        <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: "11px 14px", color: C.text, fontSize: 14.5, lineHeight: 1.45 }}>
                          {a}
                        </div>
                      )}
                    </div>
                  );
                  const chip = (txt, col) => <span key={txt} style={{ fontSize: 12.5, fontWeight: 700, color: col, background: "rgba(255,255,255,0.06)", borderRadius: 999, padding: "4px 10px" }}>{txt}</span>;
                  return (
                    <div key={c.id ?? i} style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${ouvert ? "rgba(110,150,255,0.5)" : "rgba(255,255,255,0.08)"}`, borderRadius: 20, padding: 14 }}>
                      <button onClick={() => setOpenBilans({ ...openBilans, [c.id ?? i]: !ouvert })} style={{ width: "100%", background: "transparent", border: "none", padding: 0, textAlign: "left", color: C.text }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: 17, fontWeight: 800 }}>{formatDateDisplay(c.date)}</span>
                          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            {c.cent_pourcent === true && <span style={{ fontSize: 12, fontWeight: 800, color: "#3AD6A0", background: "rgba(58,214,160,0.16)", borderRadius: 999, padding: "3px 9px" }}>100 %</span>}
                            {c.cent_pourcent === false && <span style={{ fontSize: 12, fontWeight: 800, color: "#F5C542", background: "rgba(245,197,66,0.16)", borderRadius: 999, padding: "3px 9px" }}>{c.estimation_pourcentage != null ? `${c.estimation_pourcentage} %` : "Pas 100 %"}</span>}
                            <ChevronDown size={18} color={C.textMuted} style={{ transform: ouvert ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                          </span>
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                          {c.sensation_force != null && chip(`Force ${c.sensation_force}/5`, "#7FA0FF")}
                          {c.satisfaction != null && chip(`Satisfaction ${c.satisfaction}/5`, "#F5C542")}
                          {c.motivation != null && chip(`Motivation ${c.motivation}/5`, "#3AD6A0")}
                          {c.heures_sommeil != null && chip(`Sommeil ${c.heures_sommeil} h`, "#B9C4E0")}
                          {c.ecarts_nutrition != null && chip(`Écarts ${c.ecarts_nutrition >= 3 ? "3+" : c.ecarts_nutrition}`, c.ecarts_nutrition > 0 ? "#F28C38" : "#B9C4E0")}
                        </div>
                      </button>
                      {ouvert && (
                        <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                          <QA q="Sensation de force" a={c.sensation_force} sur5 />
                          <QA q="Un exercice t'a posé problème ?" a={c.douleurs} />
                          <QA q="Écarts nutritionnels cette semaine" a={c.ecarts_nutrition != null ? (c.ecarts_nutrition >= 3 ? "3+" : String(c.ecarts_nutrition)) : null} />
                          <QA q="Qu'as-tu mangé en dehors du plan ?" a={c.description_ecarts} />
                          <QA q="Heures de sommeil moyennes par nuit" a={c.heures_sommeil != null ? `${c.heures_sommeil} h` : null} />
                          <QA q="Satisfaction de la semaine" a={c.satisfaction} sur5 />
                          <QA q="Pourquoi es-tu (ou pas) satisfait(e) de ta semaine ?" a={c.satisfaction_raison} />
                          <QA q="As-tu été à 100 % cette semaine ?" a={c.cent_pourcent === true ? "Oui" : c.cent_pourcent === false ? "Non" : null} />
                          <QA q="Pourquoi ?" a={c.pourquoi_pas_cent} />
                          <QA q="À combien tu t'estimes ?" a={c.estimation_pourcentage != null ? `${c.estimation_pourcentage} %` : null} />
                          <QA q="Motivation" a={c.motivation} sur5 />
                          <QA q="Commentaire libre pour ton coach" a={c.commentaire} />
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
              )}
            </Card>

            <Card>
              <SectionHead icon={Camera} title="Bilan photo" color="#F5C542" />
              {photosHistoryCoach.length === 0 ? (
                <div style={{ color: C.textMuted, fontSize: 14 }}>Aucune photo envoyée</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {PHOTO_CATS.map((cat) => {
                    const photosCat = photosHistoryCoach
                      .filter((p) => p.categorie === cat.key)
                      .slice()
                      .sort((a, b) => new Date(a.date) - new Date(b.date));
                    if (photosCat.length === 0) return null;
                    return (
                      <div key={cat.key}>
                        <div style={{ fontSize: 14.5, fontWeight: 700, color: C.text, marginBottom: 8, textTransform: "none", letterSpacing: 0 }}>{cat.nom}</div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                          {photosCat.map((p) => (
                            <div key={p.id} style={{ position: "relative" }}>
                              <div
                                onClick={() => setZoomPhoto(p.url)}
                                style={{ width: "100%", aspectRatio: "3/4", borderRadius: 16, background: `url(${p.url}) center/cover`, border: "1px solid rgba(110,150,255,0.45)", boxShadow: "0 0 12px rgba(76,125,240,0.25)", cursor: "pointer" }}
                              />
                              <div style={{ fontSize: 11.5, fontWeight: 600, color: C.textMuted, textAlign: "center", marginTop: 4 }}>{formatDateDisplay(p.date)}</div>
                              <button
                                onClick={() => supprimerPhotoBilan(p)}
                                disabled={suppressionPhotoId === p.id}
                                title="Supprimer cette photo"
                                style={{
                                  position: "absolute", top: 3, right: 3, width: 20, height: 20, borderRadius: "50%",
                                  background: "rgba(0,0,0,0.65)", border: "none", color: "#FFFFFF",
                                  display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                                  opacity: suppressionPhotoId === p.id ? 0.5 : 1,
                                }}
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
            {zoomPhoto && (
              <div
                style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 200, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20 }}
                onClick={() => setZoomPhoto(null)}
              >
                <button onClick={() => setZoomPhoto(null)} style={{ position: "absolute", top: 20, right: 20, background: "transparent", border: "none", color: "#FFFFFF" }}><X size={26} /></button>
                <img src={zoomPhoto} alt="" style={{ maxWidth: "100%", maxHeight: "85vh", borderRadius: 12, objectFit: "contain" }} onClick={(e) => e.stopPropagation()} />
                <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.6)", marginTop: 14 }}>Appuie longuement sur la photo pour l'enregistrer / la partager</div>
              </div>
            )}

            <Card>
              <SectionHead icon={Target} title="Mensurations" color="#B9C4E0" />
              {mensurationsCoach.length === 0 ? (
                <div style={{ color: C.textMuted, fontSize: 14 }}>Aucune mensuration envoyée</div>
              ) : (() => {
                const CHAMPS = [
                  ["Taille", "tour_taille"], ["Poitrine", "tour_poitrine"], ["Épaule", "tour_epaule"],
                  ["Bras D", "tour_bras_droit"], ["Bras G", "tour_bras_gauche"],
                  ["Avant-bras D", "tour_avant_bras_droit"], ["Avant-bras G", "tour_avant_bras_gauche"],
                  ["Cuisse D", "tour_cuisse_droite"], ["Cuisse G", "tour_cuisse_gauche"],
                  ["Mollet D", "tour_mollet_droit"], ["Mollet G", "tour_mollet_gauche"],
                ];
                const tri = mensurationsCoach.slice().sort((x, y) => String(y.date).localeCompare(String(x.date)));
                const dernier = tri[0];
                const precedent = tri[1];
                return (
                  <>
                    <div style={{ fontSize: 13, color: C.textDim, marginBottom: 10 }}>Dernière mesure : {formatDateDisplay(dernier.date)}{precedent ? ` · écart vs ${formatDateDisplay(precedent.date)}` : ""}</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      {CHAMPS.map(([lab, key]) => {
                        const v = dernier[key];
                        if (v == null) return null;
                        const dv = precedent && precedent[key] != null ? v - precedent[key] : null;
                        return (
                          <div key={key} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: "10px 12px" }}>
                            <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 600 }}>{lab}</div>
                            <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 2 }}>
                              <span style={{ fontSize: 22, fontWeight: 800, color: C.text }}>{v}</span><span style={{ fontSize: 12, color: C.textMuted }}>cm</span>
                              {dv != null && dv !== 0 && <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 800, color: dv > 0 ? "#3AD6A0" : "#FF8FA0" }}>{dv > 0 ? "+" : ""}{Number(dv.toFixed(1))}</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </Card>
          </div>
        ) : tab === "nutrition" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Card>
              <SectionHead icon={Flame} title="Plan alimentaire" color="#F5C542" action={
                <button onClick={() => setShowPlanEditor(true)} style={{ background: C.blueSoft, border: `1px solid ${C.blueBorder}`, borderRadius: 999, padding: "6px 14px", color: "#7FA0FF", fontSize: 13.5, fontWeight: 800 }}>Modifier</button>
              } />
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 14 }}>
                <span style={{ fontSize: 44, color: C.text, fontWeight: 800, lineHeight: 1 }}>{planAlimentaire.kcal}</span>
                <span style={{ fontSize: 16, color: C.textMuted, fontWeight: 700 }}>kcal / jour</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {[["Protéines", planAlimentaire.prot, "#7FA0FF"], ["Glucides", planAlimentaire.gluc, "#3AD6A0"], ["Lipides", planAlimentaire.lip, "#F5C542"]].map(([lab, val, col]) => (
                  <div key={lab} style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${col}55`, borderRadius: 16, padding: "10px 6px", textAlign: "center" }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: col }}>{val}<span style={{ fontSize: 12, fontWeight: 700 }}> g</span></div>
                    <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 600, marginTop: 2 }}>{lab}</div>
                  </div>
                ))}
              </div>
              {(planAlimentaire.protParKg != null || planAlimentaire.lipParKg != null) && (
                <div style={{ fontSize: 12.5, color: C.textDim, marginTop: 10 }}>
                  Basé sur le poids de corps ({client.poids_actuel || "-"} kg) · glucides = reste des calories
                </div>
              )}
            </Card>
            {repas.length === 0 ? (
              <Card><div style={{ color: C.textMuted, fontSize: 13 }}>Aucun repas enregistré</div></Card>
            ) : (
              <CalendrierNutritionCoach repas={repas} plan={planAlimentaire} />
            )}
          </div>
        ) : null}
        {showPlanEditor && (
          <PlanAlimentaireModal
            planActuel={planAlimentaire}
            client={client}
            onClose={() => setShowPlanEditor(false)}
            onSave={async (nouveauPlan) => {
              try {
                // Repasser en mode % désactive le mode "par poids de corps" s'il était actif.
                const { error } = await supabase.from("profils").update({
                  objectif_calories: nouveauPlan.kcal,
                  pct_prot: nouveauPlan.pctProt,
                  pct_gluc: nouveauPlan.pctGluc,
                  pct_lip: nouveauPlan.pctLip,
                  prot_par_kg: null,
                  lip_par_kg: null,
                }).eq("id", client.id);
                if (error) throw error;
                client.prot_par_kg = null;
                client.lip_par_kg = null;
                setPlanAlimentaire({
                  ...nouveauPlan,
                  protParKg: null,
                  lipParKg: null,
                  prot: Math.round((nouveauPlan.kcal * nouveauPlan.pctProt / 100) / 4),
                  gluc: Math.round((nouveauPlan.kcal * nouveauPlan.pctGluc / 100) / 4),
                  lip: Math.round((nouveauPlan.kcal * nouveauPlan.pctLip / 100) / 9),
                });
                fireToast("Plan alimentaire mis à jour", "green");
                setShowPlanEditor(false);
              } catch (err) {
                console.error(err);
                fireToast("Erreur mise à jour du plan");
              }
            }}
            onSaveParJour={async (kcalParJour) => {
              try {
                const { error } = await supabase.from("profils").update({
                  objectifs_kcal_par_jour: JSON.stringify(kcalParJour),
                }).eq("id", client.id);
                if (error) throw error;
                client.objectifs_kcal_par_jour = JSON.stringify(kcalParJour);
                setPlanAlimentaire((prev) => ({ ...prev, kcal: kcalParJour[jourDuJourFr()] ?? prev.kcal }));
                fireToast("Calories par jour mises à jour", "green");
                setShowPlanEditor(false);
              } catch (err) {
                console.error(err);
                fireToast("Erreur mise à jour du plan par jour");
              }
            }}
            onSaveParKg={async ({ protParKg, lipParKg }) => {
              try {
                const { error } = await supabase.from("profils").update({
                  prot_par_kg: protParKg,
                  lip_par_kg: lipParKg,
                }).eq("id", client.id);
                if (error) throw error;
                client.prot_par_kg = protParKg;
                client.lip_par_kg = lipParKg;
                const poidsClient = client.poids_actuel || 0;
                const prot = Math.round(protParKg * poidsClient);
                const lip = Math.round(lipParKg * poidsClient);
                setPlanAlimentaire((prev) => ({
                  ...prev,
                  protParKg,
                  lipParKg,
                  prot,
                  lip,
                  gluc: Math.max(0, Math.round((prev.kcal - prot * 4 - lip * 4) / 4)),
                }));
                fireToast("Objectifs par poids de corps mis à jour", "green");
                setShowPlanEditor(false);
              } catch (err) {
                console.error(err);
                fireToast("Erreur mise à jour des objectifs par poids");
              }
            }}
            onSaveNutritionParJour={async (joursConfig) => {
              try {
                const { error } = await supabase.from("profils").update({
                  nutrition_par_jour: JSON.stringify(joursConfig),
                }).eq("id", client.id);
                if (error) throw error;
                client.nutrition_par_jour = JSON.stringify(joursConfig);
                const cfgToday = joursConfig[jourDuJourFr()];
                if (cfgToday) {
                  const m = calculerMacros(cfgToday.kcal, cfgToday, client.poids_actuel || 0);
                  setPlanAlimentaire((prev) => ({
                    ...prev,
                    kcal: parseInt(cfgToday.kcal) || prev.kcal,
                    protParKg: cfgToday.macroMode === "poids" ? cfgToday.protParKg : null,
                    lipParKg: cfgToday.macroMode === "poids" ? cfgToday.lipParKg : null,
                    prot: m.prot, gluc: m.gluc, lip: m.lip,
                  }));
                }
                fireToast("Répartition des macros mise à jour", "green");
                setShowPlanEditor(false);
              } catch (err) {
                console.error(err);
                fireToast("Erreur mise à jour de la répartition des macros");
              }
            }}
          />
        )}
        {tab === "profil" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Card>
              <SectionHead icon={User} title="Informations personnelles" />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {[["Prénom", client.prenom], ["Nom", client.nom], ["Âge", client.age ? `${client.age} ans` : "-"], ["Taille", client.taille ? `${client.taille} cm` : "-"], ["Poids actuel", client.poids_actuel ? `${client.poids_actuel} kg` : "-"], ["Objectif de poids", client.poids_objectif ? `${client.poids_objectif} kg` : "-"]].map(([lab, val]) => (
                  <div key={lab} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: "10px 12px" }}>
                    <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 600 }}>{lab}</div>
                    <div style={{ fontSize: 17, color: C.text, fontWeight: 800, marginTop: 2 }}>{val}</div>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <SectionHead icon={Target} title="Objectifs" color="#F5C542" />
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[["Objectif principal", client.objectif_principal], ["Objectif secondaire", client.objectif_secondaire]].map(([lab, val]) => (
                  <div key={lab} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: "10px 14px" }}>
                    <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 600 }}>{lab}</div>
                    <div style={{ fontSize: 16, color: C.text, fontWeight: 700, marginTop: 2 }}>{val || "-"}</div>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <SectionHead icon={Bell} title={<>Notifications push</>} />
              {notifActivees === null ? (
                <div style={{ fontSize: 13, color: C.textMuted }}>Vérification...</div>
              ) : notifActivees ? (
                <div style={{ fontSize: 13, color: C.green, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                  <CheckCircle2 size={15} /> Activées par le client
                </div>
              ) : (
                <div style={{ fontSize: 13, color: C.textMuted, fontWeight: 600 }}>
                  Non activées (le client n'a pas encore autorisé les notifications)
                </div>
              )}
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.cardBorderLight}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>Notifications automatiques</div>
                  <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2 }}>
                    {notifsCoachActivees ? "Ce client reçoit les rappels et alertes automatiques." : "Désactivées : ce client ne recevra plus aucune notification push, même si l'app le déclenche."}
                  </div>
                </div>
                <button
                  onClick={toggleNotifsCoach}
                  disabled={savingNotifsCoach}
                  style={{
                    flexShrink: 0, border: "none", borderRadius: 999, padding: "8px 14px", fontSize: 12, fontWeight: 800,
                    background: notifsCoachActivees ? C.greenSoft : C.surface, color: notifsCoachActivees ? C.green : C.textMuted,
                    opacity: savingNotifsCoach ? 0.6 : 1,
                  }}
                >
                  {notifsCoachActivees ? "Activées — couper" : "Désactivées — réactiver"}
                </button>
              </div>
            </Card>
            <ResetPasswordCard client={client} fireToast={fireToast} />

            <Card>
              <SectionHead icon={Clock} title="Connexions récentes" color="#B9C4E0" />
              {connexionsRecentes.length === 0 ? (
                <div style={{ fontSize: 12.5, color: C.textMuted }}>Aucune connexion enregistrée pour le moment.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {connexionsRecentes.map((c, i) => (
                    <div key={i} style={{ fontSize: 12.5, color: C.text, display: "flex", justifyContent: "space-between" }}>
                      <span>{i === 0 ? "Dernière connexion" : "Connexion"}</span>
                      <span style={{ color: C.textMuted }}>{new Date(c.connected_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <SectionHead icon={ClipboardList} title="Note privée" color="#F5C542" />
              <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 10 }}>
                Visible uniquement par toi — le client n'y a jamais accès.
              </div>
              <textarea
                value={notePrivee}
                onChange={(e) => setNotePrivee(e.target.value)}
                placeholder="Ex : sensible au genou droit, préfère s'entraîner le matin..."
                rows={4}
                style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 13, resize: "none", marginBottom: 10 }}
              />
              <button onClick={enregistrerNote} disabled={savingNote} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "11px", fontWeight: 800, fontSize: 13, opacity: savingNote ? 0.6 : 1 }}>
                {savingNote ? "Enregistrement..." : "Enregistrer la note"}
              </button>
            </Card>

            <Card>
              <SectionHead icon={Folder} title={<>Visibilité</>} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: 12.5, color: C.textMuted, maxWidth: 240 }}>
                  {masque ? "Ce client est masqué de ta liste principale (visible dans \"Archivés\")." : "Ce client apparaît dans ta liste principale de clients."}
                </div>
                <button
                  onClick={toggleMasque}
                  style={{ background: masque ? C.amber : C.surface, border: `1px solid ${masque ? C.amber : C.cardBorderLight}`, color: masque ? "#3D2600" : C.blue, borderRadius: 10, padding: "9px 12px", fontWeight: 700, fontSize: 12, flexShrink: 0 }}
                >
                  {masque ? "Réafficher" : "Masquer"}
                </button>
              </div>
            </Card>

            <Card style={{ border: `1px solid ${C.red}` }}>
              <SectionHead icon={Trash2} title={<>Zone dangereuse</>} color={C.red} />
              <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 10 }}>
                Supprime définitivement ce client et toutes ses données (séances, nutrition, bilans, photos). À utiliser quand le suivi est terminé.
              </div>
              <button onClick={supprimerClient} disabled={deleting} style={{ width: "100%", background: C.red, border: "none", color: "#FFFFFF", borderRadius: 12, padding: "11px", fontWeight: 800, fontSize: 13, opacity: deleting ? 0.6 : 1 }}>
                {deleting ? "Suppression..." : "Supprimer ce client"}
              </button>
            </Card>
          </div>
        )}
      </div>
        {showSeanceForm && (
          <SeanceForm
            clientId={client.id}
            coachId={client.coach_id}
            editingProgramme={editingProgramme}
            onClose={() => { setShowSeanceForm(false); setEditingProgramme(null); }}
            onCreated={() => {
              supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", client.id).order("created_at", { ascending: false }).then(({ data }) => setCustomProgrammes((data || []).map((p) => ({ ...p, programme_exercices: [...(p.programme_exercices || [])].sort((a, b) => (a.ordre || 0) - (b.ordre || 0)) }))));
            }}
            fireToast={fireToast}
          />
        )}
    </div>
  );
}

const parseFrDate = (str) => {
  if (!str) return null;
  const parts = str.split("/").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [d, m, y] = parts;
  return new Date(y, m - 1, d);
};

/* ---------- Coach : liste « À traiter » (qui relancer aujourd'hui) ---------- */

/* ---------- Coach : « Ta semaine » (récap lundi → dimanche des clients en suivi) ---------- */


function CoachDashboard({ coachProfil, onLogout, fireToast, viewMode, setViewMode }) {
  const [coachTab, setCoachTab] = useState("dashboard");
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [recentSeances, setRecentSeances] = useState([]);
  const [recentBilans, setRecentBilans] = useState([]);
  const [dernierBilanParClient, setDernierBilanParClient] = useState({});
  const [seancesEnAttente, setSeancesEnAttente] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroupe, setSelectedGroupe] = useState("Tous");
  const [editingGroupeId, setEditingGroupeId] = useState(null);
  const [groupeInput, setGroupeInput] = useState("");
  const [tachesEnAttenteCount, setTachesEnAttenteCount] = useState(0);
  const [tachesApercu, setTachesApercu] = useState([]);
  const [tachesTotal, setTachesTotal] = useState(0);
  const [dernierSeanceParClient, setDernierSeanceParClient] = useState({});
  const [premiereSeanceParClient, setPremiereSeanceParClient] = useState({});
  const [derniereConnexionParClient, setDerniereConnexionParClient] = useState({});
  const [tendancePoidsParClient, setTendancePoidsParClient] = useState({});
  const [gestionSuivi, setGestionSuivi] = useState(false);
  const [voirAutonomes, setVoirAutonomes] = useState(false);

  useEffect(() => {
    supabase
      .from("taches")
      .select("id", { count: "exact", head: true })
      .eq("coach_id", coachProfil.id)
      .eq("statut", "a_faire")
      .then(({ count }) => setTachesEnAttenteCount(count || 0));
  }, [coachProfil.id, coachTab]);

  const loadClients = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("profils")
        .select("*")
        .eq("coach_id", coachProfil.id)
        .eq("role", "client")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const clientsData = data || [];
      setClients(clientsData);

      if (clientsData.length > 0) {
        const ids = clientsData.map((c) => c.id);
        const today = todayIso();
        const [seancesRes, bilansRes, programmesRes, seancesAujourdhuiRes, allSeancesRes, poidsRes, tachesRes, connexionsRes] = await Promise.all([
          supabase.from("seances").select("*").in("profil_id", ids).order("date", { ascending: false }).limit(8),
          supabase.from("bilans_semaine").select("id, profil_id, date").in("profil_id", ids).limit(150),
          supabase.from("programmes").select("id, profil_id, nom").in("profil_id", ids).order("created_at", { ascending: true }),
          supabase.from("seances").select("profil_id").in("profil_id", ids).eq("date", today),
          supabase.from("seances").select("profil_id, date").in("profil_id", ids).order("date", { ascending: false }).limit(500),
          supabase.from("poids_historique").select("profil_id, poids, date").in("profil_id", ids).order("date", { ascending: false }).limit(300),
          supabase.from("taches").select("*", { count: "exact" }).eq("coach_id", coachProfil.id).eq("statut", "a_faire").order("date_echeance", { ascending: true }).limit(2),
          supabase.from("connexions_log").select("profil_id, connected_at").in("profil_id", ids).order("connected_at", { ascending: false }).limit(500),
        ]);
        setRecentSeances(dedoublonnerSeances(seancesRes.data || [], () => 0));
        setTachesApercu(tachesRes.data || []);
        setTachesTotal(tachesRes.count ?? (tachesRes.data || []).length);

        const derniereConnexion = {};
        for (const c of connexionsRes.data || []) {
          if (!derniereConnexion[c.profil_id]) derniereConnexion[c.profil_id] = c.connected_at;
        }
        setDerniereConnexionParClient(derniereConnexion);

        const dernierSeance = {};
        const premiereSeance = {};
        for (const s of allSeancesRes.data || []) {
          if (!dernierSeance[s.profil_id]) dernierSeance[s.profil_id] = s.date;
          if (!premiereSeance[s.profil_id] || s.date < premiereSeance[s.profil_id]) premiereSeance[s.profil_id] = s.date;
        }
        setDernierSeanceParClient(dernierSeance);
        setPremiereSeanceParClient(premiereSeance);

        const poidsParClient = {};
        for (const p of poidsRes.data || []) {
          if (!poidsParClient[p.profil_id]) poidsParClient[p.profil_id] = [];
          if (poidsParClient[p.profil_id].length < 2) poidsParClient[p.profil_id].push(p);
        }
        const tendance = {};
        for (const [cid, arr] of Object.entries(poidsParClient)) {
          if (arr.length < 2) continue;
          tendance[cid] = { delta: Number(arr[0].poids) - Number(arr[1].poids), actuel: Number(arr[0].poids) };
        }
        setTendancePoidsParClient(tendance);

        const bilansAvecDate = (bilansRes.data || [])
          .map((b) => ({ ...b, dateParsed: parseDateFlexible(b.date) }))
          .filter((b) => b.dateParsed)
          .sort((a, b) => b.dateParsed - a.dateParsed);
        setRecentBilans(bilansAvecDate.slice(0, 6));

        const latestByClient = {};
        for (const b of bilansAvecDate) {
          if (!latestByClient[b.profil_id]) latestByClient[b.profil_id] = b.dateParsed;
        }
        setDernierBilanParClient(latestByClient);

        const profilsAvecSeanceAujourdhui = new Set((seancesAujourdhuiRes.data || []).map((s) => s.profil_id));
        const premierProgrammeParClient = {};
        for (const p of programmesRes.data || []) {
          if (!premierProgrammeParClient[p.profil_id]) premierProgrammeParClient[p.profil_id] = p.nom;
        }
        const enAttente = clientsData
          .filter((c) => premierProgrammeParClient[c.id] && !profilsAvecSeanceAujourdhui.has(c.id))
          .map((c) => ({ client: c, programme: premierProgrammeParClient[c.id] }));
        setSeancesEnAttente(enAttente);
      } else {
        setRecentSeances([]);
        setRecentBilans([]);
        setDernierBilanParClient({});
        setSeancesEnAttente([]);
        setTachesApercu([]);
        setTachesTotal(0);
        setDernierSeanceParClient({});
        setPremiereSeanceParClient({});
        setTendancePoidsParClient({});
      }
    } catch (err) {
      console.error(err);
      fireToast("Erreur chargement clients");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
    // Rattrape les séances oubliées des clients, puis recharge si de nouvelles ont été créées.
    rattraperSeancesOubliees().then((r) => { if (r && r.enregistrees > 0) loadClients(); });
  }, [coachProfil.id]);

  const saveGroupe = async (clientId, groupe) => {
    try {
      const { error } = await supabase.from("profils").update({ groupe: groupe || null }).eq("id", clientId);
      if (error) throw error;
      setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, groupe: groupe || null } : c)));
      setEditingGroupeId(null);
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement dossier");
    }
  };

  const clientsActifs = useMemo(() => clients.filter((c) => !c.masque), [clients]); // hors clients archivés
  const clientsSuivis = useMemo(() => clientsActifs.filter((c) => c.suivi !== "autonome"), [clientsActifs]);
  const clientsAutonomes = useMemo(() => clientsActifs.filter((c) => c.suivi === "autonome"), [clientsActifs]);
  const bilansEnAttente = useMemo(() => {
    const today = new Date();
    return clientsSuivis
      .map((c) => {
        const derniere = dernierBilanParClient[c.id];
        const joursSince = derniere ? Math.floor((today - derniere) / 86400000) : null;
        return { client: c, joursSince };
      })
      .filter((x) => x.joursSince === null || x.joursSince > 7)
      .sort((a, b) => (b.joursSince ?? 9999) - (a.joursSince ?? 9999));
  }, [clientsSuivis, dernierBilanParClient]);

  const clientsInactifs = useMemo(() => {
    const today = todayIso();
    return clients
      .map((c) => {
        const derniereDate = dernierSeanceParClient[c.id];
        if (!derniereDate) return { client: c, joursSince: null };
        const joursSince = Math.floor((new Date(today) - new Date(derniereDate)) / 86400000);
        return { client: c, joursSince };
      })
      .filter((x) => x.joursSince === null || x.joursSince > 7)
      .sort((a, b) => (b.joursSince ?? 9999) - (a.joursSince ?? 9999));
  }, [clients, dernierSeanceParClient]);

  const groupesDisponibles = useMemo(() => {
    const set = new Set(clients.map((c) => c.groupe).filter(Boolean));
    return Array.from(set);
  }, [clients]);

  // Nouveautés par client (+N) : recalculées au chargement et à chaque retour de fiche
  const [nouveautesParClient, setNouveautesParClient] = useState({});
  useEffect(() => {
    if (selectedClient || clients.length === 0) return;
    let actif = true;
    compterNouveautesClients(clients.map((c) => c.id))
      .then((r) => { if (actif) setNouveautesParClient(r); })
      .catch((e) => console.error("Compteur nouveautés :", e));
    // Revenir sur l'appli (ex : après avoir coché « Lu » sur un autre appareil) recalcule les +N
    const auRetour = () => {
      if (document.visibilityState !== "visible") return;
      compterNouveautesClients(clients.map((c) => c.id)).then((r) => { if (actif) setNouveautesParClient(r); }).catch(() => {});
    };
    document.addEventListener("visibilitychange", auRetour);
    window.addEventListener("focus", auRetour);
    return () => { actif = false; document.removeEventListener("visibilitychange", auRetour); window.removeEventListener("focus", auRetour); };
  }, [clients, selectedClient]);

  const clientsFiltres = useMemo(() => {
    return clients
      .filter((c) => {
        const matchSearch = `${c.prenom} ${c.nom}`.toLowerCase().includes(searchQuery.toLowerCase());
        if (selectedGroupe === "Archivés") return matchSearch && c.masque;
        if (c.masque) return false; // les clients masqués n'apparaissent que dans "Archivés"
        const matchGroupe = selectedGroupe === "Tous" || (selectedGroupe === "Sans dossier" ? !c.groupe : c.groupe === selectedGroupe);
        return matchSearch && matchGroupe;
      })
      .sort((a, b) => trierClients(a, b));
  }, [clients, searchQuery, selectedGroupe, nouveautesParClient, dernierSeanceParClient, derniereConnexionParClient]);

  // Ordre des clients : avec du nouveau d'abord, puis par activité
  function trierClients(a, b) {
        const na = nouveautesParClient[a.id], nb = nouveautesParClient[b.id];
        if (na?.n && nb?.n) return nb.dernier - na.dernier;
        if (na?.n) return -1;
        if (nb?.n) return 1;
        // Puis par activité : dernière séance la plus récente d'abord, puis dernière connexion,
        // les clients jamais actifs en bas.
        const sa = dernierSeanceParClient[a.id] || "", sb = dernierSeanceParClient[b.id] || "";
        if (sa !== sb) return sa < sb ? 1 : -1;
        const ca = derniereConnexionParClient[a.id] || "", cb = derniereConnexionParClient[b.id] || "";
        if (ca !== cb) return ca < cb ? 1 : -1;
        return `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`, "fr");
  }

  // Tableau de bord : clients les plus récemment actifs d'abord (séance ou connexion)
  const activiteDe = (c) => { const sd = dernierSeanceParClient[c.id] || "", cn = String(derniereConnexionParClient[c.id] || "").slice(0, 10); return sd > cn ? sd : cn; };
  const parActiviteRecente = (a, b) => { const x = activiteDe(a), y = activiteDe(b); return x === y ? trierClients(a, b) : x < y ? 1 : -1; };
  // Ligne compacte d'un client (tableau de bord)
  const ligneClient = (c) => {
    const derniereDate = dernierSeanceParClient[c.id];
    const joursSince = derniereDate ? Math.floor((new Date(todayIso()) - new Date(derniereDate)) / 86400000) : null;
    const actif = joursSince !== null && joursSince <= 2;
    const nv = nouveautesParClient[c.id]?.n || 0;
    return (
      <div key={c.id} onClick={() => setSelectedClient(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 14, cursor: "pointer", background: "rgba(255,255,255,0.04)", border: `1px solid ${nv ? "rgba(245,184,51,0.4)" : "rgba(255,255,255,0.07)"}` }}>
        <div style={{ position: "relative", flexShrink: 0 }}>
          <AvatarInitiales prenom={c.prenom} nom={c.nom} photo={c.photo_url} size={36} ring={nv ? "#F5B833" : undefined} />
          {nv > 0 && <span style={{ position: "absolute", top: -5, right: -7, minWidth: 20, height: 18, padding: "0 4px", borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#FFD25A,#F59A20)", color: "#2A1600", fontSize: 10.5, fontWeight: 900, border: "2px solid #0B1029" }}>+{nv}</span>}
        </div>
        <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.prenom} {c.nom}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, fontWeight: 600, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 4, color: actif ? C.green : joursSince === null ? C.textDim : C.red }}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: "currentColor" }} />
              {joursSince === null ? "Jamais actif" : joursSince === 0 ? "Actif aujourd'hui" : `Actif il y a ${joursSince} j`}
            </span>
            {derniereConnexionParClient[c.id] && <span style={{ color: C.textDim, overflow: "hidden", textOverflow: "ellipsis" }}>· Connecté {formatDerniereConnexion(derniereConnexionParClient[c.id])}</span>}
          </div>
        </div>
        <ChevronRight size={16} color={C.textDim} />
      </div>
    );
  };

  // Carte d'un client (liste Clients + tableau de bord)
  const carteClient = (c) => (
                  <Card key={c.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div onClick={() => setSelectedClient(c)} style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                        <div style={{ position: "relative", flexShrink: 0 }}>
                          <AvatarInitiales prenom={c.prenom} nom={c.nom} photo={c.photo_url} size={52} ring={nouveautesParClient[c.id]?.n ? "#F5B833" : undefined} />
                          {nouveautesParClient[c.id]?.n > 0 && (
                            <span style={{ position: "absolute", top: -6, right: -8, minWidth: 26, height: 22, padding: "0 6px", borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center",
                              background: "linear-gradient(135deg,#FFD25A,#F59A20)", color: "#2A1600", fontSize: 12.5, fontWeight: 900, border: "2px solid #0B1029", boxShadow: "0 0 12px rgba(255,170,50,0.75)" }}>
                              +{nouveautesParClient[c.id].n}
                            </span>
                          )}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, color: C.text }}>{c.prenom} {c.nom}</div>
                            {premiereSeanceParClient[c.id] && (
                              <span style={{ fontSize: 10, color: C.blue, background: C.blueSoft, border: `1px solid ${C.blueBorder}`, borderRadius: 999, padding: "2px 7px", fontWeight: 700, whiteSpace: "nowrap" }}>
                                {formatDureeSuivi(premiereSeanceParClient[c.id])}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 13.5, color: C.textMuted, marginTop: 2, textAlign: "left" }}>{c.objectif_principal}</div>
                          {nouveautesParClient[c.id]?.n > 0 && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6 }}>
                              {Object.entries(nouveautesParClient[c.id].types).map(([t, n]) => {
                                const col = (NOUVEAUTE_STYLE[t] || NOUVEAUTE_STYLE.bilan).color;
                                return (
                                  <span key={t} style={{ fontSize: 11.5, fontWeight: 800, color: col, background: `${col}1A`, border: `1px solid ${col}66`, borderRadius: 999, padding: "2px 8px", whiteSpace: "nowrap" }}>
                                    +{n} {LIBELLES_NOUVEAUTE[t] || t}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 4, marginTop: 6 }}>
                            {(() => {
                              const derniereDate = dernierSeanceParClient[c.id];
                              const joursSince = derniereDate ? Math.floor((new Date(todayIso()) - new Date(derniereDate)) / 86400000) : null;
                              const actif = joursSince !== null && joursSince <= 2;
                              return (
                                <span style={{ display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", fontSize: 12.5, color: actif ? C.green : joursSince === null ? C.textDim : C.red, fontWeight: 600 }}>
                                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: actif ? C.green : joursSince === null ? C.textDim : C.red, display: "inline-block" }} />
                                  {joursSince === null ? "Jamais actif" : joursSince === 0 ? "Actif aujourd'hui" : `Actif il y a ${joursSince} j`}
                                </span>
                              );
                            })()}
                            {(() => {
                              const tendance = tendancePoidsParClient[c.id];
                              if (!tendance || tendance.delta === 0) return null;
                              const versObjectif = c.poids_objectif < tendance.actuel ? tendance.delta < 0 : tendance.delta > 0;
                              const Arrow = tendance.delta < 0 ? TrendingDown : TrendingUp;
                              return (
                                <span style={{ display: "flex", alignItems: "center", gap: 3, whiteSpace: "nowrap", fontSize: 12.5, color: versObjectif ? C.green : C.red, fontWeight: 600 }}>
                                  <Arrow size={11} /> {Math.abs(tendance.delta).toFixed(1)}kg
                                </span>
                              );
                            })()}
                            {derniereConnexionParClient[c.id] && (
                              <span style={{ fontSize: 12.5, color: C.textDim, fontWeight: 600, whiteSpace: "nowrap" }}>
                                Connecté {formatDerniereConnexion(derniereConnexionParClient[c.id])}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ChevronRight size={18} color="#9DB8FF" /></div>
                    </div>
                    {editingGroupeId === c.id ? (
                      <div style={{ display: "flex", gap: 6 }} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          autoFocus
                          value={groupeInput}
                          onChange={(e) => setGroupeInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") saveGroupe(c.id, groupeInput); }}
                          placeholder="Nom du dossier"
                          style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "6px 10px", color: C.text, fontSize: 12 }}
                        />
                        <button onClick={() => saveGroupe(c.id, groupeInput)} style={{ background: C.blue, border: "none", borderRadius: 8, padding: "0 10px", color: "#06171F", fontSize: 12, fontWeight: 700 }}>OK</button>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditingGroupeId(c.id); setGroupeInput(c.groupe || ""); }}
                        style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 5, background: "transparent", border: "none", color: c.groupe ? C.blue : C.textDim, fontSize: 11.5, padding: 0 }}
                      >
                        <Folder size={12} /> {c.groupe || "Ajouter à un dossier"}
                      </button>
                    )}
                  </Card>
  );

  if (selectedClient) {
    return (
      <ClientDetailView
        client={selectedClient}
        onBack={() => setSelectedClient(null)}
        onLogout={onLogout}
        fireToast={fireToast}
        onDeleted={() => { setSelectedClient(null); loadClients(); }}
      />
    );
  }

  return (
    <div style={appShellStyle}>
      <FontImports />
      <div style={{ width: "100%", maxWidth: 440, padding: "24px 16px 40px", textAlign: "left" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 20 }}>
          <SideMenu viewMode={viewMode} setViewMode={setViewMode} onLogout={onLogout} showViewToggle={true} coachTab={coachTab} setCoachTab={setCoachTab} tachesEnAttenteCount={tachesEnAttenteCount} />
          <div>
            <div style={{ fontFamily: FONT_BODY, fontSize: 13.5, color: C.textOnBgMuted, fontWeight: 600 }}>Espace coach</div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 28, lineHeight: 1.15, color: C.textOnBg }}>
              {coachTab === "dashboard" ? "Tableau de bord" : coachTab === "clients" ? "Mes clients" : coachTab === "taches" ? "Mes tâches" : coachTab === "programmes" ? "Programmes muscu" : coachTab === "programmes-course" ? "Programmes course" : coachTab === "alimentation-aliments" ? "Mes aliments" : coachTab === "alimentation-recettes" ? "Recettes" : coachTab === "alimentation-courses" ? "Liste de courses" : coachTab === "alimentation-supplements" ? "Suppléments" : coachTab === "outils-drive" ? "Drive" : coachTab === "outils-automatisation" ? "Automatisation" : coachTab === "vod" ? "VOD" : "Notifications"}
            </div>
          </div>
        </div>

        {loading ? (
          <div style={{ color: C.textOnBgMuted, textAlign: "center", padding: 40 }}>Chargement...</div>
        ) : coachTab === "taches" ? (
          <TachesView coachId={coachProfil.id} fireToast={fireToast} />
        ) : coachTab === "programmes" ? (
          <ProgrammesModelesView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "programmes-course" ? (
          <ProgrammesCourseView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "alimentation-aliments" ? (
          <MesAlimentsView coachId={coachProfil.id} fireToast={fireToast} />        ) : coachTab === "alimentation-recettes" ? (
          <RecettesCoachView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "alimentation-courses" ? (
          <CoursesCoachView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "alimentation-supplements" ? (
          <AlimentationView coachId={coachProfil.id} clients={clients} fireToast={fireToast} section="supplements" />
        ) : coachTab === "outils-drive" ? (
          <OutilsView coachId={coachProfil.id} clients={clients} fireToast={fireToast} section="drive" />
        ) : coachTab === "outils-automatisation" ? (
          <OutilsView coachId={coachProfil.id} clients={clients} fireToast={fireToast} section="automatisation" />
        ) : coachTab === "vod" ? (
          <VODView coachId={coachProfil.id} fireToast={fireToast} />
        ) : coachTab === "notifications" ? (
          <NotificationsView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "dashboard" ? (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 10, marginBottom: 14, alignItems: "stretch" }}>
              <Card style={{ padding: 12, cursor: "pointer" }} onClick={() => setGestionSuivi(true)}>
                <IconBadge icon={User} color="#7FA0FF" size={30} iconSize={15} />
                <div style={{ fontSize: 28, color: C.text, fontWeight: 800, lineHeight: 1, marginTop: 10 }}>{clientsActifs.length}</div>
                <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700, marginTop: 4 }}>Clients <span style={{ color: "#7FA0FF" }}>· Gérer</span></div>
              </Card>
              <Card style={{ padding: 12, border: bilansEnAttente.length > 0 ? "1.5px solid rgba(240,84,110,0.75)" : "1.5px solid rgba(58,214,160,0.6)" }}>
                <IconBadge icon={bilansEnAttente.length > 0 ? AlertCircle : CheckCircle2} color={bilansEnAttente.length > 0 ? "#FF6B84" : "#3AD6A0"} size={30} iconSize={15} />
                <div style={{ fontSize: 28, color: bilansEnAttente.length > 0 ? "#FF6B84" : C.green, fontWeight: 800, lineHeight: 1, marginTop: 10 }}>{bilansEnAttente.length}</div>
                <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700, marginTop: 4 }}>Bilans en attente</div>
              </Card>
              <TaSemaineCoach clients={clientsSuivis} onOuvrirClient={setSelectedClient} />
            </div>

            <ATraiterCoach clients={clientsSuivis} onOuvrir={setSelectedClient} nbAutonomes={clientsAutonomes.length} />
            {gestionSuivi && (
              <GestionSuiviClients clients={clientsActifs} fireToast={fireToast} onClose={() => setGestionSuivi(false)}
                onChange={(id, v) => setClients((prev) => prev.map((c) => (c.id === id ? { ...c, suivi: v } : c)))} />
            )}

            {tachesApercu.length > 0 && (
              <Card style={{ marginBottom: 16 }}>
                <SectionHead icon={ClipboardList} title="Tes prochaines tâches" count={tachesTotal} action={
                  <button onClick={() => setCoachTab("taches")} style={{ background: "transparent", border: "none", color: "#7FA0FF", fontSize: 13.5, fontWeight: 700, padding: 0 }}>Voir tout</button>
                } />
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {tachesApercu.map((t) => (
                    <div key={t.id} style={ROW_STYLE}>
                      <span style={{ fontSize: 14.5, color: C.text, fontWeight: 600, textAlign: "left" }}>{t.titre}</span>
                      {t.date_echeance && <span style={{ fontSize: 12.5, color: "#F5C542", fontWeight: 700, background: "rgba(245,197,66,0.14)", borderRadius: 999, padding: "3px 10px", flexShrink: 0 }}>{formatDateDisplay(t.date_echeance)}</span>}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <Card style={{ marginBottom: 16, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Clients en suivi <span style={{ color: C.textMuted, fontWeight: 700 }}>· {clientsSuivis.length}</span></div>
                <button onClick={() => setGestionSuivi(true)} style={{ background: "transparent", border: "none", color: "#7FA0FF", fontSize: 13, fontWeight: 700, padding: 0 }}>Gérer</button>
              </div>
              {clientsSuivis.length === 0 ? (
                <div style={{ color: C.textMuted, fontSize: 13.5 }}>Aucun client en suivi</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {[...clientsSuivis].sort(parActiviteRecente).slice(0, 5).map((c) => ligneClient(c))}
                </div>
              )}
              <button onClick={() => setCoachTab("clients")} style={{ width: "100%", marginTop: 10, background: "rgba(127,160,255,0.08)", border: "1px solid rgba(127,160,255,0.3)", color: "#7FA0FF", borderRadius: 12, padding: "10px", fontSize: 13.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                <Search size={14} /> Voir et rechercher tous mes clients ({clientsActifs.length})
              </button>
            </Card>

            {clientsAutonomes.length > 0 && (
              <Card style={{ marginBottom: 16, padding: 14 }}>
                <div onClick={() => setVoirAutonomes(!voirAutonomes)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                  <div style={{ flex: 1, textAlign: "left" }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Clients en autonomie <span style={{ color: C.textMuted, fontWeight: 700 }}>· {clientsAutonomes.length}</span></div>
                    <div style={{ fontSize: 12, color: C.textDim, fontWeight: 600 }}>Pas d'alertes pour eux</div>
                  </div>
                  <ChevronDown size={18} color={C.textDim} style={{ transform: voirAutonomes ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                </div>
                {voirAutonomes && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10, animation: "carteIn .2s ease" }}>
                    {[...clientsAutonomes].sort(parActiviteRecente).map((c) => ligneClient(c))}
                  </div>
                )}
              </Card>
            )}

            {(recentSeances.length > 0 || recentBilans.length > 0) && (
              <Card>
                <SectionHead icon={Flame} title="Activité récente" color="#F5C542" />
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {[
                    ...recentSeances.map((s) => ({ type: "seance", date: s.date, data: s })),
                    ...recentBilans.map((b) => ({ type: "bilan", date: b.date, data: b })),
                  ]
                    // parseDateFlexible gère aussi l'ancien format "JJ/MM/AAAA" des bilans —
                    // une simple comparaison de chaînes triait mal ce format face aux dates ISO.
                    .sort((a, b) => (parseDateFlexible(b.date) || 0) - (parseDateFlexible(a.date) || 0))
                    .slice(0, 6)
                    .map((item) => {
                      const c = clients.find((cl) => cl.id === item.data.profil_id);
                      const estSeance = item.type === "seance";
                      return (
                        <div key={`${item.type}-${item.data.id}`} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <IconBadge icon={estSeance ? Dumbbell : ClipboardList} color={estSeance ? "#7FA0FF" : "#3AD6A0"} size={36} iconSize={17} />
                          <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                            <div style={{ fontSize: 14, color: C.textMuted, lineHeight: 1.35 }}>
                              <span style={{ color: C.text, fontWeight: 800 }}>{c ? c.prenom : "Un client"}</span>{estSeance ? (item.data.enregistree_auto ? ` n'a pas validé « ${item.data.nom_programme} » (enregistrée auto)` : ` a terminé « ${item.data.nom_programme} »`) : " a rempli son bilan de semaine"}
                            </div>
                            <div style={{ fontSize: 12, color: C.textDim, marginTop: 1 }}>{formatDateDisplay(item.data.date)}</div>
                          </div>
                        </div>
                      );
                    })}
                  {recentSeances.length === 0 && recentBilans.length === 0 && (
                    <div style={{ fontSize: 13, color: C.textDim }}>Aucune activité récente</div>
                  )}
                </div>
              </Card>
            )}
          </>
        ) : (
          <>
            <button
              onClick={() => setShowAddForm(true)}
              style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 14, boxShadow: "0 6px 20px rgba(76,125,240,0.5)" }}
            >
              <Plus size={20} strokeWidth={3} /> Ajouter un client
            </button>

            {showAddForm && (
              <AddClientForm
                coachProfilId={coachProfil.id}
                onClose={() => setShowAddForm(false)}
                onCreated={loadClients}
                fireToast={fireToast}
                groupesDisponibles={groupesDisponibles}
              />
            )}

            <div style={{ position: "relative", marginBottom: 10 }}>
              <Search size={18} color="#9DB8FF" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un client..."
                style={{ width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(110,150,255,0.4)", borderRadius: 18, padding: "14px 14px 14px 42px", color: C.text, fontSize: 15 }}
              />
            </div>

            <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 14, paddingBottom: 2 }}>
              {["Tous", ...groupesDisponibles, "Sans dossier", "Archivés"].map((g) => (
                <PillButton key={g} active={selectedGroupe === g} onClick={() => setSelectedGroupe(g)} onBg style={{ whiteSpace: "nowrap" }}>
                  {g}
                </PillButton>
              ))}
            </div>

            {clientsFiltres.length === 0 ? (
              <Card><div style={{ color: C.textMuted, fontSize: 13, textAlign: "center" }}>Aucun client trouvé</div></Card>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {clientsFiltres.map((c) => carteClient(c))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  CLIENT APP                                                         */
/* ------------------------------------------------------------------ */
function ClientApp({ profilRow, onLogout, fireToast, viewMode, setViewMode }) {
  const [tab, setTab] = useState("accueil");
  const [profilId, setProfilId] = useState(profilRow.id);
  const [loading, setLoading] = useState(true);

  const [user, setUser] = useState(() => profilToUser(profilRow));
  const [stats, setStats] = useState({ seancesRealisees: 0, pasJour: 6420, pasMoyenneSemaine: 8150 });
  const [customProgrammes, setCustomProgrammes] = useState([]);

  // Enregistre une connexion (pour que le coach voie la dernière activité de ses clients)
  useEffect(() => {
    if (!profilId) return;
    supabase.from("connexions_log").insert({ profil_id: profilId }).then(({ error }) => {
      if (error) console.error("Erreur log connexion:", error);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profilId]);

  useEffect(() => {
    if (!profilId) return;
    supabase
      .from("programmes")
      .select("*, programme_exercices(*)")
      .eq("profil_id", profilId)
      .order("ordre", { ascending: true })
      .then(({ data }) => {
        const formatted = (data || []).map((p) => ({
          id: p.id,
          nom: p.nom,
          muscle: p.muscle,
          duree: "",
          ordre: p.ordre || 0,
          jourFixe: p.jour_fixe || null, echauffementGeneral: p.echauffement_general || "",
          typeSeance: p.type_seance || "muscu", courseBlocs: Array.isArray(p.course_blocs) ? p.course_blocs : [], courseConsigne: p.course_consigne || "",
          planSemaine: p.plan_semaine || null, planDebut: p.plan_debut || null,
          exercices: (p.programme_exercices || [])
            .sort((a, b) => a.ordre - b.ordre)
            .map((ex) => ({
              id: ex.id,
              nom: ex.nom,
              sets: ex.sets,
              rest: ex.rest,
              repsParSerie: ex.reps_par_serie ? JSON.parse(ex.reps_par_serie) : [],
              tempo: ex.tempo,
              rpe: ex.rpe,
              note: ex.note,
              notePerso: ex.note_perso || "",
              videoDemoUrl: ex.video_demo_url,
              type: ex.type_exercice || "muscu",
              dureeMinutes: ex.duree_minutes,
              groupeSuperset: ex.groupe_superset,
              echauffement: ex.series_echauffement || 0,
              objectifRepsMax: ex.objectif_reps_max || null,
              objectifRepsRangeParSerie: ex.objectif_reps_range_par_serie ? JSON.parse(ex.objectif_reps_range_par_serie) : [],
            })),
        })).filter((p) => programmeVisibleCetteSemaine(p.planSemaine, p.planDebut));
        setCustomProgrammes(formatted);
      });
  }, [profilId]);
  const recuperationFaiteRef = useRef(false);
  // Récupération des séances restées uniquement sur le téléphone (versions précédentes de
  // l'app, ou réseau coupé pendant la séance) : dès que les programmes sont chargés, toute
  // séance avec des séries remplies mais jamais envoyée au coach lui est envoyée.
  useEffect(() => {
    if (!profilId || profilRow?.role === "coach" || !customProgrammes.length) return;
    if (recuperationFaiteRef.current) return; // une seule fois par ouverture de l'app
    recuperationFaiteRef.current = true;
    (async () => {
      for (const p of customProgrammes) {
        const key = p.id || p.nom;
        try {
          // Séance en cours sur cet écran : c'est elle qui s'envoie toute seule, ne pas la doubler
          const enCours = localStorage.getItem(`active_programme_${profilId}`);
          if (enCours && enCours === String(key)) continue;
          if (localStorage.getItem(`session_live_${key}`)) continue; // déjà chez le coach
          const logs = JSON.parse(localStorage.getItem(`session_logs_${key}`) || "null");
          if (!logs || seriesDepuisLogs(p, logs).length === 0) continue;
          const start = parseInt(localStorage.getItem(`session_start_${key}`) || "", 10);
          const debut = Number.isFinite(start) ? start : Date.now();
          const dateIso = isoLocal(debut);
          const maj = await synchroniserBrouillonSeance({ profilId, programme: p, logs, seconds: Math.min(3 * 3600, (Date.now() - debut) / 1000), dateIso, live: null });
          if (maj?.id) localStorage.setItem(`session_live_${key}`, JSON.stringify(maj));
        } catch (err) {
          console.error("Récupération séance non envoyée :", err?.message || err);
        }
      }
    })();
  }, [profilId, customProgrammes]);

  // Reprise automatique de la séance en cours : si l'app se ferme (changement d'appli,
  // mise en arrière-plan trop longue...) puis se rouvre, on ne doit pas retomber sur
  // l'accueil en ayant perdu la séance — le chrono et les séries sont déjà sauvegardés
  // dans le localStorage par SessionView, il ne restait qu'à retrouver quel programme
  // était en cours pour rouvrir directement dessus.
  const ACTIVE_PROGRAMME_KEY = `active_programme_${profilId}`;
  const [activeProgramme, setActiveProgrammeState] = useState(null);
  const setActiveProgramme = (p) => {
    setActiveProgrammeState(p);
    if (p) localStorage.setItem(ACTIVE_PROGRAMME_KEY, String(p.id || p.nom));
    else localStorage.removeItem(ACTIVE_PROGRAMME_KEY);
  };
  useEffect(() => {
    if (activeProgramme || customProgrammes.length === 0) return;
    const savedKey = localStorage.getItem(ACTIVE_PROGRAMME_KEY);
    if (!savedKey) return;
    const match = customProgrammes.find((p) => String(p.id) === savedKey || p.nom === savedKey);
    if (!match) { localStorage.removeItem(ACTIVE_PROGRAMME_KEY); return; }
    // Ne reprend que s'il reste vraiment une séance en cours (chrono démarré) — sinon
    // rien à reprendre, et mieux vaut nettoyer la référence.
    if (localStorage.getItem(`session_start_${match.id || match.nom}`)) {
      setActiveProgrammeState(match);
    } else {
      localStorage.removeItem(ACTIVE_PROGRAMME_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customProgrammes]);
  const [exerciseHistory, setExerciseHistory] = useState({});
  // Vue affichable de exerciseHistory : retire les séries d'échauffement (toujours
  // enregistrées en premier) avant que le rappel "la dernière fois" ne soit montré pendant
  // la séance en cours. Recalculé à chaque changement de customProgrammes, donc toujours
  // correct même si le chargement des programmes et celui des séries se terminent dans un
  // ordre imprévisible au démarrage de l'app.
  const exerciseHistoryFiltered = useMemo(() => {
    const echauffementParCle = {};
    for (const p of customProgrammes) {
      for (const ex of p.exercices || []) {
        echauffementParCle[`${p.nom}::${ex.nom}`] = ex.echauffement || 0;
      }
    }
    const out = {};
    for (const k of Object.keys(exerciseHistory)) {
      const nb = echauffementParCle[k] || 0;
      const sets = nb > 0 ? exerciseHistory[k].sets.slice(nb) : exerciseHistory[k].sets;
      if (sets.length > 0) out[k] = { ...exerciseHistory[k], sets };
    }
    return out;
  }, [exerciseHistory, customProgrammes]);

  // Note personnelle par exercice : un mémo privé du client (réglage de machine, hauteur
  // de siège...) qui n'a rien à voir avec la note technique du coach — stocké directement
  // sur sa propre ligne programme_exercices (chaque client a ses propres lignes), donc rien
  // à créer côté coach ni aucun risque de le mélanger avec un autre client.
  const saveExerciceNotePerso = async (exId, notePerso) => {
    try {
      const { error } = await supabase.from("programme_exercices").update({ note_perso: notePerso }).eq("id", exId);
      if (error) throw error;
      const appliquer = (p) => ({ ...p, exercices: p.exercices.map((e) => (e.id === exId ? { ...e, notePerso } : e)) });
      setCustomProgrammes((prev) => prev.map(appliquer));
      setActiveProgrammeState((prev) => (prev ? appliquer(prev) : prev));
      return true;
    } catch (err) {
      console.error("Erreur enregistrement note personnelle:", err);
      fireToast("Erreur enregistrement de la note");
      return false;
    }
  };

  const [meals, setMeals] = useState(EMPTY_MEALS);
  // Réglages nutrition bruts (tels que stockés en base). On dérive kcal du jour / prot / gluc /
  // lip via un useMemo plutôt que des getters sur un objet d'état : un getter capturé dans un
  // spread ({...prev, x}) se fige à sa valeur du moment et ne se recalcule plus ensuite, ce qui
  // cassait le recalcul après une sauvegarde partielle (ex: changer juste le poids/kg sans
  // retoucher le %). Le useMemo ci-dessous est toujours correct, quel que soit le champ modifié.
  const [nutriParams, setNutriParams] = useState(() => {
    let kcalParJour = {};
    try { kcalParJour = profilRow.objectifs_kcal_par_jour ? JSON.parse(profilRow.objectifs_kcal_par_jour) : {}; } catch { /* ignore */ }
    let nutritionParJour = {};
    try { nutritionParJour = profilRow.nutrition_par_jour ? JSON.parse(profilRow.nutrition_par_jour) : {}; } catch { /* ignore */ }
    return {
      kcalParJour,
      nutritionParJour,
      objectifCaloriesDefaut: profilRow.objectif_calories ?? 2400,
      pctProt: profilRow.pct_prot || 30,
      pctGluc: profilRow.pct_gluc || 45,
      pctLip: profilRow.pct_lip || 25,
      protParKg: profilRow.prot_par_kg ?? null,
      lipParKg: profilRow.lip_par_kg ?? null,
      poidsActuel: profilRow.poids_actuel || 0,
    };
  });
  const objectifsNutrition = useMemo(() => {
    const { kcalParJour, nutritionParJour, objectifCaloriesDefaut, pctProt, pctGluc, pctLip, protParKg, lipParKg, poidsActuel } = nutriParams;
    const cfgAujourdhui = nutritionParJour?.[jourDuJourFr()];
    if (cfgAujourdhui) {
      // Réglage propre à aujourd'hui (per-day macros) — prioritaire sur tout le reste.
      const m = calculerMacros(cfgAujourdhui.kcal, cfgAujourdhui, poidsActuel);
      return {
        kcal: parseInt(cfgAujourdhui.kcal) || 0,
        pctProt: cfgAujourdhui.pctProt, pctGluc: cfgAujourdhui.pctGluc, pctLip: cfgAujourdhui.pctLip,
        protParKg: cfgAujourdhui.macroMode === "poids" ? cfgAujourdhui.protParKg : null,
        lipParKg: cfgAujourdhui.macroMode === "poids" ? cfgAujourdhui.lipParKg : null,
        poidsActuel, prot: m.prot, gluc: m.gluc, lip: m.lip,
        kcalParJourRaw: JSON.stringify(kcalParJour),
        nutritionParJourRaw: JSON.stringify(nutritionParJour),
      };
    }
    // Repli sur l'ancien système (kcal par jour + % ou poids global) pour les profils pas
    // encore migrés vers "nutrition_par_jour".
    const kcal = kcalParJour[jourDuJourFr()] ?? objectifCaloriesDefaut;
    const parPoids = protParKg != null || lipParKg != null;
    const prot = parPoids ? Math.round((protParKg || 0) * poidsActuel) : Math.round((kcal * pctProt / 100) / 4);
    const lip = parPoids ? Math.round((lipParKg || 0) * poidsActuel) : Math.round((kcal * pctLip / 100) / 9);
    const gluc = parPoids ? Math.max(0, Math.round((kcal - prot * 4 - lip * 4) / 4)) : Math.round((kcal * pctGluc / 100) / 4);
    return {
      kcal, pctProt, pctGluc, pctLip, protParKg, lipParKg, poidsActuel, prot, gluc, lip,
      kcalParJourRaw: JSON.stringify(kcalParJour),
      nutritionParJourRaw: JSON.stringify(nutritionParJour),
    };
  }, [nutriParams]);

  // Routines de mobilité assignées par le coach, filtrées sur celles du jour — affichées en
  // bannière pleine largeur tout en haut de l'accueil. Pur outil live (minuteur), rien n'est
  // enregistré en base à la fin d'une routine.
  const [routinesMobilite, setRoutinesMobilite] = useState([]);
  const [activeRoutine, setActiveRoutine] = useState(null);
  useEffect(() => {
    if (!profilId) return;
    supabase.from("routines_mobilite").select("*").eq("profil_id", profilId).then(({ data, error }) => {
      if (error) { console.error("Erreur chargement routines mobilité:", error); return; }
      setRoutinesMobilite((data || []).map((r) => ({
        ...r,
        jours: typeof r.jours === "string" ? JSON.parse(r.jours) : (r.jours || []),
        exercices: typeof r.exercices === "string" ? JSON.parse(r.exercices) : (r.exercices || []),
      })));
    });
  }, [profilId]);
  const routinesDuJour = useMemo(() => routinesMobilite.filter((r) => r.jours.includes(jourDuJourFr())), [routinesMobilite]);
  // Quand rien n'est prévu aujourd'hui : la prochaine routine à venir (jour le plus proche,
  // strictement dans le futur), tous jours confondus, pour l'afficher sur l'accueil.
  const prochaineRoutine = useMemo(() => {
    if (routinesMobilite.length === 0) return null;
    const todayIdx = JOURS_SEMAINE.indexOf(jourDuJourFr());
    let meilleure = null;
    routinesMobilite.forEach((r) => {
      (r.jours || []).forEach((j) => {
        const idx = JOURS_SEMAINE.indexOf(j);
        if (idx < 0) return;
        let delta = idx - todayIdx;
        if (delta <= 0) delta += 7;
        if (!meilleure || delta < meilleure.delta) meilleure = { routine: r, jour: j, delta };
      });
    });
    return meilleure;
  }, [routinesMobilite]);
  const [showRoutinesListeClient, setShowRoutinesListeClient] = useState(false);
  const [previewRoutine, setPreviewRoutine] = useState(null);

  // Gestion des routines par le coach sur SON PROPRE profil (viewMode "client" sur lui-même) —
  // même CRUD que celui utilisé côté fiche client, mais ciblant profilId (son propre id).
  const [showRoutineManager, setShowRoutineManager] = useState(false);
  const [showRoutineFormSelf, setShowRoutineFormSelf] = useState(false);
  const [editingRoutineSelf, setEditingRoutineSelf] = useState(null);

  const saveRoutineMobiliteSelf = async (routine) => {
    try {
      if (editingRoutineSelf?.id) {
        const { error } = await supabase.from("routines_mobilite").update({
          nom: routine.nom, jours: JSON.stringify(routine.jours), duree_travail: routine.duree_travail,
          duree_repos: routine.duree_repos, exercices: JSON.stringify(routine.exercices),
        }).eq("id", editingRoutineSelf.id);
        if (error) throw error;
        setRoutinesMobilite((prev) => prev.map((r) => (r.id === editingRoutineSelf.id ? { ...r, ...routine } : r)));
      } else {
        const { data, error } = await supabase.from("routines_mobilite").insert({
          profil_id: profilId, coach_id: profilRow.coach_id || null, nom: routine.nom, jours: JSON.stringify(routine.jours),
          duree_travail: routine.duree_travail, duree_repos: routine.duree_repos, exercices: JSON.stringify(routine.exercices),
        }).select("*").single();
        if (error) throw error;
        setRoutinesMobilite((prev) => [...prev, { ...data, jours: routine.jours, exercices: routine.exercices }]);
      }
      fireToast("Routine enregistrée", "green");
      setShowRoutineFormSelf(false);
      setEditingRoutineSelf(null);
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement de la routine");
      throw err;
    }
  };
  const supprimerRoutineMobiliteSelf = async (id) => {
    if (!confirm("Supprimer cette routine ?")) return;
    try {
      const { error } = await supabase.from("routines_mobilite").delete().eq("id", id);
      if (error) throw error;
      setRoutinesMobilite((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression de la routine");
    }
  };

  const saveObjectifsNutrition = async (updates) => {
    if (!profilId) return;
    // Repasser en mode %/kcal unique désactive le mode "par poids de corps" s'il était actif.
    setNutriParams((prev) => ({
      ...prev,
      objectifCaloriesDefaut: updates.kcal ?? prev.objectifCaloriesDefaut,
      pctProt: updates.pctProt ?? prev.pctProt,
      pctGluc: updates.pctGluc ?? prev.pctGluc,
      pctLip: updates.pctLip ?? prev.pctLip,
      protParKg: null,
      lipParKg: null,
    }));
    try {
      const { error } = await supabase
        .from("profils")
        .update({
          objectif_calories: updates.kcal,
          pct_prot: updates.pctProt,
          pct_gluc: updates.pctGluc,
          pct_lip: updates.pctLip,
          prot_par_kg: null,
          lip_par_kg: null,
        })
        .eq("id", profilId);
      if (error) throw error;
      fireToast("Objectifs nutritionnels mis à jour", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur mise à jour objectifs");
    }
  };

  // Les deux fonctions suivantes ne sont utilisées que par le coach quand il visualise/édite
  // sa PROPRE nutrition (viewMode "client" sur son propre profil) : même éditeur complet
  // (par jour / par poids de corps) que celui qu'il utilise pour ses clients.
  const saveObjectifsKcalParJourSelf = async (kcalParJour) => {
    if (!profilId) return;
    setNutriParams((prev) => ({ ...prev, kcalParJour }));
    try {
      const { error } = await supabase.from("profils").update({
        objectifs_kcal_par_jour: JSON.stringify(kcalParJour),
      }).eq("id", profilId);
      if (error) throw error;
      fireToast("Calories par jour mises à jour", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur mise à jour du plan par jour");
    }
  };
  const saveObjectifsParKgSelf = async ({ protParKg, lipParKg }) => {
    if (!profilId) return;
    setNutriParams((prev) => ({ ...prev, protParKg, lipParKg }));
    try {
      const { error } = await supabase.from("profils").update({
        prot_par_kg: protParKg,
        lip_par_kg: lipParKg,
      }).eq("id", profilId);
      if (error) throw error;
      fireToast("Objectifs par poids de corps mis à jour", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur mise à jour des objectifs par poids");
    }
  };
  const saveNutritionParJourSelf = async (joursConfig) => {
    if (!profilId) return;
    setNutriParams((prev) => ({ ...prev, nutritionParJour: joursConfig }));
    try {
      const { error } = await supabase.from("profils").update({
        nutrition_par_jour: JSON.stringify(joursConfig),
      }).eq("id", profilId);
      if (error) throw error;
      fireToast("Répartition des macros mise à jour", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur mise à jour de la répartition des macros");
    }
  };
  const [weightHistory, setWeightHistory] = useState([]);
  const [recentSeances, setRecentSeances] = useState([]);
  const [rafraichirSeances, setRafraichirSeances] = useState(0);

  useEffect(() => {
    if (!profilId) return;
    supabase
      .from("seances")
      .select("*, series(*)")
      .eq("profil_id", profilId)
      .order("date", { ascending: false })
      .limit(90)
      .then(({ data }) => setRecentSeances(dedoublonnerSeances(data || [])));
  }, [profilId, rafraichirSeances]);
  const [photosHistory, setPhotosHistory] = useState([]);
  const [uploadingPhotoKey, setUploadingPhotoKey] = useState(null);
  const [checkins, setCheckins] = useState([]);
  const [eauVerres, setEauVerres] = useState(0);
  const [mensurationsHistory, setMensurationsHistory] = useState([]);
  const [documentsRecus, setDocumentsRecus] = useState([]);
  const [notificationsRecues, setNotificationsRecues] = useState([]);
  const [datesAvecRepasAnterieures, setDatesAvecRepasAnterieures] = useState(new Set());
  const [dailyCheckinDone, setDailyCheckinDone] = useState(null); // null = en cours de vérification
  const profilIdRef = useRef(profilRow.id);

  // La flamme ne s'éteint pas immédiatement à minuit si rien n'est encore renseigné
  // aujourd'hui : elle reste affichée (en gris, "en attente") tant que la journée n'est
  // pas terminée. Elle ne s'éteint vraiment que le lendemain si la journée s'est
  // écoulée sans repas renseigné.
  const { streakNutrition, streakNutritionEnAttente } = useMemo(() => {
    const hasFoodToday = Object.values(meals).some((arr) => arr.length > 0);
    let streakJusquHier = 0;
    let cursor = new Date();
    cursor.setDate(cursor.getDate() - 1);
    while (datesAvecRepasAnterieures.has(cursor.toISOString().slice(0, 10))) {
      streakJusquHier++;
      cursor.setDate(cursor.getDate() - 1);
    }
    if (hasFoodToday) return { streakNutrition: streakJusquHier + 1, streakNutritionEnAttente: false };
    return { streakNutrition: streakJusquHier, streakNutritionEnAttente: streakJusquHier > 0 };
  }, [meals, datesAvecRepasAnterieures]);

  useEffect(() => {
    if (!profilId) return;
    let active = true;
    (async () => {
      try {
        const today = todayIso();
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const thirtyDaysAgoIso = thirtyDaysAgo.toISOString().slice(0, 10);

        const [eauRes, repasDatesRes, photosRes, mensurationsRes, documentsRes, notificationsRes] = await Promise.all([
          supabase.from("eau_quotidien").select("verres").eq("profil_id", profilId).eq("date", today).maybeSingle(),
          supabase.from("repas").select("date").eq("profil_id", profilId).gte("date", thirtyDaysAgoIso).lt("date", today),
          supabase.from("photos_bilan").select("*").eq("profil_id", profilId).order("date", { ascending: false }),
          supabase.from("mensurations").select("*").eq("profil_id", profilId).order("date", { ascending: true }),
          profilRow.coach_id
            ? supabase.from("documents_coach").select("*").eq("coach_id", profilRow.coach_id).or(`client_id.eq.${profilId},client_id.is.null`).order("created_at", { ascending: false })
            : Promise.resolve({ data: [] }),
          supabase.from("notifications").select("*").eq("client_id", profilId).order("created_at", { ascending: false }).limit(20),
        ]);
        if (!active) return;

        if (eauRes.data) setEauVerres(eauRes.data.verres);

        setDatesAvecRepasAnterieures(new Set((repasDatesRes.data || []).map((r) => r.date)));

        setPhotosHistory(photosRes.data || []);
        setDocumentsRecus(documentsRes.data || []);
        setNotificationsRecues(notificationsRes.data || []);
        setMensurationsHistory(
          (mensurationsRes.data || []).map((m) => ({
            date: formatDateDisplay(m.date),
            dateRaw: m.date,
            tourTaille: m.tour_taille,
            tourPoitrine: m.tour_poitrine,
            tourEpaule: m.tour_epaule,
            tourBrasDroit: m.tour_bras_droit,
            tourBrasGauche: m.tour_bras_gauche,
            tourAvantBrasDroit: m.tour_avant_bras_droit,
            tourAvantBrasGauche: m.tour_avant_bras_gauche,
            tourCuisseDroite: m.tour_cuisse_droite,
            tourCuisseGauche: m.tour_cuisse_gauche,
            tourMolletDroit: m.tour_mollet_droit,
            tourMolletGauche: m.tour_mollet_gauche,
          }))
        );
      } catch (err) {
        console.error("Erreur chargement eau/streak/photos:", err);
      }
    })();
    return () => { active = false; };
  }, [profilId]);

  const onMarquerNotifLue = async (notifId) => {
    try {
      const { error } = await supabase.from("notifications").update({ lu: true }).eq("id", notifId);
      if (error) throw error;
      setNotificationsRecues((prev) => prev.map((n) => (n.id === notifId ? { ...n, lu: true } : n)));
    } catch (err) {
      console.error(err);
    }
  };

  const addMensuration = async (form) => {
    if (!profilId) return;
    try {
      const { error } = await supabase.from("mensurations").insert({
        profil_id: profilId,
        date: todayIso(),
        tour_taille: form.tourTaille || null,
        tour_poitrine: form.tourPoitrine || null,
        tour_epaule: form.tourEpaule || null,
        tour_bras_droit: form.tourBrasDroit || null,
        tour_bras_gauche: form.tourBrasGauche || null,
        tour_avant_bras_droit: form.tourAvantBrasDroit || null,
        tour_avant_bras_gauche: form.tourAvantBrasGauche || null,
        tour_cuisse_droite: form.tourCuisseDroite || null,
        tour_cuisse_gauche: form.tourCuisseGauche || null,
        tour_mollet_droit: form.tourMolletDroit || null,
        tour_mollet_gauche: form.tourMolletGauche || null,
      });
      if (error) throw error;
      setMensurationsHistory((prev) => [...prev, { date: formatDateDisplay(todayIso()), dateRaw: todayIso(), ...form }]);
      fireToast("Mensurations enregistrées", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement mensurations");
    }
  };

  const onChangeWater = async (delta) => {
    if (!profilId) return;
    const newValue = Math.max(0, eauVerres + delta);
    setEauVerres(newValue);
    try {
      const { error } = await supabase
        .from("eau_quotidien")
        .upsert({ profil_id: profilId, date: todayIso(), verres: newValue }, { onConflict: "profil_id,date" });
      if (error) throw error;
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement eau");
    }
  };

  const uploadPhotoProfil = async (file) => {
    if (!profilId || !file) return;
    try {
      const fileName = `profil/${profilId}_${Date.now()}_${file.name}`;
      const { error: uploadErr } = await supabase.storage.from("photos-bilan").upload(fileName, file);
      if (uploadErr) throw uploadErr;
      const { data: urlData, error: signErr } = await supabase.storage.from("photos-bilan").createSignedUrl(fileName, SIGNED_URL_EXPIRY);
      if (signErr) throw signErr;
      const { error } = await supabase.from("profils").update({ photo_url: urlData.signedUrl }).eq("id", profilId);
      if (error) throw error;
      setUser((u) => ({ ...u, photoUrl: urlData.signedUrl }));
      fireToast("Photo de profil enregistrée", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur envoi photo de profil");
    }
  };

  const uploadPhotoBilan = async (categorie, file) => {
    if (!profilId || !file) return;
    setUploadingPhotoKey(categorie);
    try {
      const today = todayIso();
      const mois = today.slice(0, 7);
      const fileName = `${profilId}/${categorie}_${Date.now()}_${file.name}`;
      const { error: uploadErr } = await supabase.storage.from("photos-bilan").upload(fileName, file);
      if (uploadErr) throw uploadErr;
      const { data: urlData, error: signErr } = await supabase.storage.from("photos-bilan").createSignedUrl(fileName, SIGNED_URL_EXPIRY);
      if (signErr) throw signErr;
      const { data, error } = await supabase
        .from("photos_bilan")
        .upsert(
          { profil_id: profilId, categorie, date: today, mois, url: urlData.signedUrl },
          { onConflict: "profil_id,categorie,mois" }
        )
        .select("*")
        .single();
      if (error) throw error;
      setPhotosHistory((prev) => {
        const sansAncienneDuMois = prev.filter((p) => !(p.categorie === categorie && p.mois === mois));
        return [data, ...sansAncienneDuMois];
      });
      fireToast("Photo enregistrée", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur envoi photo");
    } finally {
      setUploadingPhotoKey(null);
    }
  };

  useEffect(() => {
    if (!profilId) return;
    let active = true;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("checkins_quotidiens")
          .select("id")
          .eq("profil_id", profilId)
          .eq("date", todayIso())
          .maybeSingle();
        if (!active) return;
        if (error) throw error;
        setDailyCheckinDone(!!data);
      } catch (err) {
        console.error("Erreur vérification check-in quotidien:", err);
        if (active) setDailyCheckinDone(true); // en cas d'erreur, on ne bloque pas l'accès à l'app
      }
    })();
    return () => { active = false; };
  }, [profilId]);

  const submitDailyCheckin = async ({ fatigue, sommeil, energie }) => {
    if (!profilId) return;
    try {
      const { error } = await supabase.from("checkins_quotidiens").insert({
        profil_id: profilId,
        date: todayIso(),
        fatigue,
        sommeil,
        energie,
      });
      if (error) throw error;
      setDailyCheckinDone(true);
      fireToast("Merci, bonne séance 💪", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement du check-in");
    }
  };

  useEffect(() => {
    profilIdRef.current = profilId;
  }, [profilId]);

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const pid = profilRow.id;
        setProfilId(pid);
        setUser(profilToUser(profilRow));

        const { poidsRes, seancesRes, repasRes, checkinsRes, monthStartIso } = await loadProfilData(pid);
        if (!active) return;

        if (poidsRes.data) {
          setWeightHistory(
            poidsRes.data.filter((r) => Number(r.poids) >= 25 && Number(r.poids) <= 300).map((r) => ({ date: formatDateDisplay(r.date), poids: Number(r.poids) }))
          );
        }

        if (checkinsRes.data) {
          setCheckins(
            checkinsRes.data.map((r) => ({
              date: r.date,
              sensationForce: r.sensation_force,
              exerciceProbleme: r.douleurs || "",
              ecartsNutrition: r.ecarts_nutrition,
              descriptionEcarts: r.description_ecarts || "",
              heuresSommeil: r.heures_sommeil,
              satisfaction: r.satisfaction,
              satisfactionRaison: r.satisfaction_raison || "",
              centPourcent: r.cent_pourcent,
              pourquoiPasCent: r.pourquoi_pas_cent || "",
              estimationPourcentage: r.estimation_pourcentage,
              motivation: r.motivation,
              commentaire: r.commentaire || "",
            }))
          );
        }

        if (repasRes.data) {
          const grouped = { petitDej: [], dejeuner: [], collation: [], diner: [] };
          for (const r of repasRes.data) {
            if (grouped[r.type_repas]) {
              grouped[r.type_repas].push({
                id: r.id,
                nom: r.aliment,
                grams: Number(r.grammes),
                kcal: Number(r.kcal),
                prot: Number(r.prot),
                gluc: Number(r.gluc),
                lip: Number(r.lip),
                fibres: Number(r.fibres || 0),
                sucres: Number(r.sucres || 0),
                sodium: Number(r.sodium || 0),
                potassium: Number(r.potassium || 0),
                calcium: Number(r.calcium || 0),
                fer: Number(r.fer || 0),
                magnesium: Number(r.magnesium || 0),
                vitamineD: Number(r.vitamine_d || 0),
              });
            }
          }
          setMeals(grouped);
          completerMicrosRepas(repasRes.data, profilRow.role === "coach" ? profilRow.id : profilRow.coach_id || null, profilRow.id)
            .then((maj) => {
              if (!maj.length) return;
              const parId = new Map(maj.map((m) => [m.id, m.patch]));
              setMeals((prev) => {
                const suiv = {};
                for (const [k, liste] of Object.entries(prev)) {
                  suiv[k] = liste.map((it) => {
                    const pt = parId.get(it.id);
                    if (!pt) return it;
                    const n = { ...it };
                    for (const [cle, col] of MICROS_REPAS) if (pt[col] != null) n[cle] = pt[col];
                    return n;
                  });
                }
                return suiv;
              });
            })
            .catch(() => {});
        }

        const seances = seancesRes.data || [];
        setStats((s) => ({
          ...s,
          seancesRealisees: dedoublonnerSeances(seances.filter((sc) => sc.date >= monthStartIso), () => 0).length,
        }));

        if (seances.length > 0) {
          // 150 séances les plus récentes suffisent largement pour « la dernière fois » de
          // chaque exercice ; les séries sont chargées sans troncature, puis on ne garde
          // qu'une séance par jour et par programme (la plus complète).
          // Une séance en cours (app fermée puis rouverte) est déjà enregistrée en direct chez
          // le coach : elle ne doit jamais servir de « dernière fois », sinon les séries se
          // comparent à elles-mêmes (tout en orange). On l'exclut tant qu'elle n'est pas terminée.
          const brouillonsEnCours = new Set();
          try {
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (!k || !k.startsWith("session_live_")) continue;
              const cleSeance = k.slice("session_live_".length);
              if (!localStorage.getItem(`session_logs_${cleSeance}`)) continue; // séance terminée
              const debut = parseInt(localStorage.getItem(`session_start_${cleSeance}`) || "", 10);
              if (!Number.isFinite(debut) || Date.now() - debut > 6 * 3600 * 1000) continue; // séance abandonnée depuis longtemps
              const live = JSON.parse(localStorage.getItem(k) || "null");
              if (live?.id != null) brouillonsEnCours.add(String(live.id));
            }
          } catch { /* ignoré */ }
          const recentes = seances.filter((s) => !brouillonsEnCours.has(String(s.id))).slice(0, 150);
          const seriesBrutes = await chargerSeriesDeSeances(recentes.map((s) => s.id));
          if (!active) return;
          const nbParSeance = {};
          for (const r of seriesBrutes) nbParSeance[r.seance_id] = (nbParSeance[r.seance_id] || 0) + 1;
          const seancesGardees = dedoublonnerSeances(recentes.filter((s) => nbParSeance[s.id] > 0), (x) => nbParSeance[x.id] || 0);
          const idsGardes = new Set(seancesGardees.map((s) => s.id));
          const seriesData = seriesBrutes.filter((r) => idsGardes.has(r.seance_id));
          const dateBySeance = Object.fromEntries(seancesGardees.map((s) => [s.id, s.date]));

          if (seriesData) {
            const programmeBySeance = Object.fromEntries(seances.map((s) => [s.id, s.nom_programme || ""]));
            const cle = (row) => `${programmeBySeance[row.seance_id]}::${row.exercice_nom}`;
            const dernieresSeanceDateParEx = {};
            for (const row of seriesData) {
              const k = cle(row);
              const seanceDate = dateBySeance[row.seance_id];
              if (!dernieresSeanceDateParEx[k] || seanceDate > dernieresSeanceDateParEx[k]) {
                dernieresSeanceDateParEx[k] = seanceDate;
              }
            }
            const history = {};
            for (const row of seriesData) {
              const k = cle(row);
              const seanceDate = dateBySeance[row.seance_id];
              if (seanceDate !== dernieresSeanceDateParEx[k]) continue;
              if (!history[k]) history[k] = { date: formatDateDisplay(seanceDate), sets: [] };
              history[k].sets.push({
                poids: Number(row.poids),
                reps: Number(row.reps),
                numeroSerie: row.numero_serie || (history[k].sets.length + 1),
              });
            }
            // Stocké BRUT (échauffement compris) : les séries d'échauffement sont retirées
            // au moment de l'affichage par exerciseHistoryFiltered (useMemo plus bas), jamais
            // ici. Ce fetch et celui de customProgrammes tournent en parallèle au démarrage de
            // l'app ; si on filtrait ici avec un echauffementParCle basé sur customProgrammes,
            // on risquait de figer un résultat non filtré si ce fetch gagnait la course — un
            // filtrage réactif (qui se recalcule dès que customProgrammes arrive) est fiable
            // dans tous les cas, un filtrage ponctuel au chargement ne l'est pas.
            for (const k of Object.keys(history)) {
              history[k].sets.sort((a, b) => a.numeroSerie - b.numeroSerie);
            }
            setExerciseHistory(history);
          }
        }
      } catch (err) {
        console.error("Erreur chargement Supabase:", err);
        fireToast("Erreur de chargement des données");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();
    return () => { active = false; };
  }, [profilRow.id]);

  const addWeightEntry = async (w) => {
    if (!(Number(w) >= 25 && Number(w) <= 300)) {
      fireToast("Poids invalide : vérifie la valeur (en kg)");
      return;
    }
    const id = profilId ?? profilIdRef.current;
    if (!id) {
      console.warn("addWeightEntry bloqué : profilId non défini");
      fireToast("Profil non chargé, réessayez");
      return;
    }
    const today = todayIso();
    const displayDate = formatDateDisplay(today);
    try {
      const { error: weightErr } = await supabase.from("poids_historique").insert({
        profil_id: id,
        poids: w,
        date: today,
      });
      if (weightErr) throw weightErr;

      const { error: profilErr } = await supabase
        .from("profils")
        .update({ poids_actuel: w })
        .eq("id", id);
      if (profilErr) throw profilErr;

      setWeightHistory((h) => [...h, { date: displayDate, poids: w }]);
      setUser((u) => ({ ...u, poidsActuel: w }));
      fireToast("Poids enregistré", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement poids");
    }
  };

  const addCheckin = async (c) => {
    if (!profilId) return;
    try {
      // Supprime tout bilan précédent — un seul bilan (le plus récent) est conservé à la fois
      const { error: delErr } = await supabase.from("bilans_semaine").delete().eq("profil_id", profilId);
      if (delErr) throw delErr;

      const { error } = await supabase.from("bilans_semaine").insert({
        profil_id: profilId,
        sensation_force: c.sensationForce,
        douleurs: c.exerciceProbleme,
        ecarts_nutrition: c.ecartsNutrition,
        description_ecarts: c.descriptionEcarts,
        heures_sommeil: c.heuresSommeil ? parseFloat(c.heuresSommeil) : null,
        satisfaction: c.satisfaction,
        satisfaction_raison: c.satisfactionRaison,
        cent_pourcent: c.centPourcent,
        pourquoi_pas_cent: c.pourquoiPasCent,
        estimation_pourcentage: c.estimationPourcentage ? parseInt(c.estimationPourcentage) : null,
        motivation: c.motivation,
        commentaire: c.commentaire,
        date: c.date,
      });
      if (error) throw error;
      setCheckins([c]);
      fireToast("Bilan de semaine envoyé", "green");

      // Notifie le coach immédiatement que son client a rempli son bilan
      if (profilRow.coach_id) {
        try {
          const { data: notifData } = await supabase.from("notifications").insert({
            coach_id: profilRow.coach_id, client_id: null,
            titre: `Nouveau bilan : ${profilRow.prenom}`,
            message: `${profilRow.prenom} vient d'envoyer son bilan de la semaine.`,
            lu: false, type: "nouveau_bilan", envoyee: true,
          }).select().single();
          await appelApi("/api/send-push", ({
              coachId: profilRow.coach_id,
              titre: `Nouveau bilan : ${profilRow.prenom}`,
              message: `${profilRow.prenom} vient d'envoyer son bilan de la semaine.`,
            })
          );
        } catch (notifErr) {
          console.error("Erreur notification coach:", notifErr);
        }
      }
    } catch (err) {
      console.error(err);
      fireToast("Erreur envoi bilan");
    }
  };

  const addFood = async (mealKey, item) => {
    if (!profilId) return;
    try {
      const { data, error } = await supabase
        .from("repas")
        .insert({
          profil_id: profilId,
          type_repas: mealKey,
          aliment: item.nom,
          grammes: item.grams,
          kcal: item.kcal,
          prot: item.prot,
          gluc: item.gluc,
          lip: item.lip,
          fibres: item.fibres || 0,
          sucres: item.sucres || 0,
          sodium: item.sodium || 0,
          potassium: item.potassium || 0,
          calcium: item.calcium || 0,
          fer: item.fer || 0,
          magnesium: item.magnesium || 0,
          vitamine_d: item.vitamineD || 0,
          date: todayIso(),
        })
        .select("*")
        .single();
      if (error) throw error;
      setMeals((prev) => ({
        ...prev,
        [mealKey]: [...prev[mealKey], { ...item, id: data.id }],
      }));
    } catch (err) {
      console.error(err);
      fireToast("Erreur ajout aliment");
    }
  };

  const updateFood = async (mealKey, id, nouveauxGrammes) => {
    try {
      const item = meals[mealKey].find((i) => i.id === id);
      if (!item || !nouveauxGrammes) return;
      const ratio = nouveauxGrammes / item.grams;
      const updated = {
        grams: nouveauxGrammes,
        kcal: Math.round(item.kcal * ratio),
        prot: +(item.prot * ratio).toFixed(1),
        gluc: +(item.gluc * ratio).toFixed(1),
        lip: +(item.lip * ratio).toFixed(1),
        fibres: +((item.fibres || 0) * ratio).toFixed(2),
        sucres: +((item.sucres || 0) * ratio).toFixed(2),
        sodium: +((item.sodium || 0) * ratio).toFixed(4),
        potassium: +((item.potassium || 0) * ratio).toFixed(4),
        calcium: +((item.calcium || 0) * ratio).toFixed(4),
        fer: +((item.fer || 0) * ratio).toFixed(4),
        magnesium: +((item.magnesium || 0) * ratio).toFixed(4),
        vitamineD: +((item.vitamineD || 0) * ratio).toFixed(6),
      };
      const { error } = await supabase
        .from("repas")
        .update({
          grammes: updated.grams, kcal: updated.kcal, prot: updated.prot, gluc: updated.gluc, lip: updated.lip,
          fibres: updated.fibres, sucres: updated.sucres, sodium: updated.sodium, potassium: updated.potassium,
          calcium: updated.calcium, fer: updated.fer, magnesium: updated.magnesium, vitamine_d: updated.vitamineD,
        })
        .eq("id", id);
      if (error) throw error;
      setMeals((prev) => ({
        ...prev,
        [mealKey]: prev[mealKey].map((i) => (i.id === id ? { ...i, ...updated } : i)),
      }));
      fireToast("Quantité mise à jour", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur modification quantité");
    }
  };

  const removeFood = async (mealKey, id) => {
    try {
      const { error } = await supabase.from("repas").delete().eq("id", id);
      if (error) throw error;
      setMeals((prev) => ({
        ...prev,
        [mealKey]: prev[mealKey].filter((i) => i.id !== id),
      }));
    } catch (err) {
      console.error(err);
      fireToast("Erreur suppression aliment");
    }
  };

  const saveProfile = async () => {
    if (!profilId) return;
    try {
      const { error } = await supabase
        .from("profils")
        .update(userToProfilUpdate(user))
        .eq("id", profilId);
      if (error) throw error;
      fireToast("Profil mis à jour", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement profil");
    }
  };

  // Course à pied : le client saisit son résultat à la fin (une séance par jour et par programme)
  const saveCourseSession = async (programme, r) => {
    if (!profilId) return false;
    try {
      const todayStr = todayIso();
      let q = supabase.from("seances").select("id").eq("profil_id", profilId).eq("date", todayStr);
      q = programme.id ? q.eq("programme_id", programme.id) : q.eq("nom_programme", programme.nom);
      const { data: doublons } = await q;
      if (doublons && doublons.length) {
        const ids = doublons.map((d) => d.id);
        await supabase.from("series").delete().in("seance_id", ids);
        await supabase.from("seances").delete().in("id", ids);
      }
      const { error } = await supabase.from("seances").insert({
        profil_id: profilId, nom_programme: programme.nom, programme_id: programme.id || null,
        duree_secondes: Math.round(r.dureeSec), date: todayStr, envoyee_au_coach: true,
        type_seance: "course", distance_km: r.distanceKm, fc_moyenne: r.fcMoyenne, fc_max: r.fcMax,
        rpe_seance: r.rpe, commentaire: r.commentaire, course_reps: r.reps,
      });
      if (error) throw error;
      setStats((st) => ({ ...st, seancesRealisees: st.seancesRealisees + 1 }));
      setRafraichirSeances((n) => n + 1);
      return true;
    } catch (err) {
      console.error("Enregistrement course :", err);
      fireToast(/type_seance|distance_km|column/i.test(err?.message || "") ? "Ton coach doit finir la mise à jour de l'app (script SQL)" : "Erreur d'envoi — vérifie ta connexion et réessaie");
      return false;
    }
  };

  const saveSession = async ({ programme, logs, seconds, brouillon = null }) => {
    if (!profilId) return false;
    try {
      // Séance déjà envoyée en direct pendant l'entraînement : on la complète et on la
      // marque validée, au lieu d'en créer une seconde.
      let seanceReutilisee = null;
      if (brouillon?.id) {
        try {
          const maj = await synchroniserBrouillonSeance({ profilId, programme, logs, seconds, dateIso: brouillon.date, live: brouillon });
          if (maj?.id) {
            let { data: d1, error: e1 } = await supabase.from("seances").update({ enregistree_auto: false, duree_secondes: Math.round(seconds || 0) }).eq("id", maj.id).select("id");
            if (e1 && /enregistree_auto/.test(e1.message || "")) {
              ({ data: d1, error: e1 } = await supabase.from("seances").update({ duree_secondes: Math.round(seconds || 0) }).eq("id", maj.id).select("id"));
            }
            // Mise à jour refusée : on retombe sur l'enregistrement classique (le brouillon
            // sera alors supprimé comme doublon du jour)
            seanceReutilisee = !e1 && d1 && d1.length > 0 ? maj.id : null;
          }
        } catch (errBrouillon) {
          console.error("Finalisation du brouillon :", errBrouillon?.message || errBrouillon);
          seanceReutilisee = null;
        }
      }
      // Chaque séance terminée crée son propre enregistrement, avec uniquement les
      // exercices réellement remplis cette fois-ci — jamais mélangé avec les séries
      // d'une séance précédente. La "dernière performance" affichée pour les exercices
      // non touchés aujourd'hui vient de exerciseHistory (calculée sur l'historique
      // complet), pas d'un report des anciennes séries dans la séance du jour.
      //
      // S'il existe déjà une séance envoyée aujourd'hui pour ce même programme (renvoi
      // après un test, session relancée deux fois...), on la supprime avant d'insérer la
      // nouvelle : le coach ne doit voir qu'une seule séance par programme et par jour,
      // toujours la plus récente — jamais un doublon qui traîne.
      const todayStr = todayIso();
      let doublonsQuery = supabase
        .from("seances")
        .select("id")
        .eq("profil_id", profilId)
        .eq("date", todayStr);
      doublonsQuery = programme.id
        ? doublonsQuery.eq("programme_id", programme.id)
        : doublonsQuery.eq("nom_programme", programme.nom);
      const { data: doublonsBruts } = await doublonsQuery;
      const doublons = (doublonsBruts || []).filter((d) => d.id !== seanceReutilisee);
      if (doublons && doublons.length > 0) {
        const idsASupprimer = doublons.map((d) => d.id);
        await supabase.from("series").delete().in("seance_id", idsASupprimer);
        await supabase.from("seances").delete().in("id", idsASupprimer);
      }

      let seanceId = seanceReutilisee;
      if (!seanceId) {
        const { data: seance, error: seanceErr } = await supabase
          .from("seances")
          .insert({
            profil_id: profilId,
            nom_programme: programme.nom,
            programme_id: programme.id || null,
            duree_secondes: seconds,
            date: todayIso(),
            envoyee_au_coach: true,
          })
          .select("*")
          .single();
        if (seanceErr) throw seanceErr;
      seanceId = seance.id;


      const rows = [];
      for (const ex of programme.exercices) {
        const log = logs[ex.id];
        if (!log || !log.sets.length) continue;
        log.sets.forEach((set, idx) => {
          // Chaque champ numérique est blindé individuellement : une valeur vide/NaN/undefined
          // (champ laissé vide par le client, série d'échauffement sans RPE, etc.) ne doit
          // jamais partir telle quelle vers une colonne numérique Postgres — ça fait échouer
          // l'insertion de TOUTE la séance d'un coup, charges et répétitions comprises.
          const poidsSafe = Number.isFinite(Number(set.poids)) ? Number(set.poids) : 0;
          const repsSafe = Number.isFinite(Number(set.reps)) ? Number(set.reps) : 0;
          const rpeSafe = set.rpe === "" || set.rpe === undefined || set.rpe === null || Number.isNaN(Number(set.rpe))
            ? null
            : String(set.rpe);
          rows.push({
            seance_id: seanceId,
            exercice_nom: ex.nom,
            poids: poidsSafe,
            reps: repsSafe,
            rpe: rpeSafe,
            tempo: set.tempo || "",
            video_url: log.video || null,
            numero_serie: idx + 1,
          });
        });
      }
      if (rows.length) {
        const { error: seriesErr } = await supabase.from("series").insert(rows);
        if (seriesErr) {
          // Si l'enregistrement des séries échoue, on ne laisse jamais traîner la séance
          // vide créée juste avant : sans ce nettoyage immédiat, elle resterait en base
          // sans aucune série, invisible ou trompeuse pour le coach, sans que le client
          // sache qu'il doit réessayer.
          await supabase.from("seances").delete().eq("id", seanceId);
          throw seriesErr;
        }
      }
      } // fin création séance (pas de brouillon réutilisé)

      // La séance validée par le client remplace celle que le serveur avait enregistrée
      // automatiquement (client qui avait oublié de valider puis revient terminer).
      try {
        const depuis = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
        let autoQuery = supabase
          .from("seances")
          .select("id")
          .eq("profil_id", profilId)
          .eq("enregistree_auto", true)
          .gte("date", depuis)
          .neq("id", seanceId);
        autoQuery = programme.id ? autoQuery.eq("programme_id", programme.id) : autoQuery.eq("nom_programme", programme.nom);
        const { data: autos, error: autosErr } = await autoQuery;
        if (!autosErr && autos && autos.length > 0) {
          const idsAuto = autos.map((a) => a.id);
          await supabase.from("series").delete().in("seance_id", idsAuto);
          await supabase.from("seances").delete().in("id", idsAuto);
        }
      } catch (autoErr) {
        console.error("Remplacement séance auto :", autoErr);
      }

      // Historique borné : on garde seulement les N séances les plus récentes par
      // programme. Le minimum technique est 2 — la couleur Progrès/Stagnation/Régression
      // compare toujours la séance du jour à celle d'avant, donc les deux doivent exister
      // en base en même temps. Avec 1 seule séance gardée, il n'y a plus jamais de séance
      // "d'avant" disponible pour la comparaison, et la coloration ne s'affiche plus jamais.
      const RETENTION_SEANCES_PAR_PROGRAMME = 2;
      try {
        let historiqueQuery = supabase
          .from("seances")
          .select("id")
          .eq("profil_id", profilId)
          .order("date", { ascending: false });
        historiqueQuery = programme.id
          ? historiqueQuery.eq("programme_id", programme.id)
          : historiqueQuery.eq("nom_programme", programme.nom);
        const { data: historiqueSeances } = await historiqueQuery;
        if (historiqueSeances && historiqueSeances.length > RETENTION_SEANCES_PAR_PROGRAMME) {
          const idsAPurger = historiqueSeances.slice(RETENTION_SEANCES_PAR_PROGRAMME).map((s) => s.id);
          await supabase.from("series").delete().in("seance_id", idsAPurger);
          await supabase.from("seances").delete().in("id", idsAPurger);
        }
      } catch (purgeErr) {
        // Un échec de purge ne doit jamais faire échouer l'envoi de la séance elle-même —
        // au pire l'historique garde une séance de trop, ce n'est pas grave.
        console.error("Erreur purge historique séances:", purgeErr);
      }

      setStats((s) => ({ ...s, seancesRealisees: s.seancesRealisees + 1 }));
      const displayDate = formatDateDisplay(todayIso());
      // Stocké BRUT (échauffement compris) ici aussi — voir exerciseHistoryFiltered, seul
      // endroit qui retire les séries d'échauffement avant affichage.
      setExerciseHistory((prev) => {
        const next = { ...prev };
        for (const ex of programme.exercices) {
          const log = logs[ex.id];
          if (log?.sets.length) {
            next[`${programme.nom}::${ex.nom}`] = { date: displayDate, sets: log.sets.map((s) => ({ poids: s.poids, reps: s.reps })) };
          }
        }
        return next;
      });
      return true;
    } catch (err) {
      console.error("Erreur saveSession:", err?.message || err, err);
      fireToast("Erreur envoi séance — vérifie ta connexion et réessaie");
      return false;
    }
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: C.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: C.textMuted,
          fontFamily: FONT_BODY,
        }}
      >
        Chargement...
      </div>
    );
  }

  return (
    <div style={appShellStyle}>
      <FontImports />
      <div
        style={{
          width: "100%", maxWidth: 440, display: "flex", flexDirection: "column",
          filter: (dailyCheckinDone === false || (dailyCheckinDone === true && !user.photoUrl)) ? "blur(7px)" : "none",
          pointerEvents: (dailyCheckinDone === false || (dailyCheckinDone === true && !user.photoUrl)) ? "none" : "auto",
          userSelect: (dailyCheckinDone === false || (dailyCheckinDone === true && !user.photoUrl)) ? "none" : "auto",
          transition: "filter .3s ease",
        }}
      >
        <div style={{ width: "100%", padding: "24px 16px 110px", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 8 }}>
            <SideMenu viewMode={viewMode} setViewMode={setViewMode} onLogout={onLogout} showViewToggle={!!setViewMode} />
          </div>
          {tab === "accueil" && !activeProgramme && (
            <EntrainementHome user={user} stats={stats} onStart={setActiveProgramme} fireToast={fireToast} customProgrammes={customProgrammes} isCoach={profilRow.role === "coach"} profilId={profilId} onSeanceCreated={() => { supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", profilId).order("ordre", { ascending: true }).then(({ data }) => { const formatted = (data || []).map((p) => ({ id: p.id, nom: p.nom, muscle: p.muscle, duree: "", ordre: p.ordre || 0, jourFixe: p.jour_fixe || null, echauffementGeneral: p.echauffement_general || "", typeSeance: p.type_seance || "muscu", courseBlocs: Array.isArray(p.course_blocs) ? p.course_blocs : [], courseConsigne: p.course_consigne || "", planSemaine: p.plan_semaine || null, planDebut: p.plan_debut || null, exercices: (p.programme_exercices || []).sort((a, b) => a.ordre - b.ordre).map((ex) => ({ id: ex.id, nom: ex.nom, sets: ex.sets, rest: ex.rest, repsParSerie: ex.reps_par_serie ? JSON.parse(ex.reps_par_serie) : [], tempo: ex.tempo, rpe: ex.rpe, note: ex.note, notePerso: ex.note_perso || "", videoDemoUrl: ex.video_demo_url, type: ex.type_exercice || "muscu", dureeMinutes: ex.duree_minutes, groupeSuperset: ex.groupe_superset, echauffement: ex.series_echauffement || 0, objectifRepsMax: ex.objectif_reps_max || null, objectifRepsRangeParSerie: ex.objectif_reps_range_par_serie ? JSON.parse(ex.objectif_reps_range_par_serie) : [] })) })).filter((p) => programmeVisibleCetteSemaine(p.planSemaine, p.planDebut)); setCustomProgrammes(formatted); }); }} weightHistory={weightHistory} recentSeances={recentSeances} setTab={setTab} meals={meals} objectifsNutrition={objectifsNutrition} streak={streakNutrition} streakEnAttente={streakNutritionEnAttente} routinesDuJour={routinesDuJour} onLaunchRoutine={setActiveRoutine} onManageRoutines={() => setShowRoutineManager(true)} prochaineRoutine={prochaineRoutine} toutesRoutines={routinesMobilite} onVoirRoutines={() => setShowRoutinesListeClient(true)} />
          )}
          {tab === "seances" && !activeProgramme && (
            <EntrainementHome user={user} stats={stats} onStart={setActiveProgramme} fireToast={fireToast} customProgrammes={customProgrammes} isCoach={profilRow.role === "coach"} profilId={profilId} onSeanceCreated={() => { supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", profilId).order("ordre", { ascending: true }).then(({ data }) => { const formatted = (data || []).map((p) => ({ id: p.id, nom: p.nom, muscle: p.muscle, duree: "", ordre: p.ordre || 0, jourFixe: p.jour_fixe || null, echauffementGeneral: p.echauffement_general || "", typeSeance: p.type_seance || "muscu", courseBlocs: Array.isArray(p.course_blocs) ? p.course_blocs : [], courseConsigne: p.course_consigne || "", planSemaine: p.plan_semaine || null, planDebut: p.plan_debut || null, exercices: (p.programme_exercices || []).sort((a, b) => a.ordre - b.ordre).map((ex) => ({ id: ex.id, nom: ex.nom, sets: ex.sets, rest: ex.rest, repsParSerie: ex.reps_par_serie ? JSON.parse(ex.reps_par_serie) : [], tempo: ex.tempo, rpe: ex.rpe, note: ex.note, notePerso: ex.note_perso || "", videoDemoUrl: ex.video_demo_url, type: ex.type_exercice || "muscu", dureeMinutes: ex.duree_minutes, groupeSuperset: ex.groupe_superset, echauffement: ex.series_echauffement || 0, objectifRepsMax: ex.objectif_reps_max || null, objectifRepsRangeParSerie: ex.objectif_reps_range_par_serie ? JSON.parse(ex.objectif_reps_range_par_serie) : [] })) })).filter((p) => programmeVisibleCetteSemaine(p.planSemaine, p.planDebut)); setCustomProgrammes(formatted); }); }} weightHistory={weightHistory} recentSeances={recentSeances} setTab={setTab} mode="seances" />
          )}
          {activeProgramme && activeProgramme.typeSeance === "course" && (
            <CourseSessionView
              programme={activeProgramme}
              onClose={() => setActiveProgramme(null)}
              onSubmit={(r) => saveCourseSession(activeProgramme, r)}
              fireToast={fireToast}
            />
          )}
          {activeProgramme && activeProgramme.typeSeance !== "course" && (
            <SessionView
              programme={activeProgramme}
              history={exerciseHistoryFiltered}
              setHistory={setExerciseHistory}
              onFinish={() => setActiveProgramme(null)}
              onCancel={() => setActiveProgramme(null)}
              fireToast={fireToast}
              onSessionComplete={saveSession}
              profilId={profilId}
              coachId={profilRow.coach_id}
              onSaveNotePerso={saveExerciceNotePerso}
            />
          )}
          {activeRoutine && (
            <RoutineMobilitePlayer routine={activeRoutine} onClose={() => setActiveRoutine(null)} />
          )}
          {showRoutinesListeClient && (
            <RoutinesListeClientModal
              routines={routinesMobilite}
              onClose={() => setShowRoutinesListeClient(false)}
              onLaunch={(r) => { setShowRoutinesListeClient(false); setActiveRoutine(r); }}
              onPreview={(r) => { setShowRoutinesListeClient(false); setPreviewRoutine(r); }}
            />
          )}
          {previewRoutine && (
            <RoutinePreviewModal routine={previewRoutine} onClose={() => setPreviewRoutine(null)} />
          )}
          {showRoutineManager && (
            <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={() => setShowRoutineManager(false)}>
              <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <SectionLabel icon={RotateCcw}>Mes routines</SectionLabel>
                  <button onClick={() => setShowRoutineManager(false)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
                </div>
                <button
                  onClick={() => { setEditingRoutineSelf(null); setShowRoutineFormSelf(true); }}
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 13, marginBottom: 12 }}
                >
                  <Plus size={16} /> Ajouter une routine
                </button>
                {routinesMobilite.length === 0 ? (
                  <div style={{ color: C.textMuted, fontSize: 13 }}>Aucune routine pour l'instant</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {routinesMobilite.map((r) => (
                      <div key={r.id} style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 14, padding: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <div>
                            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 14, color: C.text, marginBottom: 3 }}>{r.nom}</div>
                            <div style={{ fontSize: 11.5, color: C.textMuted }}>
                              {r.exercices.length} exercice{r.exercices.length > 1 ? "s" : ""} · {r.duree_travail}s effort / {r.duree_repos}s repos
                            </div>
                            <div style={{ display: "flex", gap: 4, marginTop: 6, flexWrap: "wrap" }}>
                              {JOURS_SEMAINE.map((j) => (
                                <span key={j} style={{ fontSize: 10, fontWeight: 700, padding: "3px 6px", borderRadius: 6, background: r.jours.includes(j) ? C.blueSoft : "transparent", color: r.jours.includes(j) ? C.blue : C.textDim }}>
                                  {JOURS_SEMAINE_LABEL[j]}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                            <button onClick={() => { setEditingRoutineSelf(r); setShowRoutineFormSelf(true); }} style={{ background: "transparent", border: `1px solid ${C.cardBorderLight}`, color: C.blue, borderRadius: 8, padding: "6px 10px", fontSize: 11 }}>Modifier</button>
                            <button onClick={() => supprimerRoutineMobiliteSelf(r.id)} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={14} /></button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
          {showRoutineFormSelf && (
            <RoutineMobiliteModal
              routineActuelle={editingRoutineSelf}
              onClose={() => { setShowRoutineFormSelf(false); setEditingRoutineSelf(null); }}
              onSave={saveRoutineMobiliteSelf}
            />
          )}
          {tab === "nutrition" && (
            <Nutrition
              meals={meals}
              onAdd={addFood}
              onRemove={removeFood}
              onUpdate={updateFood}
              objectifs={objectifsNutrition}
              profilId={profilId}
              fireToast={fireToast}
              saveObjectifsNutrition={saveObjectifsNutrition}
              eauVerres={eauVerres}
              onChangeWater={onChangeWater}
              isCoach={profilRow.role === "coach"}
              // Editeur complet (par jour / % / grammes / poids de corps) réservé au coach qui
              // règle SON PROPRE objectif — un client ne doit jamais pouvoir modifier lui-même
              // ses grammes de protéines/glucides/lipides, c'est le coach qui les règle pour lui
              // depuis la fiche client (ClientDetailView). Ne pas retirer ce garde-fou.
              selfClientPlan={profilRow.role === "coach" ? { poids_actuel: objectifsNutrition.poidsActuel, objectifs_kcal_par_jour: objectifsNutrition.kcalParJourRaw, nutrition_par_jour: objectifsNutrition.nutritionParJourRaw } : null}
              onSaveParJour={saveObjectifsKcalParJourSelf}
              onSaveParKg={saveObjectifsParKgSelf}
              onSaveNutritionParJour={saveNutritionParJourSelf}
              coachIdAliments={profilRow.role === "coach" ? profilId : profilRow.coach_id || null}
            />
          )}
          {tab === "bilans" && (
            <Bilans
              weightHistory={weightHistory}
              addWeightEntry={addWeightEntry}
              photosHistory={photosHistory}
              uploadPhotoBilan={uploadPhotoBilan}
              uploadingPhotoKey={uploadingPhotoKey}
              checkins={checkins}
              addCheckin={addCheckin}
              mensurationsHistory={mensurationsHistory}
              addMensuration={addMensuration}
            />
          )}
          {tab === "profil" && <Profil user={user} setUser={setUser} fireToast={fireToast} onSave={saveProfile} documentsRecus={documentsRecus} notificationsRecues={notificationsRecues} onMarquerNotifLue={onMarquerNotifLue} onChangePhoto={uploadPhotoProfil} onEnableNotifs={() => subscribeToPush(profilId, fireToast)} onTestNotifs={() => testerPush(profilId, fireToast)} />}
        </div>

        {!activeProgramme && <BottomNav active={tab} setActive={setTab} />}
      </div>

      {dailyCheckinDone === false && <DailyCheckinModal onSubmit={submitDailyCheckin} />}
      {dailyCheckinDone === true && !user.photoUrl && <PhotoProfilObligatoireModal onUpload={uploadPhotoProfil} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  APP ROOT                                                           */
/* ------------------------------------------------------------------ */
export default function App() {
  const [session, setSession] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [myProfil, setMyProfil] = useState(null);
  const [profilLoading, setProfilLoading] = useState(false);
  const [viewMode, setViewMode] = useState("client");
  const [toastNode, fireToast] = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setAuthChecked(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setAuthChecked(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!authChecked) return;

    if (!session?.user?.id) {
      setMyProfil(null);
      setProfilLoading(false);
      return;
    }

    let active = true;
    (async () => {
      setProfilLoading(true);
      try {
        const profil = await fetchProfilByAuthUserId(session.user.id);
        if (active) setMyProfil(profil);
        if (profil && profil.role !== "coach") rattraperSeancesOubliees();
      } catch (err) {
        console.error(err);
        fireToast("Erreur chargement profil");
      } finally {
        if (active) setProfilLoading(false);
      }
    })();
    return () => { active = false; };
  }, [authChecked, session?.user?.id]);

  // À chaque ouverture (et retour au premier plan), on réenregistre l'abonnement push
  // de cet appareil : un abonnement expiré est recréé sans rien demander à l'utilisateur.
  useEffect(() => {
    if (!myProfil?.id) return;
    resyncPush(myProfil.id);
    const auRetour = () => { if (document.visibilityState === "visible") resyncPush(myProfil.id); };
    document.addEventListener("visibilitychange", auRetour);
    return () => document.removeEventListener("visibilitychange", auRetour);
  }, [myProfil?.id]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setMyProfil(null);
    setSession(null);
  };

  if (!authChecked) {
    return (
      <div style={loadingScreenStyle}>
        <FontImports />
        Chargement...
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <LoginScreen fireToast={fireToast} />
        {toastNode}
      </>
    );
  }

  if (profilLoading) {
    return (
      <div style={loadingScreenStyle}>
        <FontImports />
        Chargement...
      </div>
    );
  }

  if (!myProfil) {
    return (
      <div style={appShellStyle}>
        <FontImports />
        <div style={{ width: "100%", maxWidth: 440, padding: "48px 16px", textAlign: "center" }}>
          <Card>
            <div style={{ color: C.text, fontWeight: 700, marginBottom: 8 }}>Profil introuvable</div>
            <div style={{ color: C.textMuted, fontSize: 13, marginBottom: 16 }}>
              Aucun profil lié à ce compte. Contacte ton coach ou l'administrateur.
            </div>
            <LogoutButton onLogout={handleLogout} />
          </Card>
        </div>
        {toastNode}
      </div>
    );
  }

  if (myProfil.role === "coach") {
    return (
      <>
        <InviteNotifs profilId={myProfil.id} fireToast={fireToast} />
        {viewMode === "coach" ? (
          <CoachDashboard
            coachProfil={myProfil}
            onLogout={handleLogout}
            fireToast={fireToast}
            viewMode={viewMode}
            setViewMode={setViewMode}
          />
        ) : (
          <ClientApp
            profilRow={myProfil}
            onLogout={handleLogout}
            fireToast={fireToast}
            viewMode={viewMode}
            setViewMode={setViewMode}
          />
        )}
        {toastNode}
      </>
    );
  }

  return (
    <>
      {myProfil.suivi !== "autonome" && <InviteNotifs profilId={myProfil.id} fireToast={fireToast} />}
      <ClientApp profilRow={myProfil} onLogout={handleLogout} fireToast={fireToast} />
      {toastNode}
    </>
  );
}
