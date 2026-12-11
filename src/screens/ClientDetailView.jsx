import { AlertCircle, Apple, Bell, Calendar, Camera, Check, CheckCircle2, ChevronDown, ChevronRight, ClipboardList, Clock, Dumbbell, Flame, Folder, Footprints, Plus, RotateCcw, Target, Trash2, TrendingDown, TrendingUp, User, X, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { JourDetailModal, MiniCalendarClient, ResetPasswordCard } from "../components/coachClient";
import { PastillesCourse } from "../components/course";
import { NouveautesClientModal } from "../components/nouveautes";
import { RoutineMobiliteModal } from "../components/routines";
import { EtiquetteNonValidee, PopupSeanceNonValidee } from "../components/seances";
import { AvatarInitiales, Card, FontImports, IconBadge, SectionHead, SectionLabel } from "../components/ui";
import { appelApi, supprimerLignes } from "../lib/api";
import { PHOTO_CATS } from "../lib/bilans";
import { estSeanceCourse, estimerCourse, programmeVisibleCetteSemaine, semaineDuPlan } from "../lib/course";
import { fmtTime, formatDateDisplay } from "../lib/dates";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL, jourDuJourFr } from "../lib/jours";
import { appShellStyle } from "../lib/layout";
import { getProgressionColor } from "../lib/muscu";
import { chargerNouveautesClient, marquerLu } from "../lib/nouveautes";
import { calculerMacros } from "../lib/nutrition";
import { chargerSeriesDeSeances, dedoublonnerSeances } from "../lib/seances";
import { C, FONT_DISPLAY } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { CalendrierNutritionCoach } from "./CalendrierNutritionCoach";
import { CourseProgrammeCoach } from "./CourseProgrammeCoach";
import { PlanAlimentaireModal } from "./PlanAlimentaireModal";
import { PlanCourseCoachView } from "./PlanCourseCoachView";
import { PlanCourseGenerateur } from "./PlanCourseGenerateur";
import { SeanceForm } from "./SeanceForm";

export function ClientDetailView({ client, onBack, onLogout, fireToast, onDeleted }) {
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

        <div key={loading ? "chargement" : tab} className="cw-onglet">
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
