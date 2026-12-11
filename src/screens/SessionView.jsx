import { Flame, RotateCcw, Send, Timer, Zap, Trophy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "../components/ui";
import { playBeep, unlockAudio } from "../lib/audio";
import { fmtTime, isoLocal } from "../lib/dates";
import { seriesDepuisLogs, supprimerBrouillonSeance, synchroniserBrouillonSeance } from "../lib/seances";
import { C, FONT_DISPLAY, FONT_MONO } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { ExerciceCard } from "./ExerciceCard";
import { RestScreen } from "./RestScreen";
import { ICONE_LIGNE } from "../lib/styles";

export function SessionView({ programme, history, setHistory, onFinish, onCancel, fireToast, onSessionComplete, profilId, coachId, onSaveNotePerso }) {
  const [seconds, setSeconds] = useState(0);
  const [saveStatus, setSaveStatus] = useState("pending"); // "pending" | "ok" | "error"
  // Verrou anti double-envoi : un double-tap sur "Terminer" avant le prochain rendu pouvait
  // déclencher deux sauvegardes en parallèle et laisser une séance fantôme en base.
  const dejaEnvoyeRef = useRef(false);
  const sessionKey = programme.id || programme.nom;
  const startTimeKey = `session_start_${sessionKey}`;
  const logsKey = `session_logs_${sessionKey}`;
  const restKey = `session_rest_${sessionKey}`;
  const liveKey = `session_live_${sessionKey}`; // { id, date } du brouillon envoyé au coach

  // Sécurité : si une séance a été abandonnée (app fermée sans appuyer sur "Terminer"),
  // son chrono restait figé dans le localStorage. En relançant le même programme plus
  // tard, on reprenait ce vieux départ et on obtenait des durées absurdes (ex: plusieurs
  // jours). Au-delà d'un délai qu'aucune vraie séance ne dépasse, on repart de zéro.
  const SEANCE_ABANDON_MAX_MS = 6 * 60 * 60 * 1000; // 6h
  const staleStart = localStorage.getItem(startTimeKey);
  if (staleStart && Date.now() - parseInt(staleStart, 10) > SEANCE_ABANDON_MAX_MS) {
    localStorage.removeItem(startTimeKey);
    localStorage.removeItem(logsKey);
    localStorage.removeItem(restKey);
    localStorage.removeItem(`session_live_${sessionKey}`); // l'ancienne séance reste chez le coach
  }

  const [logs, setLogs] = useState(() => {
    const saved = localStorage.getItem(logsKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // s'assure que tous les exercices du programme ont bien une entrée (au cas où le programme a changé)
        const base = Object.fromEntries(programme.exercices.map((e) => [e.id, { sets: [], video: null }]));
        return { ...base, ...parsed };
      } catch { /* ignore */ }
    }
    return Object.fromEntries(programme.exercices.map((e) => [e.id, { sets: [], video: null }]));
  });

  const [rest, setRest] = useState(() => {
    const saved = localStorage.getItem(restKey);
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      if (parsed.termine) return { ...parsed, left: 0 };
      const left = parsed.total - Math.floor((Date.now() - parsed.startedAt) / 1000);
      if (left <= 0) return { ...parsed, left: 0, termine: true };
      return { ...parsed, left };
    } catch {
      return null;
    }
  });
  const [finished, setFinished] = useState(false);
  const [confirmerReset, setConfirmerReset] = useState(false);
  const [autoEnvoyee, setAutoEnvoyee] = useState(false);

  // Persiste la progression à chaque changement : permet de quitter puis revenir sans rien perdre
  useEffect(() => {
    localStorage.setItem(logsKey, JSON.stringify(logs));
  }, [logs, logsKey]);

  useEffect(() => {
    let start = localStorage.getItem(startTimeKey);
    if (!start) {
      start = Date.now().toString();
      localStorage.setItem(startTimeKey, start);
    }
    const startTime = parseInt(start);
    const tick = () => setSeconds(Math.floor((Date.now() - startTime) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Suivi côté serveur de la séance en cours : permet d'envoyer un rappel push à 3h
  // même si l'app est totalement fermée (le timer JS ci-dessus ne peut pas tourner
  // dans ce cas). Un cron externe (api/check-long-sessions.js) lit cette table.
  useEffect(() => {
    if (!profilId) return;
    const start = localStorage.getItem(startTimeKey);
    const demarreeA = start ? new Date(parseInt(start, 10)).toISOString() : new Date().toISOString();
    supabase
      .from("seances_en_cours")
      .upsert(
        { profil_id: profilId, coach_id: coachId || null, programme_nom: programme.nom, demarree_a: demarreeA, alerte_envoyee: false },
        { onConflict: "profil_id" }
      )
      .then(({ error }) => {
        if (error) { console.error("Erreur suivi séance en cours:", error); return; }
        // Nouvelle séance (rien de rempli) : on repart d'une progression vide, sans lien avec
        // une éventuelle séance auto-enregistrée précédente. Séance reprise : on garde tout.
        const aucuneSerie = Object.values(logs).every((l) => !l?.sets?.length);
        const maj = aucuneSerie
          ? { progression: null, derniere_maj: new Date().toISOString(), seance_auto_id: null, finalisee_a: null }
          : { derniere_maj: new Date().toISOString() };
        supabase.from("seances_en_cours").update(maj).eq("profil_id", profilId)
          .then(({ error: e2 }) => { if (e2) console.error("Suivi séance (colonnes progression absentes ?) :", e2.message); });
      });
  }, [profilId]);

  // Enregistrement au fil de la séance : chaque série remplie est recopiée côté serveur
  // (seances_en_cours.progression). Si le client oublie de valider, le serveur transforme
  // cette progression en séance pour le coach après 1h sans activité (api/_lib/seances-auto.js).
  const secondsRef = useRef(0);
  secondsRef.current = seconds;
  useEffect(() => {
    if (!profilId) return;
    const series = [];
    for (const ex of programme.exercices) {
      const log = logs[ex.id];
      if (!log || !log.sets?.length) continue;
      log.sets.forEach((set, idx) => {
        series.push({
          exercice_nom: ex.nom,
          poids: Number.isFinite(Number(set.poids)) ? Number(set.poids) : 0,
          reps: Number.isFinite(Number(set.reps)) ? Number(set.reps) : 0,
          rpe: set.rpe === "" || set.rpe == null || Number.isNaN(Number(set.rpe)) ? null : String(set.rpe),
          tempo: set.tempo || "",
          video_url: typeof log.video === "string" && /^https?:/.test(log.video) ? log.video : null,
          numero_serie: idx + 1,
        });
      });
    }
    if (series.length === 0) return;
    const t = setTimeout(() => {
      supabase
        .from("seances_en_cours")
        .update({
          progression: { programme_id: programme.id || null, nom_programme: programme.nom, duree_secondes: secondsRef.current, series },
          derniere_maj: new Date().toISOString(),
        })
        .eq("profil_id", profilId)
        .then(({ error }) => { if (error) console.error("Sauvegarde progression séance :", error.message); });
    }, 1200);
    return () => clearTimeout(t);
  }, [logs, profilId]);

  // Envoi en direct au coach (voir synchroniserBrouillonSeance) : 1,5 s après chaque série,
  // et immédiatement quand l'app passe en arrière-plan ou se ferme.
  const liveChainRef = useRef(Promise.resolve());
  const liveTimerRef = useRef(null);
  const stopLiveRef = useRef(false);
  const logsRef = useRef(logs);
  logsRef.current = logs;
  const lireLive = () => { try { return JSON.parse(localStorage.getItem(liveKey) || "null"); } catch { return null; } };
  const ecrireBrouillon = () => {
    if (!profilId || stopLiveRef.current) return liveChainRef.current;
    liveChainRef.current = liveChainRef.current.then(async () => {
      if (stopLiveRef.current) return;
      try {
        const live = lireLive();
        const start = parseInt(localStorage.getItem(startTimeKey) || String(Date.now()), 10);
        const dateIso = live?.date || isoLocal(start);
        const maj = await synchroniserBrouillonSeance({ profilId, programme, logs: logsRef.current, seconds: secondsRef.current, dateIso, live });
        if (maj?.id) localStorage.setItem(liveKey, JSON.stringify(maj));
      } catch (err) {
        console.error("Envoi en direct de la séance :", err?.message || err);
      }
    });
    return liveChainRef.current;
  };
  useEffect(() => {
    if (!profilId || stopLiveRef.current) return;
    if (seriesDepuisLogs(programme, logs).length === 0) return;
    clearTimeout(liveTimerRef.current);
    liveTimerRef.current = setTimeout(ecrireBrouillon, 1500);
    return () => clearTimeout(liveTimerRef.current);
  }, [logs, profilId]);
  useEffect(() => {
    const flush = () => {
      if (!liveTimerRef.current) return;
      clearTimeout(liveTimerRef.current);
      liveTimerRef.current = null;
      if (seriesDepuisLogs(programme, logsRef.current).length > 0) ecrireBrouillon();
    };
    const onVis = () => { if (document.hidden) flush(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", flush); };
  }, [profilId]);
  // Avant l'envoi final : on arrête les écritures en direct et on attend la dernière,
  // pour que saveSession supprime bien le brouillon au lieu de le doubler.
  const brouillonFinalRef = useRef(null);
  const arreterEnvoiDirect = async () => {
    stopLiveRef.current = true;
    clearTimeout(liveTimerRef.current);
    try { await liveChainRef.current; } catch { /* ignoré */ }
    // La séance finale réutilise ce brouillon (aucune nouvelle ligne créée)
    brouillonFinalRef.current = lireLive();
  };

  // Chrono de repos basé sur une horloge réelle (timestamp) : reste juste même si l'écran
  // s'éteint ou que l'app passe en arrière-plan, contrairement à un simple compteur.
  const declencherAlerteFinRepos = () => {
    playBeep();
    if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400, 150, 400]);
    if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
      try {
        new Notification("Temps de repos terminé ⏱️", { body: "Reviens sur l'app pour continuer ta séance !", icon: "/pwa-192x192.png", requireInteraction: true });
      } catch (err) {
        console.error("Erreur notification locale:", err);
      }
    }
  };

  useEffect(() => {
    if (!rest || rest.termine) return;
    const tick = () => {
      const left = rest.total - Math.floor((Date.now() - rest.startedAt) / 1000);
      if (left <= 0) {
        declencherAlerteFinRepos();
        const termine = { ...rest, left: 0, termine: true };
        localStorage.setItem(restKey, JSON.stringify(termine));
        setRest(termine);
        return;
      }
      setRest((r) => (r ? { ...r, left } : r));
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [rest?.startedAt, rest?.termine, rest?.total]);

  // Si l'utilisateur revient sur l'app alors que le repos est déjà fini (il était ailleurs),
  // on relance l'alerte pour être sûr qu'il ne la manque pas.
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden && rest?.termine) {
        declencherAlerteFinRepos();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [rest?.termine]);

  // +15 s / -15 s pendant le repos : on change la durée totale (le départ reste le même).
  // Jamais en dessous d'1 s restante : pour finir le repos, il y a le bouton dédié.
  const ajusterRepos = (delta) => {
    setRest((r) => {
      if (!r || r.termine) return r;
      const ecoule = Math.floor((Date.now() - r.startedAt) / 1000);
      const total = Math.max(ecoule + 1, r.total + delta);
      const maj = { ...r, total, left: total - ecoule };
      localStorage.setItem(restKey, JSON.stringify(maj));
      return maj;
    });
  };

  const reinitialiser = () => {
    setConfirmerReset(false);
    stopLiveRef.current = true;
    clearTimeout(liveTimerRef.current);
    liveChainRef.current.then(() => nettoyerStockageSession({ supprimerBrouillon: true }));
    onCancel();
  };

  const arreterAlerteRepos = () => {
    localStorage.removeItem(restKey);
    setRest(null);
  };

  useEffect(() => {
    if (rest?.termine) declencherAlerteFinRepos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalSets = Object.values(logs).reduce((a, l) => a + l.sets.length, 0);
  // Progression de la séance (séries effectives, hors échauffement) et exercice en cours
  const seriesFaitesEx = (ex) => {
    const n = logs[ex.id]?.sets?.length || 0;
    return ex.type === "cardio" ? Math.min(1, n) : Math.min(ex.sets || 0, Math.max(0, n - (ex.echauffement || 0)));
  };
  const seriesPrevues = programme.exercices.reduce((a, ex) => a + (ex.type === "cardio" ? 1 : ex.sets || 0), 0);
  const seriesFaites = programme.exercices.reduce((a, ex) => a + seriesFaitesEx(ex), 0);
  const exerciceActuelId = (programme.exercices.find((ex) => seriesFaitesEx(ex) < (ex.type === "cardio" ? 1 : ex.sets || 0)) || {}).id;

  const validateSet = (ex, set, estEchauffement) => {
    unlockAudio();
    let setNumber = 1;
    setLogs((prev) => {
      // Numéro de la série EFFECTIVE : les séries d'échauffement (rangées en premier) ne comptent pas
      setNumber = Math.max(1, (prev[ex.id]?.sets?.length || 0) + 1 - (ex.echauffement || 0));
      return {
        ...prev,
        [ex.id]: { ...prev[ex.id], sets: [...(prev[ex.id]?.sets || []), set] },
      };
    });

    // Une série d'échauffement ne déclenche jamais le temps de repos — signalé
    // explicitement par le bouton utilisé (fiable, ne dépend pas d'un comptage).
    if (estEchauffement) return;

    // Dans un superset, on n'active le repos que quand TOUS les exercices du groupe VISIBLEMENT
    // regroupés (adjacents dans la liste) ont fait cette même série — jamais un exercice
    // "orphelin" ailleurs dans la séance qui partagerait la même valeur par erreur.
    try {
      if (ex.groupeSuperset && programme?.exercices) {
        const idx = programme.exercices.findIndex((e) => e.id === ex.id);
        const partenaires = [];
        for (let j = idx - 1; j >= 0 && programme.exercices[j]?.groupeSuperset === ex.groupeSuperset; j--) partenaires.push(programme.exercices[j]);
        for (let j = idx + 1; j < programme.exercices.length && programme.exercices[j]?.groupeSuperset === ex.groupeSuperset; j++) partenaires.push(programme.exercices[j]);
        const unPartenaireEnRetard = partenaires.some((p) => (logs[p.id]?.sets.length || 0) - (p.echauffement || 0) < setNumber);
        if (unPartenaireEnRetard) return;
      }
    } catch (err) {
      console.error("Erreur vérification superset (repos activé quand même):", err);
    }

    const nouveauRest = { total: ex.rest, startedAt: Date.now(), left: ex.rest, exId: ex.id, setNumber, poids: set.poids, reps: set.reps };
    localStorage.setItem(restKey, JSON.stringify(nouveauRest));
    setRest(nouveauRest);
  };

  const updateLastSet = (exId, poids, reps) => {
    setLogs((prev) => {
      const sets = [...prev[exId].sets];
      if (sets.length === 0) return prev;
      sets[sets.length - 1] = { ...sets[sets.length - 1], poids: parseFloat(poids) || sets[sets.length - 1].poids, reps: parseInt(reps) || sets[sets.length - 1].reps };
      return { ...prev, [exId]: { ...prev[exId], sets } };
    });
  };

  const nettoyerStockageSession = ({ supprimerBrouillon = false } = {}) => {
    if (supprimerBrouillon) {
      const live = lireLive();
      if (live?.id) supprimerBrouillonSeance(live.id).catch((err) => console.error("Réinitialiser : brouillon non supprimé :", err?.message || err));
    }
    localStorage.removeItem(liveKey);
    localStorage.removeItem(startTimeKey);
    localStorage.removeItem(logsKey);
    localStorage.removeItem(restKey);
    if (profilId) {
      supabase.from("seances_en_cours").delete().eq("profil_id", profilId).then(({ error }) => {
        if (error) console.error("Erreur nettoyage séance en cours (serveur):", error);
      });
    }
  };

  // Auto-envoi à 3h de séance en cours : plutôt que de compter sur une notification que le
  // client doit remarquer et suivre, on clôture et on envoie automatiquement ce qui a été
  // fait. S'il n'y a rien eu de loggé (aucune série validée), il n'y a rien à envoyer — on
  // referme simplement la séance fantôme sans créer d'entrée vide côté coach.
  useEffect(() => {
    const SEUIL_AUTO_ENVOI_SECONDES = 3 * 60 * 60; // 3h
    if (seconds < SEUIL_AUTO_ENVOI_SECONDES) return;
    if (dejaEnvoyeRef.current) return;
    dejaEnvoyeRef.current = true;
    (async () => {
      await arreterEnvoiDirect();
      nettoyerStockageSession();
      if (totalSets === 0) {
        onFinish?.();
        return;
      }
      setAutoEnvoyee(true);
      setFinished(true);
      setSaveStatus("pending");
      const ok = await onSessionComplete?.({ programme, logs, seconds, brouillon: brouillonFinalRef.current });
      setSaveStatus(ok ? "ok" : "error");
    })();
  }, [seconds]);

  const attachVideo = (ex, url) => {
    setLogs((prev) => ({ ...prev, [ex.id]: { ...prev[ex.id], video: url } }));
    fireToast("Vidéo attachée à " + ex.nom);
  };

  const recapStats = useMemo(() => {
    const nbExercices = Object.values(logs).filter((l) => l.sets.length > 0).length;
    let recordsBattus = 0;
    for (const ex of programme.exercices) {
      const log = logs[ex.id];
      if (!log || log.sets.length === 0) continue;
      const maxAujourdhui = Math.max(...log.sets.map((s) => Number(s.poids) || 0));
      const histo = history[`${programme.nom}::${ex.nom}`];
      if (histo && histo.sets && histo.sets.length > 0) {
        const maxHistorique = Math.max(...histo.sets.map((s) => Number(s.poids) || 0));
        if (maxAujourdhui > maxHistorique) recordsBattus++;
      }
    }
    return { nbExercices, recordsBattus };
  }, [logs, programme, history]);

  if (finished) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", gap: 16, textAlign: "center" }}>
        <div style={{ width: 72, height: 72, borderRadius: "50%", background: saveStatus === "error" ? C.redSoft : C.greenSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Send size={30} color={saveStatus === "error" ? C.red : C.green} />
        </div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 22, color: C.textOnBg }}>
          {saveStatus === "error" ? "Échec de l'envoi" : saveStatus === "pending" ? "Envoi en cours..." : autoEnvoyee ? "Séance envoyée automatiquement" : "Séance envoyée à ton coach"}
        </div>
        {autoEnvoyee && saveStatus === "ok" && (
          <div style={{ fontSize: 12, color: C.amber, marginTop: -8 }}>Envoyée après 3h sans clôture manuelle</div>
        )}
        <div style={{ fontSize: 13, color: C.textOnBgMuted, maxWidth: 280 }}>{programme.nom}</div>

        {saveStatus === "error" && (
          <div style={{ background: C.redSoft, border: `1px solid ${C.red}`, borderRadius: 12, padding: "12px 16px", maxWidth: 300, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: 12.5, color: C.red, fontWeight: 600 }}>
              Ta séance n'a pas pu être envoyée à ton coach — vérifie ta connexion et réessaie.
            </div>
            <button
              onClick={async () => {
                setSaveStatus("pending");
                const ok = await onSessionComplete?.({ programme, logs, seconds, brouillon: brouillonFinalRef.current });
                setSaveStatus(ok ? "ok" : "error");
              }}
              style={{ background: C.red, border: "none", color: "#FFFFFF", borderRadius: 10, padding: "9px", fontWeight: 700, fontSize: 13 }}
            >
              Réessayer l'envoi
            </button>
          </div>
        )}

        <Card style={{ width: "100%", maxWidth: 320 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 24, color: C.text, fontWeight: 700 }}>{fmtTime(seconds)}</div>
              <div style={{ fontSize: 11, color: C.textMuted, fontWeight: 600 }}>Durée</div>
            </div>
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 24, color: C.text, fontWeight: 700 }}>{recapStats.nbExercices}</div>
              <div style={{ fontSize: 11, color: C.textMuted, fontWeight: 600 }}>Exercices</div>
            </div>
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 24, color: C.text, fontWeight: 700 }}>{totalSets}</div>
              <div style={{ fontSize: 11, color: C.textMuted, fontWeight: 600 }}>Séries</div>
            </div>
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 24, color: recapStats.recordsBattus > 0 ? C.amber : C.text, fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                {recapStats.recordsBattus > 0 && <Trophy size={18} color="#F5B833" style={ICONE_LIGNE} />}{recapStats.recordsBattus}
              </div>
              <div style={{ fontSize: 11, color: C.textMuted, fontWeight: 600 }}>Records battus</div>
            </div>
          </div>
        </Card>

        {recapStats.recordsBattus > 0 && (
          <div style={{ fontSize: 12.5, color: C.amber, fontWeight: 700, maxWidth: 280 }}>
            🎉 Bravo, tu as progressé sur {recapStats.recordsBattus} exercice{recapStats.recordsBattus > 1 ? "s" : ""} par rapport à la dernière fois !
          </div>
        )}

        {saveStatus === "pending" ? (
          // Le bouton de retour n'apparaît qu'une fois l'envoi réellement terminé (succès
          // ou échec) : s'il était affiché tout de suite, le client pourrait quitter l'écran
          // avant que la séance ait fini d'être enregistrée côté serveur.
          <div style={{ fontSize: 12.5, color: C.textOnBgMuted, fontWeight: 600 }}>
            Envoi de la séance en cours, un instant...
          </div>
        ) : (
          <button
            onClick={onFinish}
            style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 999, padding: "12px 24px", fontWeight: 800 }}
          >
            Retour à mes séances
          </button>
        )}
      </div>
    );
  }

  if (rest) {
    return (
      <RestScreen
        rest={rest}
        programme={programme}
        history={history}
        onSkip={arreterAlerteRepos}
        onAjuster={ajusterRepos}
        onUpdateSet={(poids, reps) => updateLastSet(rest.exId, poids, reps)}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Confirmation dans l'app (le confirm() du navigateur ne s'affiche pas partout) */}
      {confirmerReset && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 190, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setConfirmerReset(false)}>
          <Card style={{ width: "100%", maxWidth: 340, padding: 20, textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ width: 48, height: 48, borderRadius: 14, background: "rgba(255,93,108,0.12)", border: "1px solid rgba(255,93,108,0.35)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
              <RotateCcw size={22} color={C.red} />
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, color: C.text }}>Réinitialiser la séance ?</div>
            <div style={{ fontSize: 13.5, color: C.textMuted, marginTop: 6, lineHeight: 1.45 }}>
              Les {totalSets} série{totalSets > 1 ? "s" : ""} déjà validée{totalSets > 1 ? "s" : ""} seront effacée{totalSets > 1 ? "s" : ""}.
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button onClick={() => setConfirmerReset(false)} style={{ flex: 1, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, borderRadius: 14, padding: "12px", fontWeight: 700, fontSize: 14.5 }}>
                Annuler
              </button>
              <button onClick={reinitialiser} style={{ flex: 1, background: C.red, border: "none", color: "#FFFFFF", borderRadius: 14, padding: "12px", fontWeight: 800, fontSize: 14.5 }}>
                Réinitialiser
              </button>
            </div>
          </Card>
        </div>
      )}
      <div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: C.textOnBg }}>{programme.nom}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 4 }}>
          <span style={{ fontSize: 12.5, color: C.textOnBgMuted }}>{programme.muscle}</span>
          <span style={{ fontSize: 12.5, fontWeight: 800, color: seriesPrevues && seriesFaites >= seriesPrevues ? C.green : C.text }}><span style={{ fontVariantNumeric: "tabular-nums" }}>{seriesFaites}/{seriesPrevues}</span> séries</span>
        </div>
        <div style={{ height: 6, borderRadius: 99, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginTop: 8 }}>
          <div style={{ height: "100%", width: `${seriesPrevues ? Math.min(100, (seriesFaites / seriesPrevues) * 100) : 0}%`, borderRadius: 99, background: seriesPrevues && seriesFaites >= seriesPrevues ? C.green : "linear-gradient(90deg, #4C7DF0, #7FA0FF)", transition: "width .5s cubic-bezier(.2,.8,.2,1)" }} />
        </div>
      </div>

      {programme.echauffementGeneral && (
        <div style={{ background: C.amberSoft, border: `1px solid ${C.amber}`, borderRadius: 12, padding: "10px 12px", display: "flex", gap: 8, alignItems: "flex-start" }}>
          <Flame size={15} color={C.amber} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.amber, textTransform: "none", letterSpacing: 0, marginBottom: 2 }}>Échauffement</div>
            <div style={{ fontSize: 12.5, color: C.textOnBg }}>{programme.echauffementGeneral}</div>
          </div>
        </div>
      )}

      {/* Chrono */}
      <Card
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: `radial-gradient(circle at 30% 20%, ${C.blueSoft}, ${C.card} 70%)`,
          border: `1px solid ${C.blueBorder}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Timer size={20} color={C.blue} style={{ animation: "pulseGlow 1.6s infinite" }} />
          <div style={{ fontFamily: FONT_MONO, fontSize: 34, color: C.text, fontWeight: 700, letterSpacing: 1 }}>
            {fmtTime(seconds)}
          </div>
        <button
          onClick={() => (totalSets > 0 ? setConfirmerReset(true) : reinitialiser())}
          style={{ background: "transparent", border: `1px solid ${C.cardBorderLight}`, color: C.textMuted, borderRadius: 999, padding: "8px 14px", fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}
        >
          <RotateCcw size={13} /> Réinitialiser
        </button>
        </div>
      </Card>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {(() => {
          const exs = programme.exercices;
          const blocks = [];
          let i = 0;
          while (i < exs.length) {
            const ex = exs[i];
            if (ex.groupeSuperset) {
              const groupe = [ex];
              let j = i + 1;
              while (j < exs.length && exs[j].groupeSuperset === ex.groupeSuperset) {
                groupe.push(exs[j]);
                j++;
              }
              blocks.push({ type: "superset", exs: groupe });
              i = j;
            } else {
              blocks.push({ type: "single", exs: [ex] });
              i++;
            }
          }
          return blocks.map((block, bi) =>
            block.type === "superset" ? (
              <div key={bi} style={{ border: "1.5px solid rgba(91,140,255,0.55)", borderRadius: 18, padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <Zap size={13} color={C.blue} />
                  <span style={{ fontSize: 12, fontWeight: 600, color: C.blue, textTransform: "none", letterSpacing: 0 }}>Superset · {block.exs.length} exercices</span>
                </div>
                {block.exs.map((ex) => (
                  <ExerciceCard
                    key={ex.id}
                    ex={ex}
                    history={history}
                    log={logs[ex.id]}
                    onValidate={validateSet}
                    onVideo={attachVideo}
                    programmeNom={programme.nom}
                    onSaveNotePerso={onSaveNotePerso}
                    actuel={ex.id === exerciceActuelId}
                  />
                ))}
              </div>
            ) : (
              <ExerciceCard
                key={block.exs[0].id}
                ex={block.exs[0]}
                history={history}
                log={logs[block.exs[0].id]}
                onValidate={validateSet}
                onVideo={attachVideo}
                programmeNom={programme.nom}
                onSaveNotePerso={onSaveNotePerso}
                actuel={block.exs[0].id === exerciceActuelId}
              />
            )
          );
        })()}
      </div>
      <button
        onClick={async () => {
          if (dejaEnvoyeRef.current) return;
          dejaEnvoyeRef.current = true;
          setFinished(true);
          await arreterEnvoiDirect();
          nettoyerStockageSession();
          setSaveStatus("pending");
          const ok = await onSessionComplete?.({ programme, logs, seconds, brouillon: brouillonFinalRef.current });
          setSaveStatus(ok ? "ok" : "error");
        }}
        disabled={totalSets === 0}
        style={{
          background: totalSets === 0 ? C.surface : C.blue,
          color: totalSets === 0 ? C.textDim : "#02071A",
          border: `1px solid ${C.cardBorderLight}`,
          borderRadius: 16,
          padding: "14px",
          fontWeight: 800,
          fontSize: 14,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <Send size={16} /> Terminer et envoyer au coach
      </button>
    </div>
  );
}
