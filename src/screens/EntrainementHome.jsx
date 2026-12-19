import { Apple, Award, Calendar, Check, ChevronRight, Dumbbell, Flame, Footprints, Lock, Play, Plus, RotateCcw, Target, TrendingUp, Wrench, X, Moon, ShoppingCart } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { PastillesCourse } from "../components/course";
import { CalendrierSeances, EtiquetteNonValidee, MedalBadge, PopupSeanceNonValidee, TrophyIcon } from "../components/seances";
import { Card, ProgressBar, SectionLabel, EtatVide } from "../components/ui";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL, jourDuJourFr } from "../lib/jours";
import { COURSES_POINTS_MAX, COURSES_POINTS_PAR_ARTICLE } from "../lib/listesCourses";
import { C, FONT_BODY, FONT_DISPLAY, FONT_MONO } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { SeanceForm } from "./SeanceForm";
import { ChiffreAnime } from "../components/ChiffreAnime";
import { useUneFoisParOuverture } from "../lib/animations";
import { ICONE_LIGNE } from "../lib/styles";

export function EntrainementHome({ user, stats, onStart, fireToast, customProgrammes, isCoach, peutCreer: peutCreerProp, coachIdBibliotheque, profilId, onSeanceCreated, weightHistory, recentSeances, setTab, mode = "accueil", meals, objectifsNutrition, streak = 0, streakEnAttente = false, routinesDuJour = [], onLaunchRoutine, onManageRoutines, prochaineRoutine = null, toutesRoutines = [], onVoirRoutines }) {
  const [showSeanceForm, setShowSeanceForm] = useState(false);
  // Créer / modifier ses séances : le coach, et les clients en autonomie
  const peutCreer = peutCreerProp ?? isCoach;
  const [draggedProgIdx, setDraggedProgIdx] = useState(null);
  const [dragOverProgIdx, setDragOverProgIdx] = useState(null);
  const progCardRefs = useRef([]);
  // Ensemble des jours de la semaine où au moins une routine de mobilité est prévue, pour la
  // mini frise Lun-Dim affichée à côté de "Routine du jour".
  const joursAvecRoutine = useMemo(() => {
    const set = new Set();
    toutesRoutines.forEach((r) => (r.jours || []).forEach((j) => set.add(j)));
    return set;
  }, [toutesRoutines]);

  const handleReorderDrop = async (dropIdx, explicitFromIdx = null) => {
    const fromIdx = explicitFromIdx !== null ? explicitFromIdx : draggedProgIdx;
    if (fromIdx === null || fromIdx === dropIdx) {
      setDraggedProgIdx(null);
      setDragOverProgIdx(null);
      return;
    }
    const reordered = [...programmesCycle];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(dropIdx, 0, moved);
    setDraggedProgIdx(null);
    setDragOverProgIdx(null);
    try {
      await Promise.all(reordered.map((p, i) => supabase.from("programmes").update({ ordre: i }).eq("id", p.id)));
      onSeanceCreated?.();
    } catch (err) {
      console.error(err);
      fireToast("Erreur réorganisation des séances");
    }
  };

  const dragOverProgIdxRef = useRef(null);

  // Glisser tactile (fonctionne à la souris ET au doigt, contrairement au glisser HTML natif)
  useEffect(() => {
    if (draggedProgIdx === null) return;
    const handleMove = (e) => {
      const y = e.touches ? e.touches[0].clientY : e.clientY;
      let overIdx = null;
      for (let i = 0; i < progCardRefs.current.length; i++) {
        const el = progCardRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (y >= rect.top && y <= rect.bottom) { overIdx = i; break; }
      }
      if (overIdx !== null) {
        dragOverProgIdxRef.current = overIdx;
        setDragOverProgIdx(overIdx);
      }
    };
    const handleUp = () => {
      const finalOver = dragOverProgIdxRef.current;
      const finalFrom = draggedProgIdx;
      dragOverProgIdxRef.current = null;
      if (finalOver !== null) handleReorderDrop(finalOver, finalFrom);
      else { setDraggedProgIdx(null); setDragOverProgIdx(null); }
    };
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("touchmove", handleMove, { passive: true });
    window.addEventListener("mouseup", handleUp);
    window.addEventListener("touchend", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("mouseup", handleUp);
      window.removeEventListener("touchend", handleUp);
    };
  }, [draggedProgIdx]);
  const JOURS_ORDRE = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  const programmesJourFixe = useMemo(() => customProgrammes.filter((p) => p.jourFixe), [customProgrammes]);
  const programmesCycle = useMemo(() => customProgrammes.filter((p) => !p.jourFixe), [customProgrammes]);
  const jourAujourdhui = JOURS_ORDRE[(new Date().getDay() + 6) % 7];

  // Jours de la semaine en cours (lundi -> dimanche) déjà validés, pour le suivi vert hebdomadaire.
  // Se réinitialise naturellement chaque semaine puisqu'on ne regarde que les dates de CETTE semaine.
  const joursValidesCetteSemaine = useMemo(() => {
    if (!recentSeances || recentSeances.length === 0) return new Set();
    const now = new Date();
    const decalage = (now.getDay() + 6) % 7;
    const lundi = new Date(now);
    lundi.setDate(now.getDate() - decalage);
    const lundiIso = `${lundi.getFullYear()}-${String(lundi.getMonth() + 1).padStart(2, "0")}-${String(lundi.getDate()).padStart(2, "0")}`;
    const valides = new Set();
    for (const s of recentSeances) {
      const dateSeanceIso = String(s.date).slice(0, 10); // compare des chaînes "AAAA-MM-JJ", évite tout souci de fuseau horaire
      if (dateSeanceIso < lundiIso) continue;
      const p = customProgrammes.find((prog) => prog.id === s.programme_id) || customProgrammes.find((prog) => prog.nom === s.nom_programme);
      if (p) valides.add(`id:${p.id}`);
    }
    return valides;
  }, [recentSeances, customProgrammes]);

  // Jours validés cette semaine uniquement par une séance enregistrée automatiquement
  // (aucune séance terminée normalement ce jour-là) : affichés en vert + étiquette orange.
  const joursNonValidesCetteSemaine = useMemo(() => {
    if (!recentSeances || recentSeances.length === 0) return new Set();
    const now = new Date();
    const decalage = (now.getDay() + 6) % 7;
    const lundi = new Date(now);
    lundi.setDate(now.getDate() - decalage);
    const lundiIso = `${lundi.getFullYear()}-${String(lundi.getMonth() + 1).padStart(2, "0")}-${String(lundi.getDate()).padStart(2, "0")}`;
    const auto = new Set();
    const normaux = new Set();
    for (const s of recentSeances) {
      if (String(s.date).slice(0, 10) < lundiIso) continue;
      const p = customProgrammes.find((prog) => prog.id === s.programme_id) || customProgrammes.find((prog) => prog.nom === s.nom_programme);
      if (!p) continue;
      (s.enregistree_auto ? auto : normaux).add(`id:${p.id}`);
    }
    for (const j of normaux) auto.delete(j);
    return auto;
  }, [recentSeances, customProgrammes]);
  const [showPopupNonValidee, setShowPopupNonValidee] = useState(false);
  const nbLibresFaites = programmesCycle.filter((p) => joursValidesCetteSemaine.has(`id:${p.id}`)).length;

  const poidsEvol7j = useMemo(() => {
    if (!weightHistory || weightHistory.length < 2) return null;
    const last = weightHistory[weightHistory.length - 1].poids;
    const weekAgo = weightHistory.length >= 2 ? weightHistory[Math.max(0, weightHistory.length - 2)].poids : last;
    return +(last - weekAgo).toFixed(1);
  }, [weightHistory]);

  const poidsTrendColor = useMemo(() => {
    if (poidsEvol7j === null || poidsEvol7j === 0) return C.textMuted;
    let seRapproche;
    if (user.poidsObjectif === user.poidsActuel) {
      seRapproche = false; // objectif de maintien : tout mouvement s'en éloigne
    } else {
      seRapproche = user.poidsObjectif < user.poidsActuel ? poidsEvol7j < 0 : poidsEvol7j > 0;
    }
    return seRapproche ? C.green : C.red;
  }, [poidsEvol7j, user.poidsObjectif, user.poidsActuel]);

  const caloriesConsommees = useMemo(() => {
    if (!meals) return 0;
    return Object.values(meals).flat().reduce((a, i) => a + i.kcal, 0);
  }, [meals]);
  const nutritionTotals = useMemo(() => {
    if (!meals) return { kcal: 0, prot: 0, gluc: 0, lip: 0 };
    return Object.values(meals).flat().reduce(
      (a, i) => ({ kcal: a.kcal + i.kcal, prot: a.prot + i.prot, gluc: a.gluc + i.gluc, lip: a.lip + i.lip }),
      { kcal: 0, prot: 0, gluc: 0, lip: 0 }
    );
  }, [meals]);
  const caloriesObjectif = objectifsNutrition?.kcal || 0;
  const caloriesRestantes = Math.round(caloriesObjectif - caloriesConsommees);
  const pctCalories = caloriesObjectif ? Math.min(100, Math.max(0, (caloriesConsommees / caloriesObjectif) * 100)) : 0;
  const bigRingRadius = 40;
  const bigRingCirc = 2 * Math.PI * bigRingRadius;
  const bigRingOffset = bigRingCirc - (pctCalories / 100) * bigRingCirc;
  const macroStatusColor = (val, obj, baseColor) => {
    if (obj && val > obj) return C.red;
    return baseColor;
  };
  const macroBar = (label, val, obj, dotColor) => {
    const sColor = macroStatusColor(val, obj, dotColor);
    return (
      <div key={label}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, marginBottom: 4 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.textMuted, fontWeight: 700 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: dotColor, display: "inline-block" }} />
            {label}
          </span>
          <span style={{ fontFamily: FONT_MONO, color: sColor, fontWeight: 700 }}>{Math.round(val)}/{obj}g</span>
        </div>
        <ProgressBar value={val} max={obj} color={sColor} height={6} />
      </div>
    );
  };

  const tempsMoyenSeance = useMemo(() => {
    if (!recentSeances || recentSeances.length === 0) return null;
    const total = recentSeances.reduce((sum, s) => sum + (s.duree_secondes || 0), 0);
    return Math.round(total / recentSeances.length / 60);
  }, [recentSeances]);

  const EMOJIS_PROGRES = ["🎉", "💪", "🔥", "🚀", "👏"];
  const seancesCetteSemaine = useMemo(() => {
    if (!recentSeances) return 0;
    const now = new Date();
    const jourSemaine = now.getDay(); // 0 = dimanche, 1 = lundi, ...
    const decalageDepuisLundi = jourSemaine === 0 ? 6 : jourSemaine - 1;
    const debutSemaine = new Date(now);
    debutSemaine.setDate(now.getDate() - decalageDepuisLundi);
    debutSemaine.setHours(0, 0, 0, 0);
    return recentSeances.filter((s) => new Date(s.date) >= debutSemaine).length;
  }, [recentSeances]);

  const objectifSeancesSemaine = customProgrammes.length || 0;
  const tousLesProgres = useMemo(() => {
    if (!recentSeances || recentSeances.length === 0) return [];
    const parExercice = {};
    for (const s of recentSeances) {
      for (const sr of s.series || []) {
        if (!parExercice[sr.exercice_nom]) parExercice[sr.exercice_nom] = [];
        parExercice[sr.exercice_nom].push({ poids: sr.poids, reps: sr.reps, date: s.date });
      }
    }
    const progres = [];
    for (const [nom, perfs] of Object.entries(parExercice)) {
      const sorted = [...perfs].sort((a, b) => new Date(b.date) - new Date(a.date));
      if (sorted.length < 2) continue;
      const dernier = sorted[0];
      const avant = sorted[1];
      const poidsAugmente = dernier.poids > avant.poids;
      const repsAugmente = dernier.reps > avant.reps && dernier.poids >= avant.poids;
      if (poidsAugmente || repsAugmente) {
        progres.push({ nom, dernier, avant, poidsAugmente, repsAugmente });
      }
    }
    return progres;
  }, [recentSeances]);

  const exerciceProgres = useMemo(() => {
    if (tousLesProgres.length === 0) return null;
    const choisi = tousLesProgres[Math.floor(Math.random() * tousLesProgres.length)];
    const emoji = EMOJIS_PROGRES[Math.floor(Math.random() * EMOJIS_PROGRES.length)];
    return { ...choisi, emoji };
  }, [tousLesProgres]);

  // Objectif de poids : marche en perte ET en prise de masse. Le sens vient du poids de
  // départ (objectif au-dessus = prise) ; sans poids de départ, l'objectif n'est « atteint »
  // que si on est à moins de 0,1 kg.
  const pActuel = Number(user.poidsActuel), pObjectif = Number(user.poidsObjectif), pDepart = Number(user.poidsDepart);
  const departConnu = Number.isFinite(pDepart) && pDepart > 0 && pDepart !== pObjectif;
  const prise = departConnu ? pObjectif > pDepart : pObjectif > pActuel;
  const ecartObjectif = prise ? pObjectif - pActuel : pActuel - pObjectif; // > 0 : il reste du chemin
  const objectifAtteint = Number.isFinite(ecartObjectif) && (departConnu ? ecartObjectif <= 0 : Math.abs(ecartObjectif) < 0.1);
  const poidsRestant = Math.abs(ecartObjectif).toFixed(1);
  // Barre et points du trophée : calcul d'origine inchangé (voir note : poids_depart
  // n'est jamais enregistré, ce calcul est donc à revoir à part).
  const progressPoids = Math.min(
    100,
    Math.max(
      0,
      ((user.poidsDepart - user.poidsActuel) / (user.poidsDepart - user.poidsObjectif)) * 100
    )
  );

  // Bonus palier « liste de courses » : +0,5 pt par article coché ce mois-ci (max 5).
  const [pointsCourses, setPointsCourses] = useState(0);
  useEffect(() => {
    if (!profilId) return;
    const debutMois = new Date();
    debutMois.setDate(1);
    debutMois.setHours(0, 0, 0, 0);
    supabase.from("listes_courses_coches").select("coches").eq("profil_id", profilId).gte("updated_at", debutMois.toISOString())
      .then(({ data, error }) => {
        if (error || !data) return;
        const n = data.reduce((a, r) => a + (Array.isArray(r.coches) ? r.coches.length : 0), 0);
        setPointsCourses(Math.min(COURSES_POINTS_MAX, n * COURSES_POINTS_PAR_ARTICLE));
      });
  }, [profilId]);

  // Score du palier mensuel (0-100), réparti en 4 blocs de 25 points
  const scorePoids = Math.round(Math.pow(Math.min(1, Math.max(0, progressPoids / 100)), 2) * 25);
  const semainesEcoulees = Math.max(1, Math.ceil(new Date().getDate() / 7));
  const objectifSeancesMois = objectifSeancesSemaine * semainesEcoulees;
  const scoreSeances = objectifSeancesMois > 0 ? Math.round(Math.min(1, stats.seancesRealisees / objectifSeancesMois) * 25) : 0;
  const scoreNutrition = Math.round(Math.min(1, streak / 10) * 25);
  const scoreCharge = Math.min(25, tousLesProgres.length * 0.5);
  const badgeScore = Math.min(100, scorePoids + scoreSeances + scoreNutrition + scoreCharge + pointsCourses);
  const TIER_INFO = {
    bronze: { label: "Bronze", emoji: "🥉", color: "#CD7F5A" },
    argent: { label: "Argent", emoji: "🥈", color: "#B8C0CC" },
    or: { label: "Or", emoji: "🥇", color: "#F5C451" },
  };
  const badgeTierKey = badgeScore >= 75 ? "or" : badgeScore >= 40 ? "argent" : "bronze";
  const tierInfo = TIER_INFO[badgeTierKey];
  const [showBadgeDetail, setShowBadgeDetail] = useState(false);

  const [editingProgramme, setEditingProgramme] = useState(null);
  const [showProgresDetail, setShowProgresDetail] = useState(false);
  const [showCalendrier, setShowCalendrier] = useState(false);
  // Barres et anneau de l'accueil : se remplissent une fois par ouverture de l'app
  const animAccueil = useUneFoisParOuverture("accueil-barres");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {mode === "accueil" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <div style={{ fontFamily: FONT_BODY, fontSize: 15, color: C.textOnBgMuted, fontWeight: 600, textAlign: "center" }}>
              Bienvenue,
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 38, lineHeight: 1.1, textAlign: "center", background: "linear-gradient(90deg, #7FA0FF, #4C7DF0 55%, #F5C542)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", color: "transparent" }}>
              {user.prenom}
            </div>
            <div style={{ position: "relative", marginTop: 0, minHeight: 34 }}>
              <div style={{ position: "absolute", left: 0, right: 0, top: 0, fontSize: 13.5, color: C.textOnBgMuted, fontWeight: 600, textAlign: "center" }}>
                {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
              </div>
              <button
                onClick={() => setShowBadgeDetail(true)}
                aria-label={`Palier du mois : ${tierInfo.label}`}
                style={{ position: "absolute", right: 0, bottom: -10, width: 96, height: 96, padding: 0, background: "transparent", border: "none", cursor: "pointer" }}
              >
                <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: `conic-gradient(from 200deg, ${tierInfo.color}, #FFFFFF 16%, ${tierInfo.color} 34%, rgba(0,0,0,0.4) 58%, ${tierInfo.color} 80%, #FFFFFF 94%, ${tierInfo.color})`, boxShadow: `0 14px 28px rgba(0,0,0,0.65), 0 0 28px ${tierInfo.color}99` }} />
                <div style={{ position: "absolute", inset: 6, borderRadius: "50%", background: `radial-gradient(circle at 35% 25%, ${tierInfo.color}66, #151C40 60%, #090E24)`, boxShadow: "inset 0 2px 6px rgba(255,255,255,0.3), inset 0 -10px 16px rgba(0,0,0,0.55)" }} />
                <div style={{ position: "absolute", top: 10, left: 18, width: 46, height: 24, borderRadius: "50%", transform: "rotate(-20deg)", background: "linear-gradient(180deg, rgba(255,255,255,0.6), rgba(255,255,255,0))" }} />
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", paddingBottom: 8, filter: `drop-shadow(0 4px 6px rgba(0,0,0,0.6)) drop-shadow(0 0 8px ${tierInfo.color}aa)` }}>
                  <TrophyIcon color={tierInfo.color} size={56} />
                </div>
                <div style={{ position: "absolute", left: "50%", bottom: -6, transform: "translateX(-50%)", fontSize: 14, fontWeight: 800, color: tierInfo.color, background: "linear-gradient(180deg, #16204A, #0A1029)", border: `1.5px solid ${tierInfo.color}`, borderRadius: 999, padding: "3px 11px", boxShadow: `0 4px 12px rgba(0,0,0,0.6), 0 0 12px ${tierInfo.color}88`, whiteSpace: "nowrap" }}>
                  <ChiffreAnime cle="accueil-trophee" valeur={Math.round(badgeScore)} />%
                </div>
              </button>
            </div>
          </div>
          <Card>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <RotateCcw size={13} color={C.blue} />
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, fontWeight: 600, letterSpacing: 0, textTransform: "none", color: C.textMuted }}>
                  Routine du jour
                </span>
              </div>
              {toutesRoutines.length > 0 && (
                <div style={{ display: "flex", gap: 4 }}>
                  {JOURS_SEMAINE.map((j) => {
                    const actif = joursAvecRoutine.has(j);
                    const estAujourdhui = j === jourDuJourFr();
                    return (
                      <div key={j} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                        <div style={{ fontSize: 10.5, fontWeight: 800, color: estAujourdhui ? C.text : "rgba(255,255,255,0.45)" }}>
                          {JOURS_SEMAINE_LABEL[j][0]}
                        </div>
                        <div
                          title={JOURS_SEMAINE_LABEL[j]}
                          style={{
                            width: 21,
                            height: 21,
                            borderRadius: 6,
                            background: actif ? "rgba(58,214,160,0.28)" : "rgba(255,255,255,0.07)",
                            border: estAujourdhui ? `1.3px solid ${C.text}` : "1px solid transparent",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {actif ? <Check size={11} color={C.green} strokeWidth={3.5} /> : <X size={9} color="rgba(255,255,255,0.3)" strokeWidth={3.5} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            {routinesDuJour.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {routinesDuJour.map((routine) => (
                  <div
                    key={routine.id}
                    onClick={() => onLaunchRoutine?.(routine)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "14px",
                      borderRadius: 18,
                      textAlign: "left",
                      background: "linear-gradient(135deg, rgba(76,125,240,0.22), rgba(255,255,255,0.05))",
                      border: "1px solid rgba(110,150,255,0.55)",
                      boxShadow: "0 4px 12px rgba(76,125,240,0.25)",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ width: 44, height: 44, borderRadius: 14, background: "rgba(76,125,240,0.3)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <RotateCcw size={19} color="#BBD0FF" />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 17, color: C.text, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "left" }}>
                        {routine.nom}
                      </div>
                      <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 3, textAlign: "left" }}>
                        {routine.exercices.length} exercice{routine.exercices.length > 1 ? "s" : ""} · {routine.duree_travail}s effort / {routine.duree_repos}s repos
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                      {isCoach && (
                        <button
                          onClick={(e) => { e.stopPropagation(); onManageRoutines?.(); }}
                          style={{ background: "rgba(255,255,255,0.18)", border: "none", color: C.text, borderRadius: "50%", width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center" }}
                        >
                          <Wrench size={12} />
                        </button>
                      )}
                      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, color: "#FFFFFF", fontWeight: 800, background: C.blue, padding: "10px 18px", borderRadius: 999, boxShadow: "0 4px 14px rgba(76,125,240,0.5)" }}>
                        <Play size={12} fill="#FFFFFF" /> Lancer
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : prochaineRoutine ? (
              <div
                onClick={() => onVoirRoutines?.()}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px", borderRadius: 14, background: "linear-gradient(135deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04))", border: "1px solid rgba(255,255,255,0.18)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12)", cursor: "pointer" }}
              >
                <div style={{ width: 38, height: 38, borderRadius: 12, background: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Lock size={15} color={C.textDim} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontFamily: FONT_DISPLAY, fontSize: 13.5, color: C.text, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{prochaineRoutine.routine.nom}</div>
                  <div style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>
                    Prochaine · {prochaineRoutine.jour.charAt(0).toUpperCase() + prochaineRoutine.jour.slice(1)}
                  </div>
                </div>
                {isCoach ? (
                  <button
                    onClick={(e) => { e.stopPropagation(); onManageRoutines?.(); }}
                    style={{ background: "rgba(255,255,255,0.18)", border: "none", color: C.text, borderRadius: "50%", width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                  >
                    <Wrench size={12} />
                  </button>
                ) : (
                  <ChevronRight size={16} color={C.textDim} style={{ flexShrink: 0 }} />
                )}
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px", borderRadius: 14, background: "rgba(255,255,255,0.06)" }}>
                <div style={{ width: 38, height: 38, borderRadius: 12, background: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <RotateCcw size={17} color={C.textDim} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 12.5, color: C.textMuted, lineHeight: 1.35 }}>
                    {isCoach ? "Aucune routine prévue." : "Pas encore de routine pour toi. Ton coach ne t'a pas encore donné de routine."}
                  </div>
                </div>
                {isCoach && (
                  <button
                    onClick={() => onManageRoutines?.()}
                    style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 10, padding: "9px 14px", fontWeight: 700, fontSize: 12, flexShrink: 0 }}
                  >
                    Gérer
                  </button>
                )}
              </div>
            )}
            {routinesDuJour.length > 0 && !isCoach && toutesRoutines.length > routinesDuJour.length && (
              <button
                onClick={() => onVoirRoutines?.()}
                style={{ display: "flex", alignItems: "center", gap: 3, marginTop: 10, background: "transparent", border: "none", color: C.text, opacity: 0.85, fontWeight: 700, fontSize: 12, padding: 0 }}
              >
                Voir toutes mes routines <ChevronRight size={13} />
              </button>
            )}
          </Card>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Card style={{ padding: 14, cursor: "pointer", display: "flex", flexDirection: "column" }} onClick={() => setShowCalendrier(true)}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <Dumbbell size={14} color="#9DB8FF" />
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", letterSpacing: 0 }}>Séances</span>
              </div>
              <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
                <div style={{ fontSize: 52, color: C.text, fontWeight: 800, lineHeight: 1 }}><ChiffreAnime cle="accueil-seances" valeur={stats.seancesRealisees} /></div>
                <div style={{ fontSize: 13, color: C.textMuted, marginTop: 4, marginBottom: 10 }}>réalisées ce mois</div>
                {objectifSeancesSemaine > 0 && (
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: seancesCetteSemaine >= objectifSeancesSemaine ? C.green : seancesCetteSemaine === 0 ? C.red : "#F5C542", background: seancesCetteSemaine >= objectifSeancesSemaine ? C.greenSoft : seancesCetteSemaine === 0 ? C.redSoft : "rgba(245,197,66,0.12)", border: `1px solid ${seancesCetteSemaine >= objectifSeancesSemaine ? "rgba(58,214,160,0.35)" : seancesCetteSemaine === 0 ? "rgba(255,93,108,0.35)" : "rgba(245,197,66,0.35)"}`, borderRadius: 999, padding: "4px 12px" }}>
                    {seancesCetteSemaine}/{objectifSeancesSemaine} cette semaine
                  </div>
                )}
              </div>
            </Card>
            <Card style={{ padding: 14, cursor: "pointer" }} onClick={() => setTab("nutrition")}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <Flame size={14} color="#FF9F43" />
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", letterSpacing: 0 }}>Calories</span>
              </div>
              <div style={{ fontSize: 34, color: C.text, fontWeight: 800, lineHeight: 1.1 }}>
                <ChiffreAnime cle="accueil-calories" valeur={Math.round(caloriesConsommees)} /> <span style={{ fontSize: 14, color: C.textMuted, fontWeight: 600 }}>kcal</span>
              </div>
              <div style={{ fontSize: 11, color: C.textDim, marginBottom: 6 }}>
                {caloriesObjectif ? `sur ${Math.round(caloriesObjectif)} kcal` : "objectif non défini"}
              </div>
              {caloriesObjectif > 0 && (
                <div style={{ height: 8, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                  <div className={animAccueil.animer ? "cw-barre" : undefined} style={{ height: "100%", width: `${Math.min(100, (caloriesConsommees / caloriesObjectif) * 100)}%`, borderRadius: 999, background: "linear-gradient(90deg, #4C7DF0, #7FA0FF)" }} />
                </div>
              )}
              {streak > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 8 }}>
                  <Flame size={13} color={streakEnAttente ? C.textDim : C.amber} fill={streakEnAttente ? C.textDim : C.amber} />
                  <span style={{ fontSize: 11.5, color: streakEnAttente ? C.textDim : C.amber, fontWeight: 700 }}>
                    {streakEnAttente ? streak : `${streak} jour${streak > 1 ? "s" : ""} de suite`}
                  </span>
                </div>
              )}
            </Card>
          </div>
          <Card>
            <SectionLabel icon={Target}>Objectif de poids</SectionLabel>
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 44, color: C.text, fontWeight: 800, lineHeight: 1.05 }}>
                  <ChiffreAnime cle="accueil-poids" valeur={user.poidsActuel} /> <span style={{ fontSize: 18, color: C.textMuted, fontWeight: 700 }}>kg</span>
                </div>
                <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>Poids actuel</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 22, color: "#F5C542", fontWeight: 800 }}>
                  {user.poidsObjectif} kg
                </div>
                <div style={{ fontSize: 12, color: C.textMuted, marginTop: 2 }}>
                  {objectifAtteint ? "Objectif atteint 🎉" : `${poidsRestant} kg ${prise ? "à prendre" : "à perdre"}`}
                </div>
              </div>
            </div>
            <div style={{ height: 10, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
              <div className={animAccueil.animer ? "cw-barre" : undefined} style={{ height: "100%", width: `${Math.max(0, Math.min(100, progressPoids))}%`, borderRadius: 999, background: "linear-gradient(90deg, #4C7DF0, #F5C542)", transition: "width .4s ease" }} />
            </div>
          </Card>
          <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12 }}>
            <Card style={{ padding: 14, cursor: exerciceProgres ? "pointer" : "default" }} onClick={() => exerciceProgres && setShowProgresDetail(true)}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <Dumbbell size={14} color={C.blue} />
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", letterSpacing: 0 }}>Progrès</span>
              </div>
              {exerciceProgres ? (
                <div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 15, color: C.text, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{exerciceProgres.emoji} {exerciceProgres.nom}</div>
                  <div style={{ fontSize: 11, color: C.textDim }}>nouveau progrès</div>
                </div>
              ) : (
                <div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 15, color: C.textMuted, fontWeight: 700 }}>—</div>
                  <div style={{ fontSize: 11, color: C.textDim }}>continue comme ça</div>
                </div>
              )}
            </Card>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Card style={{ padding: 14, cursor: "pointer" }} onClick={() => setTab("bilans")}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                <TrendingUp size={14} color={C.blue} />
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", letterSpacing: 0 }}>Poids</span>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8 }}>
                <div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 22, color: C.text, fontWeight: 700, lineHeight: 1 }}>
                    {user.poidsActuel} <span style={{ fontSize: 12, color: C.textMuted, fontWeight: 400 }}>kg</span>
                  </div>
                  <div style={{ fontSize: 11, color: C.textDim, marginTop: 3 }}>Il y a 1 sem.</div>
                </div>
                {poidsEvol7j !== null && poidsEvol7j !== 0 && (
                  <div style={{
                    fontSize: 11, fontWeight: 700,
                    color: poidsTrendColor,
                    background: poidsTrendColor === C.green ? C.greenSoft : C.redSoft,
                    borderRadius: 8, padding: "3px 7px",
                    display: "flex", alignItems: "center", gap: 3, whiteSpace: "nowrap",
                  }}>
                    {poidsEvol7j < 0 ? "↓" : "↑"} {Math.abs(poidsEvol7j)} kg
                  </div>
                )}
              </div>
              {weightHistory && weightHistory.length >= 2 ? (
                <div style={{ height: 40 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={weightHistory} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="homeWgrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={C.blue} stopOpacity={0.4} />
                          <stop offset="100%" stopColor={C.blue} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <Area
                        type="monotone" dataKey="poids" stroke={C.blue} strokeWidth={2} fill="url(#homeWgrad)"
                        isAnimationActive={false}
                        dot={(props) => {
                          const { cx, cy, index } = props;
                          if (index !== weightHistory.length - 1) return <React.Fragment key={`d-${index}`} />;
                          return <circle key="lastdot" cx={cx} cy={cy} r={3.5} fill={C.blue} stroke={C.card} strokeWidth={2} />;
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ height: 40, display: "flex", alignItems: "center", fontSize: 11, color: C.textDim }}>Pas encore assez de données</div>
              )}
            </Card>
            <Card style={{ padding: 14, cursor: "pointer" }} onClick={() => setTab("seances")}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <Dumbbell size={14} color={C.blue} />
                <span style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", letterSpacing: 0 }}>Prochaine séance</span>
              </div>
              {customProgrammes && customProgrammes.length > 0 ? (
                <div>
                  <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 14, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {customProgrammes[0].nom}
                  </div>
                  <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 8 }}>{customProgrammes[0].muscle}</div>
                  <button
                    onClick={(e) => { e.stopPropagation(); onStart(customProgrammes[0]); }}
                    style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 999, padding: "6px 12px", display: "flex", alignItems: "center", gap: 5, fontWeight: 800, fontSize: 11.5 }}
                  >
                    <Play size={11} fill="#06171F" /> Démarrer
                  </button>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: C.textMuted }}>Aucune séance assignée</div>
              )}
            </Card>
          </div>
          <Card style={{ cursor: "pointer" }} onClick={() => setTab("nutrition")}>
            <SectionLabel icon={Apple}>Nutrition du jour</SectionLabel>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ position: "relative", width: 96, height: 96, flexShrink: 0 }}>
                <svg width="96" height="96" viewBox="0 0 96 96">
                  <circle cx="48" cy="48" r="40" fill="none" stroke={C.cardBorderLight} strokeWidth="9" />
                  <circle
                    cx="48" cy="48" r="40" fill="none" stroke={C.blue} strokeWidth="9"
                    strokeDasharray={bigRingCirc} strokeDashoffset={bigRingOffset}
                    strokeLinecap="round" transform="rotate(-90 48 48)"
                    className={animAccueil.animer ? "cw-anneau" : undefined} style={{ transition: "stroke-dashoffset .4s ease", "--circ": bigRingCirc }}
                  />
                </svg>
                <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 20, color: C.text, fontWeight: 700, lineHeight: 1 }}>
                    {caloriesObjectif ? caloriesRestantes : "—"}
                  </div>
                  <div style={{ fontSize: 10.5, color: C.textDim, marginTop: 2 }}>restantes</div>
                </div>
              </div>
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
                {macroBar("Protéines", nutritionTotals.prot, objectifsNutrition?.prot || 0, C.blue)}
                {macroBar("Glucides", nutritionTotals.gluc, objectifsNutrition?.gluc || 0, C.green)}
                {macroBar("Lipides", nutritionTotals.lip, objectifsNutrition?.lip || 0, C.amber)}
              </div>
            </div>
          </Card>
        </div>
      )}
      {mode === "seances" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <button
            onClick={() => setShowCalendrier(true)}
            style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.text, borderRadius: 12, padding: "12px", fontWeight: 700, fontSize: 13.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
          >
            <Flame size={15} color={C.blue} /> Voir mon calendrier de séances
          </button>
          {showPopupNonValidee && <PopupSeanceNonValidee onClose={() => setShowPopupNonValidee(false)} />}
          <div style={{ marginTop: 4 }}>
            {programmesJourFixe.length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <SectionLabel icon={Calendar} onBg>Semaine type</SectionLabel>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {JOURS_ORDRE.flatMap((jour) => {
                    // Plusieurs séances possibles le même jour (ex : muscu + course)
                    const progsDuJour = programmesJourFixe.filter((prog) => prog.jourFixe === jour);
                    return (progsDuJour.length ? progsDuJour : [null]).map((p, kIdx) => {
                    const estAujourdhui = jour === jourAujourdhui;
                    const estValide = p ? joursValidesCetteSemaine.has(`id:${p.id}`) : false;
                    const course = p && p.typeSeance === "course";
                    return (
                      <Card
                        key={`${jour}-${p ? p.id : kIdx}`}
                        style={{
                          display: "flex", alignItems: "center", gap: 14, padding: 16,
                          border: estValide ? `2px solid ${C.green}` : (estAujourdhui ? "2px solid #F5C542" : undefined),
                          boxShadow: estValide ? "inset 0 1px 0 rgba(255,255,255,0.07), 0 0 0 1px rgba(58,214,160,0.35), 0 10px 28px rgba(0,0,0,0.35)" : (estAujourdhui ? "inset 0 1px 0 rgba(255,255,255,0.07), 0 0 0 1px rgba(245,197,66,0.35), 0 10px 28px rgba(0,0,0,0.35)" : undefined),
                          userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none",
                        }}
                      >
                        <div style={{ width: 48, height: 48, borderRadius: 16, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                          background: estValide ? "rgba(58,214,160,0.2)" : (estAujourdhui ? "rgba(245,197,66,0.2)" : "rgba(255,255,255,0.06)"),
                          border: `1px solid ${estValide ? "rgba(58,214,160,0.5)" : (estAujourdhui ? "rgba(245,197,66,0.5)" : "rgba(255,255,255,0.08)")}` }}>
                          {estValide ? <Check size={24} color={C.green} strokeWidth={3} /> : p ? (course ? <Footprints size={22} color={estAujourdhui ? "#F5C542" : "#3AD6A0"} /> : <Dumbbell size={22} color={estAujourdhui ? "#F5C542" : "#9DB8FF"} />) : <Moon size={20} color={C.textDim} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                          <div style={{ fontSize: 12.5, fontWeight: 700, color: estValide ? C.green : (estAujourdhui ? "#F5C542" : C.textMuted), textTransform: "capitalize", letterSpacing: 0 }}>
                            {jour}{estAujourdhui && " · Aujourd'hui"}{estValide && " · Validé"}
                            {estValide && p && joursNonValidesCetteSemaine.has(`id:${p.id}`) && <EtiquetteNonValidee onClick={() => setShowPopupNonValidee(true)} />}
                          </div>
                          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 19, color: p ? C.text : C.textDim, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {p ? p.nom : "Repos"}
                          </div>
                          {p && course && (
                            <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}><PastillesCourse blocs={p.courseBlocs} /></div>
                          )}
                          {p && !course && (
                            <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}>
                              <span style={{ fontSize: 12, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "3px 9px" }}>{p.exercices.length} exercices</span>
                              <span style={{ fontSize: 12, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "3px 9px" }}>{p.exercices.reduce((sum, ex) => sum + (ex.sets || 0), 0)} séries</span>
                            </div>
                          )}
                        </div>
                        {p && (
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 6, flexShrink: 0 }}>
                            <button onClick={() => onStart(p)} style={{ background: C.blue, border: "none", color: "#FFFFFF", borderRadius: 999, padding: "11px 18px", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontWeight: 800, fontSize: 14, boxShadow: "0 4px 14px rgba(76,125,240,0.5)" }}>
                              <Play size={13} fill="#FFFFFF" /> {course ? "Voir" : "Démarrer"}
                            </button>
                            {peutCreer && (
                              <button onClick={(e) => { e.stopPropagation(); setEditingProgramme(p); setShowSeanceForm(true); }} style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.blue, borderRadius: 8, padding: "6px 10px", fontSize: 11 }}>Modifier</button>
                            )}
                          </div>
                        )}
                      </Card>
                    );
                    });
                  })}
                </div>
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <SectionLabel icon={Dumbbell} onBg>{programmesJourFixe.length > 0 ? "Séances sans jour fixe" : "Mes séances"}</SectionLabel>
              {programmesCycle.length > 0 && <span style={{ fontSize: 13, fontWeight: 800, color: nbLibresFaites === programmesCycle.length ? C.green : C.textMuted, marginBottom: 10, whiteSpace: "nowrap" }}>{nbLibresFaites}/{programmesCycle.length} cette semaine</span>}
            </div>
            {programmesCycle.length > 0 && <div style={{ fontSize: 13, color: C.textMuted, textAlign: "left", margin: "-4px 0 12px" }}>Fais-les les jours que tu veux.</div>}
            {peutCreer && (
              <button onClick={() => setShowSeanceForm(true)} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 10 }}>
                <Plus size={16} /> Créer une séance
              </button>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {programmesCycle.length === 0 ? (
                <Card><EtatVide icone={Dumbbell} texte={programmesJourFixe.length > 0 ? "Aucune autre séance" : peutCreer ? "Crée ta première séance avec le bouton ci-dessus" : "Ton coach ne t'a pas encore assigné de séance"} /></Card>
              ) : programmesCycle.map((p, pIdx) => {
                const faite = joursValidesCetteSemaine.has(`id:${p.id}`);
                const course = p.typeSeance === "course";
                const pastille = { fontSize: 12, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "3px 9px" };
                return (
                <Card
                  key={p.id}
                  ref={(el) => { progCardRefs.current[pIdx] = el; }}
                  style={{
                    display: "flex", alignItems: "center", gap: 12, padding: 16,
                    opacity: draggedProgIdx === pIdx ? 0.4 : 1,
                    border: dragOverProgIdx === pIdx && draggedProgIdx !== pIdx ? `2px dashed ${C.blue}` : faite ? `2px solid ${C.green}` : undefined,
                    userSelect: peutCreer ? "none" : "auto",
                    WebkitUserSelect: peutCreer ? "none" : "auto",
                    WebkitTouchCallout: peutCreer ? "none" : "default",
                  }}
                >
                  {peutCreer && (
                    <div
                      onMouseDown={() => setDraggedProgIdx(pIdx)}
                      onTouchStart={() => setDraggedProgIdx(pIdx)}
                      style={{
                        color: C.textDim, fontSize: 20, lineHeight: 1, padding: "6px 2px", cursor: "grab", touchAction: "none",
                        userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none",
                      }}
                    >
                      ⠿
                    </div>
                  )}
                  <div style={{ width: 48, height: 48, borderRadius: 16, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                    background: faite ? "rgba(58,214,160,0.2)" : "rgba(255,255,255,0.06)", border: `1px solid ${faite ? "rgba(58,214,160,0.5)" : "rgba(255,255,255,0.08)"}` }}>
                    {faite ? <Check size={24} color={C.green} strokeWidth={3} /> : course ? <Footprints size={22} color="#3AD6A0" /> : <Dumbbell size={22} color="#9DB8FF" />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: faite ? C.green : C.textMuted }}>
                      {faite ? "Faite cette semaine" : `Séance ${pIdx + 1}`}
                      {faite && joursNonValidesCetteSemaine.has(`id:${p.id}`) && <EtiquetteNonValidee onClick={() => setShowPopupNonValidee(true)} />}
                    </div>
                    <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 19, color: C.text, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.nom}</div>
                    <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}>
                      {course ? <PastillesCourse blocs={p.courseBlocs} /> : <>
                        <span style={pastille}>{p.exercices.length} exercices</span>
                        <span style={pastille}>{p.exercices.reduce((sum, ex) => sum + (ex.sets || 0), 0)} séries</span>
                      </>}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: 6, flexShrink: 0 }}>
                    <button onClick={() => onStart(p)} style={{ background: C.blue, border: "none", color: "#FFFFFF", borderRadius: 999, padding: "11px 18px", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontWeight: 800, fontSize: 14, boxShadow: "0 4px 14px rgba(76,125,240,0.5)" }}>
                      <Play size={13} fill="#FFFFFF" /> {course ? "Voir" : "Démarrer"}
                    </button>
                    {peutCreer && (
                      <button onClick={() => { setEditingProgramme(p); setShowSeanceForm(true); }} style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.blue, borderRadius: 8, padding: "6px 10px", fontSize: 11 }}>Modifier</button>
                    )}
                  </div>
                </Card>
                );
              })}
            </div>
          </div>
          {showSeanceForm && (
            <SeanceForm
              clientId={profilId}
              coachId={profilId}
              coachIdBibliotheque={coachIdBibliotheque}
              editingProgramme={editingProgramme}
              onClose={() => { setShowSeanceForm(false); setEditingProgramme(null); }}
              onCreated={onSeanceCreated}
              fireToast={fireToast}
            />
          )}
        </div>
      )}
      {showBadgeDetail && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={() => setShowBadgeDetail(false)}>
          <Card style={{ width: "100%", maxWidth: 380, maxHeight: "80vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <SectionLabel icon={Award}>Ton palier du mois</SectionLabel>
            <div style={{ textAlign: "center", margin: "8px 0 20px" }}>
              <div style={{ display: "flex", justifyContent: "center" }}><MedalBadge color={tierInfo.color} size={64} /></div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 30, color: tierInfo.color, fontWeight: 700 }}>{Math.round(badgeScore)}%</div>
              <div style={{ fontSize: 12, color: C.textMuted }}>
                Palier {tierInfo.label}
                {badgeTierKey !== "or" && ` · ${Math.round(badgeTierKey === "bronze" ? 40 - badgeScore : 75 - badgeScore)}% pour passer ${badgeTierKey === "bronze" ? "Argent" : "Or"}`}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                  <span style={{ color: C.text, fontWeight: 700 }}><Target size={14} color="#F5C542" style={ICONE_LIGNE} />Objectif de poids</span>
                  <span style={{ fontFamily: FONT_MONO, color: C.textMuted }}>{scorePoids}/25</span>
                </div>
                <ProgressBar value={scorePoids} max={25} color={C.amber} height={6} />
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>Rapproche-toi vraiment de ton objectif de poids — les derniers pourcents comptent le plus.</div>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                  <span style={{ color: C.text, fontWeight: 700 }}><Flame size={14} color="#FF9F43" style={ICONE_LIGNE} />Séances du mois</span>
                  <span style={{ fontFamily: FONT_MONO, color: C.textMuted }}>{scoreSeances}/25</span>
                </div>
                <ProgressBar value={scoreSeances} max={25} color={C.blue} height={6} />
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>Termine toutes tes séances prévues ce mois-ci.</div>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                  <span style={{ color: C.text, fontWeight: 700 }}><Apple size={14} color="#3AD6A0" style={ICONE_LIGNE} />Régularité nutrition</span>
                  <span style={{ fontFamily: FONT_MONO, color: C.textMuted }}>{scoreNutrition}/25</span>
                </div>
                <ProgressBar value={scoreNutrition} max={25} color={C.green} height={6} />
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>Renseigne tes repas plusieurs jours de suite (jusqu'à 10 jours pour le max).</div>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                  <span style={{ color: C.text, fontWeight: 700 }}><Dumbbell size={14} color="#9DB8FF" style={ICONE_LIGNE} />Progression en charge</span>
                  <span style={{ fontFamily: FONT_MONO, color: C.textMuted }}>{scoreCharge}/25</span>
                </div>
                <ProgressBar value={scoreCharge} max={25} color={C.red} height={6} />
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>+0,5 point à chaque exercice où tu progresses (poids ou répétitions).</div>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                  <span style={{ color: C.text, fontWeight: 700 }}><ShoppingCart size={14} color="#8CBEFF" style={ICONE_LIGNE} />Liste de courses (bonus)</span>
                  <span style={{ fontFamily: FONT_MONO, color: C.textMuted }}>{String(pointsCourses).replace(".", ",")}/{COURSES_POINTS_MAX}</span>
                </div>
                <ProgressBar value={pointsCourses} max={COURSES_POINTS_MAX} color={C.amber} height={6} />
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>+0,5 point par article coché dans ta liste de courses ce mois-ci.</div>
              </div>
            </div>
            <button onClick={() => setShowBadgeDetail(false)} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14, marginTop: 18 }}>Fermer</button>
          </Card>
        </div>
      )}
      {showProgresDetail && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={() => setShowProgresDetail(false)}>
          <Card style={{ width: "100%", maxWidth: 380, maxHeight: "80vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <SectionLabel icon={Dumbbell}>Tes progrès récents</SectionLabel>
            {tousLesProgres.length === 0 ? (
              <div style={{ color: C.textMuted, fontSize: 13, textAlign: "center", padding: 20 }}>Aucun progrès détecté récemment</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {tousLesProgres.map((p, i) => (
                  <div key={i} style={{ background: C.surface, borderRadius: 10, padding: 12 }}>
                    <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 12, color: C.text, marginBottom: 4 }}>{p.nom}</div>
                    <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 8 }}>
                      {p.poidsAugmente && p.repsAugmente ? "Progrès en poids et répétitions" : p.poidsAugmente ? "Progrès en poids" : "Progrès en répétitions"}
                    </div>
                    <div style={{ display: "flex", gap: 10 }}>
                      <div style={{ flex: 1, background: C.card, borderRadius: 8, padding: 8, textAlign: "center" }}>
                        <div style={{ fontSize: 10.5, color: C.textMuted, marginBottom: 2 }}>Avant</div>
                        <div style={{ fontFamily: FONT_MONO, fontSize: 14, color: C.text }}>{p.avant.poids}kg × {p.avant.reps}</div>
                      </div>
                      <div style={{ flex: 1, background: C.blueSoft, border: `1px solid ${C.blue}`, borderRadius: 8, padding: 8, textAlign: "center" }}>
                        <div style={{ fontSize: 10.5, color: C.blue, marginBottom: 2 }}>Maintenant</div>
                        <div style={{ fontFamily: FONT_MONO, fontSize: 14, color: C.text, fontWeight: 700 }}>{p.dernier.poids}kg × {p.dernier.reps}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => setShowProgresDetail(false)} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14, marginTop: 16 }}>Fermer</button>
          </Card>
        </div>
      )}
      {showCalendrier && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={() => setShowCalendrier(false)}>
          <Card style={{ width: "100%", maxWidth: 380, maxHeight: "80vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <SectionLabel icon={Flame}>Séances du mois</SectionLabel>
            <CalendrierSeances recentSeances={recentSeances} />
            <button onClick={() => setShowCalendrier(false)} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14, marginTop: 16 }}>Fermer</button>
          </Card>
        </div>
      )}
    </div>
  );
}
