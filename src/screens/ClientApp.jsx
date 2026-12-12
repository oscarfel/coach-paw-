import { Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DailyCheckinModal, PhotoProfilObligatoireModal } from "../components/modalesClient";
import { BottomNav, SideMenu } from "../components/navigation";
import { RoutineMobiliteModal, RoutineMobilitePlayer, RoutinePreviewModal, RoutinesListeClientModal } from "../components/routines";
import { Card, FontImports, SectionLabel, SqueletteEcran, EnTeteDefilement } from "../components/ui";
import { SIGNED_URL_EXPIRY, appelApi } from "../lib/api";
import { programmeVisibleCetteSemaine } from "../lib/course";
import { formatDateDisplay, isoLocal, todayIso } from "../lib/dates";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL, jourDuJourFr } from "../lib/jours";
import { appShellStyle } from "../lib/layout";
import { MICROS_REPAS, calculerMacros, completerMicrosRepas } from "../lib/nutrition";
import { EMPTY_MEALS, loadProfilData, profilToUser, userToProfilUpdate } from "../lib/profil";
import { subscribeToPush, testerPush } from "../lib/push";
import { chargerSeriesDeSeances, dedoublonnerSeances, seriesDepuisLogs, synchroniserBrouillonSeance } from "../lib/seances";
import { C, FONT_BODY, FONT_DISPLAY } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { Bilans } from "./Bilans";
import { CourseSessionView } from "./CourseSessionView";
import { EntrainementHome } from "./EntrainementHome";
import { Nutrition } from "./Nutrition";
import { Profil } from "./Profil";
import { SessionView } from "./SessionView";
import { NAV_ITEMS } from "../lib/navigation";
import { demanderConfirmation } from "../lib/confirmation";
import { CREATION_SEANCES_AUTONOMES } from "../lib/options";
import { NouveautesClient } from "../components/clocheNouveautes";

export function ClientApp({ profilRow, onLogout, fireToast, viewMode, setViewMode }) {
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
    if (!(await demanderConfirmation("Supprimer cette routine ?"))) return;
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
          alignItems: "flex-start",
          justifyContent: "center",
          color: C.textMuted,
          fontFamily: FONT_BODY,
        }}
      >
        <FontImports />
        <SqueletteEcran />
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
          <EnTeteDefilement titre={(NAV_ITEMS.find((n) => n.key === tab) || {}).label || ""} />
          <div style={{ display: "flex", justifyContent: "flex-start", gap: 8, marginBottom: 8 }}>
            <SideMenu viewMode={viewMode} setViewMode={setViewMode} onLogout={onLogout} showViewToggle={!!setViewMode} />
            {profilRow.role !== "coach" && <NouveautesClient profilRow={profilRow} setTab={setTab} afficherCloche={tab === "accueil"} pret={dailyCheckinDone === true && !!user.photoUrl} />}
          </div>
          <div key={tab} className="cw-onglet">
          {tab === "accueil" && !activeProgramme && (
            <EntrainementHome user={user} stats={stats} onStart={setActiveProgramme} fireToast={fireToast} customProgrammes={customProgrammes} isCoach={profilRow.role === "coach"} peutCreer={profilRow.role === "coach" || (CREATION_SEANCES_AUTONOMES && profilRow.suivi === "autonome")} coachIdBibliotheque={profilRow.role === "coach" ? null : profilRow.coach_id} profilId={profilId} onSeanceCreated={() => { supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", profilId).order("ordre", { ascending: true }).then(({ data }) => { const formatted = (data || []).map((p) => ({ id: p.id, nom: p.nom, muscle: p.muscle, duree: "", ordre: p.ordre || 0, jourFixe: p.jour_fixe || null, echauffementGeneral: p.echauffement_general || "", typeSeance: p.type_seance || "muscu", courseBlocs: Array.isArray(p.course_blocs) ? p.course_blocs : [], courseConsigne: p.course_consigne || "", planSemaine: p.plan_semaine || null, planDebut: p.plan_debut || null, exercices: (p.programme_exercices || []).sort((a, b) => a.ordre - b.ordre).map((ex) => ({ id: ex.id, nom: ex.nom, sets: ex.sets, rest: ex.rest, repsParSerie: ex.reps_par_serie ? JSON.parse(ex.reps_par_serie) : [], tempo: ex.tempo, rpe: ex.rpe, note: ex.note, notePerso: ex.note_perso || "", videoDemoUrl: ex.video_demo_url, type: ex.type_exercice || "muscu", dureeMinutes: ex.duree_minutes, groupeSuperset: ex.groupe_superset, echauffement: ex.series_echauffement || 0, objectifRepsMax: ex.objectif_reps_max || null, objectifRepsRangeParSerie: ex.objectif_reps_range_par_serie ? JSON.parse(ex.objectif_reps_range_par_serie) : [] })) })).filter((p) => programmeVisibleCetteSemaine(p.planSemaine, p.planDebut)); setCustomProgrammes(formatted); }); }} weightHistory={weightHistory} recentSeances={recentSeances} setTab={setTab} meals={meals} objectifsNutrition={objectifsNutrition} streak={streakNutrition} streakEnAttente={streakNutritionEnAttente} routinesDuJour={routinesDuJour} onLaunchRoutine={setActiveRoutine} onManageRoutines={() => setShowRoutineManager(true)} prochaineRoutine={prochaineRoutine} toutesRoutines={routinesMobilite} onVoirRoutines={() => setShowRoutinesListeClient(true)} />
          )}
          {tab === "seances" && !activeProgramme && (
            <EntrainementHome user={user} stats={stats} onStart={setActiveProgramme} fireToast={fireToast} customProgrammes={customProgrammes} isCoach={profilRow.role === "coach"} peutCreer={profilRow.role === "coach" || (CREATION_SEANCES_AUTONOMES && profilRow.suivi === "autonome")} coachIdBibliotheque={profilRow.role === "coach" ? null : profilRow.coach_id} profilId={profilId} onSeanceCreated={() => { supabase.from("programmes").select("*, programme_exercices(*)").eq("profil_id", profilId).order("ordre", { ascending: true }).then(({ data }) => { const formatted = (data || []).map((p) => ({ id: p.id, nom: p.nom, muscle: p.muscle, duree: "", ordre: p.ordre || 0, jourFixe: p.jour_fixe || null, echauffementGeneral: p.echauffement_general || "", typeSeance: p.type_seance || "muscu", courseBlocs: Array.isArray(p.course_blocs) ? p.course_blocs : [], courseConsigne: p.course_consigne || "", planSemaine: p.plan_semaine || null, planDebut: p.plan_debut || null, exercices: (p.programme_exercices || []).sort((a, b) => a.ordre - b.ordre).map((ex) => ({ id: ex.id, nom: ex.nom, sets: ex.sets, rest: ex.rest, repsParSerie: ex.reps_par_serie ? JSON.parse(ex.reps_par_serie) : [], tempo: ex.tempo, rpe: ex.rpe, note: ex.note, notePerso: ex.note_perso || "", videoDemoUrl: ex.video_demo_url, type: ex.type_exercice || "muscu", dureeMinutes: ex.duree_minutes, groupeSuperset: ex.groupe_superset, echauffement: ex.series_echauffement || 0, objectifRepsMax: ex.objectif_reps_max || null, objectifRepsRangeParSerie: ex.objectif_reps_range_par_serie ? JSON.parse(ex.objectif_reps_range_par_serie) : [] })) })).filter((p) => programmeVisibleCetteSemaine(p.planSemaine, p.planDebut)); setCustomProgrammes(formatted); }); }} weightHistory={weightHistory} recentSeances={recentSeances} setTab={setTab} mode="seances" />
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
                                <span key={j} style={{ fontSize: 11, fontWeight: 700, padding: "3px 6px", borderRadius: 6, background: r.jours.includes(j) ? C.blueSoft : "transparent", color: r.jours.includes(j) ? C.blue : C.textDim }}>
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
        </div>

        {!activeProgramme && <BottomNav active={tab} setActive={setTab} />}
      </div>

      {dailyCheckinDone === false && <DailyCheckinModal onSubmit={submitDailyCheckin} />}
      {dailyCheckinDone === true && !user.photoUrl && <PhotoProfilObligatoireModal onUpload={uploadPhotoProfil} />}
    </div>
  );
}
