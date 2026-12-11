import { Check, CheckCircle2, ChevronDown, ChevronRight, Clock, Dumbbell, FileText, X, Footprints, MessageCircle, Flame, Target } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TempoExplanationModal } from "../components/muscuChoix";
import { Card } from "../components/ui";
import { VideoPlayer, VideoThumb } from "../components/video";
import { C, FONT_MONO, FONT_SANS } from "../lib/theme";
import { ICONE_LIGNE } from "../lib/styles";

export function ExerciceCard({ ex, history, log, onValidate, onVideo, programmeNom, onSaveNotePerso, actuel }) {
  const [open, setOpen] = useState(false);
  const [poids, setPoids] = useState("");
  const [reps, setReps] = useState("");
  const [tempo, setTempo] = useState("");
  const [rpe, setRpe] = useState("8");
  const [showTempoExplication, setShowTempoExplication] = useState(false);
  const [showVideoExecution, setShowVideoExecution] = useState(false);
  const [showEnregistreur, setShowEnregistreur] = useState(false);
  const [showNotePerso, setShowNotePerso] = useState(false);
  const [notePersoDraft, setNotePersoDraft] = useState(ex.notePerso || "");
  const [notePersoStatus, setNotePersoStatus] = useState("idle"); // idle | saving | enregistre
  const notePersoTimeoutRef = useRef(null);
  const fileRef = useRef(null);

  // Auto-sauvegarde de la note perso : dès que le coach/client arrête de taper pendant ~700ms,
  // on enregistre automatiquement (pas de bouton "Enregistrer" à cliquer) — la note doit être
  // là au prochain passage sur cette séance, sans action supplémentaire.
  useEffect(() => {
    if (!showNotePerso) return;
    if (notePersoDraft.trim() === (ex.notePerso || "").trim()) return;
    setNotePersoStatus("saving");
    if (notePersoTimeoutRef.current) clearTimeout(notePersoTimeoutRef.current);
    notePersoTimeoutRef.current = setTimeout(async () => {
      await onSaveNotePerso?.(ex.id, notePersoDraft.trim());
      setNotePersoStatus("enregistre");
    }, 700);
    return () => clearTimeout(notePersoTimeoutRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notePersoDraft, showNotePerso]);

  const closeNotePerso = async () => {
    if (notePersoTimeoutRef.current) {
      clearTimeout(notePersoTimeoutRef.current);
      notePersoTimeoutRef.current = null;
    }
    if (notePersoDraft.trim() !== (ex.notePerso || "").trim()) {
      await onSaveNotePerso?.(ex.id, notePersoDraft.trim());
    }
    setShowNotePerso(false);
    setNotePersoStatus("idle");
  };
  const hasVideo = !!log.video;
  const historique = history[`${programmeNom}::${ex.nom}`]; // { date, sets: [{poids, reps, numeroSerie}, ...] }
  const nbEchauffement = ex.echauffement || 0;
  const currentSetIndex = Math.max(0, log.sets.length - nbEchauffement); // 0-indexée, hors séries d'échauffement
  const rappelSerieActuelle = historique?.sets?.[currentSetIndex];
  const derniereSerieGlobale = historique?.sets?.[historique.sets.length - 1];
  const seriesEffectivesValidees = Math.max(0, log.sets.length - nbEchauffement);
  const rangeActuelle = (ex.objectifRepsRangeParSerie || [])[currentSetIndex] || null;
  const progressionPct = ex.type === "cardio"
    ? (log.sets.length > 0 ? 100 : 0)
    : Math.min(100, Math.round((seriesEffectivesValidees / ex.sets) * 100));

  // Compare une série validée à la même série (même position) de la dernière séance
  const compareSetColor = (setIdx, setPoids, setReps) => {
    const histoSet = historique?.sets?.[setIdx];
    if (!histoSet) return C.blue; // pas d'historique pour cette série -> couleur neutre
    const p = Number(setPoids), hp = Number(histoSet.poids);
    const r = Number(setReps), hr = Number(histoSet.reps);
    if (p > hp || (p === hp && r > hr)) return C.green;
    if (p === hp && r === hr) return C.amber;
    return C.red;
  };

  // Segments de progression : un par série effective (hors échauffement), coloré selon la
  // comparaison avec la même série de la dernière séance (vert mieux, jaune pareil, rouge moins).
  const segmentsSeries = ex.type === "cardio"
    ? [log.sets.length > 0 ? C.green : null]
    : Array.from({ length: ex.sets || 0 }, (_, i) => {
        const s = log.sets[nbEchauffement + i];
        return s ? compareSetColor(i, s.poids, s.reps) : null;
      });

  const submit = () => {
    if (ex.type === "cardio") {
      onValidate(ex, { poids: 0, reps: ex.dureeMinutes || 0, tempo: "", rpe: rpe || "8" }, false);
      setOpen(false);
      return;
    }
    if (!poids || !reps) return;
    onValidate(ex, { poids: parseFloat(poids), reps: parseInt(reps), tempo, rpe }, false);
    setPoids("");
    setReps("");
    setOpen(false);
  };

  const validerEchauffement = () => {
    const restantes = nbEchauffement - log.sets.length;
    for (let i = 0; i < restantes; i++) {
      onValidate(ex, { poids: 0, reps: 0, tempo: "", rpe: "" }, true);
    }
    setOpen(false);
  };

  return (
    <Card
      style={{
        padding: 0,
        overflow: "hidden",
        background: progressionPct >= 100 ? `linear-gradient(160deg, rgba(58,214,160,0.10), rgba(58,214,160,0) 60%), ${C.card}` : C.card,
        transition: "border-color .3s ease, box-shadow .3s ease",
        // Terminé : vert. En cours : bleu, seul exercice mis en avant. À venir : neutre.
        border: progressionPct >= 100 ? "1.5px solid rgba(58,214,160,0.6)" : actuel ? "1.5px solid rgba(110,150,255,0.75)" : "1px solid rgba(150,175,255,0.14)",
        boxShadow: actuel && progressionPct < 100 ? "0 0 0 4px rgba(76,125,240,0.14), 0 10px 28px rgba(0,0,0,0.35)" : "0 10px 28px rgba(0,0,0,0.3)",
        // Pas d'opacité ici : la fenêtre de l'exercice est rendue DANS la carte, une opacité < 1
        // la rendait transparente et la faisait passer sous les cartes suivantes.
        borderRadius: 22,
      }}
    >
      <button
        onClick={() => setOpen(true)}
        style={{
          width: "100%",
          background: "transparent",
          border: "none",
          padding: 14,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left" }}>
          <div style={{ position: "relative", width: 56, height: 56, flexShrink: 0 }}>
            <svg width="56" height="56" viewBox="0 0 56 56" style={{ position: "absolute", top: 0, left: 0, transform: "rotate(-90deg)" }}>
              <circle cx="28" cy="28" r="26" fill="none" stroke={C.cardBorderLight} strokeWidth="3" />
              <circle
                cx="28" cy="28" r="26" fill="none"
                stroke={progressionPct >= 100 ? C.green : C.blue}
                strokeWidth="3"
                strokeDasharray={2 * Math.PI * 26}
                strokeDashoffset={2 * Math.PI * 26 * (1 - progressionPct / 100)}
                strokeLinecap="round"
                style={{ transition: "stroke-dashoffset 0.4s ease" }}
              />
            </svg>
            <div style={{ position: "absolute", top: 2, left: 2, width: 52, height: 52, borderRadius: 12, background: C.surface, border: `1px solid ${C.cardBorderLight}`, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              {ex.videoDemoUrl ? (
                <VideoThumb url={ex.videoDemoUrl} />
              ) : (
                <Dumbbell size={22} color={C.textDim} />
              )}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 16.5, fontWeight: 800, color: C.text }}>{ex.nom}</div>
            <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 4, lineHeight: 1.5 }}>
              {ex.type === "cardio" ? (
                <><Footprints size={13} style={ICONE_LIGNE} />{ex.dureeMinutes} min {log.sets.length > 0 && "· Fait ✓"}</>
              ) : (
                <>
                  {seriesEffectivesValidees}/{ex.sets} séries
                  {nbEchauffement > 0 && <span style={{ color: "#F5C542" }}> · {Math.min(log.sets.length, nbEchauffement)}/{nbEchauffement} échauff.</span>}
                  {derniereSerieGlobale && (
                    <span style={{ display: "block", color: "#8CB0FF" }}>Dernière fois : {derniereSerieGlobale.poids} kg × {derniereSerieGlobale.reps}</span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
          <div
            role="button"
            onClick={(e) => { e.stopPropagation(); setNotePersoDraft(ex.notePerso || ""); setNotePersoStatus("idle"); setShowNotePerso(true); }}
            title="Ma note perso"
            style={{ background: "transparent", border: "none", padding: 4, color: ex.notePerso ? C.amber : C.textDim, opacity: ex.notePerso ? 1 : 0.55, display: "flex" }}
          >
            <FileText size={15} />
          </div>
          <ChevronDown
            size={18}
            color={C.textMuted}
            style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s", flexShrink: 0 }}
          />
        </div>
      </button>
      {segmentsSeries.length > 0 && segmentsSeries.length <= 12 && (
        <div style={{ display: "flex", gap: 6, padding: "2px 14px 14px" }}>
          {segmentsSeries.map((couleur, i) => (
            <div key={i} style={{ flex: 1, height: 8, borderRadius: 99, background: couleur || "rgba(255,255,255,0.08)", transition: "background .3s ease" }} />
          ))}
        </div>
      )}

      {showNotePerso && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 175, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={closeNotePerso}>
          <Card style={{ width: "100%", maxWidth: 360, padding: "16px 14px" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 800, color: C.text }}>
                <FileText size={15} color={C.amber} /> Ma note perso — {ex.nom}
              </div>
              <button onClick={closeNotePerso} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
            </div>
            <div style={{ fontSize: 11.5, color: C.textMuted, marginBottom: 8 }}>
              Visible seulement par toi — réglage de machine, hauteur de siège, repère technique...
            </div>
            <textarea
              value={notePersoDraft}
              onChange={(e) => setNotePersoDraft(e.target.value)}
              placeholder="Ex : siège position 4, dossier incliné 2"
              rows={3}
              autoFocus
              style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13, resize: "vertical", boxSizing: "border-box" }}
            />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 5, marginTop: 8, minHeight: 16 }}>
              {notePersoStatus === "saving" && (
                <span style={{ fontSize: 11, color: C.textDim }}>Enregistrement...</span>
              )}
              {notePersoStatus === "enregistre" && (
                <span style={{ fontSize: 11, color: C.green, display: "flex", alignItems: "center", gap: 3 }}>
                  <CheckCircle2 size={12} /> Enregistré automatiquement
                </span>
              )}
            </div>
          </Card>
        </div>
      )}

      {open && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 170, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setOpen(false)}>
        <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto", padding: "16px 14px" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 0 12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: C.surface, border: `1px solid ${C.cardBorderLight}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>
              {ex.videoDemoUrl ? (
                <VideoThumb url={ex.videoDemoUrl} />
              ) : (
                <Dumbbell size={18} color={C.textDim} />
              )}
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{ex.nom}</div>
          </div>
          <button onClick={() => setOpen(false)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={20} /></button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {ex.videoDemoUrl && (
            <div>
              <button
                onClick={() => setShowVideoExecution(!showVideoExecution)}
                style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 11.5, display: "flex", alignItems: "center", gap: 4, padding: 0 }}
              >
                <ChevronRight size={12} style={{ transform: showVideoExecution ? "rotate(90deg)" : "none", transition: "transform .15s" }} />
                Voir l'exo + vidéo d'exécution
              </button>
              {showVideoExecution && (
                <div style={{ marginTop: 6 }}>
                  <VideoPlayer url={ex.videoDemoUrl} style={{ maxHeight: 240 }} />
                </div>
              )}
            </div>
          )}
          {ex.note && (
            <div style={{ background: C.amberSoft, border: `1px solid ${C.amber}`, borderRadius: 10, padding: "10px 12px", fontSize: 12.5, color: C.textOnBg }}>
              <MessageCircle size={14} color="#8CBEFF" style={ICONE_LIGNE} /><strong>Note de ton coach :</strong> {ex.note}
            </div>
          )}
          {ex.tempo && (
            <button
              onClick={() => setShowTempoExplication(true)}
              style={{ display: "flex", alignItems: "center", gap: 6, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 12px", alignSelf: "flex-start" }}
            >
              <Clock size={13} color={C.blue} />
              <span style={{ fontSize: 12, color: C.text, fontWeight: 700, fontFamily: FONT_MONO }}>Tempo {ex.tempo}</span>
              <span style={{ fontSize: 11, color: C.textMuted }}>(?)</span>
            </button>
          )}
          {showTempoExplication && <TempoExplanationModal tempo={ex.tempo} onClose={() => setShowTempoExplication(false)} />}
          {historique && historique.sets.length > 0 && (() => {
            const enEchauffement = log.sets.length < nbEchauffement;
            return (
            <div
              style={{
                background: "linear-gradient(135deg, rgba(245,197,66,0.16), rgba(76,125,240,0.14))",
                border: "1px solid rgba(245,197,66,0.5)",
                borderRadius: 18,
                padding: enEchauffement ? "9px 11px" : "12px 14px",
                fontSize: enEchauffement ? 11 : 13,
                color: C.text,
                boxShadow: "0 8px 22px rgba(0,0,0,0.35), 0 0 16px rgba(245,197,66,0.15)",
                opacity: enEchauffement ? 0.75 : 1,
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: rappelSerieActuelle ? 6 : 0, fontSize: enEchauffement ? 11.5 : 14 }}>
                {rappelSerieActuelle
                  ? `Série ${currentSetIndex + 1} — la dernière fois : ${rappelSerieActuelle.poids} kg × ${rappelSerieActuelle.reps}`
                  : `Toutes les séries prévues ont un historique (le ${historique.date})`}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6 }}>
                {historique.sets.map((s, i) => (
                  <span
                    key={i}
                    style={{
                      fontSize: enEchauffement ? 10 : 12, fontFamily: FONT_SANS, fontWeight: 700,
                      color: i === currentSetIndex ? "#2B1D00" : "#B9C4E0",
                      background: i === currentSetIndex ? "#F5C542" : "rgba(255,255,255,0.08)",
                      border: `1px solid ${i === currentSetIndex ? "#F5C542" : "rgba(255,255,255,0.1)"}`,
                      borderRadius: 8, padding: enEchauffement ? "3px 7px" : "5px 10px",
                    }}
                  >
                    S{i + 1}: {s.poids}kg×{s.reps}
                  </span>
                ))}
              </div>
              <div style={{ fontSize: enEchauffement ? 10 : 11.5, color: C.textMuted, marginTop: 8, fontWeight: 600 }}>Séance du {historique.date}</div>
            </div>
            );
          })()}

          {seriesEffectivesValidees > 0 && (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {[[C.green, "Progrès"], [C.amber, "Pareil qu'avant"], [C.red, "Moins bien"]].map(([color, label]) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: color, flexShrink: 0 }} />
                  <span style={{ fontSize: 11, color: C.text, fontWeight: 600 }}>{label}</span>
                </div>
              ))}
            </div>
          )}

          {seriesEffectivesValidees > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {log.sets.map((s, i) => {
                const estEchauffement = i < nbEchauffement;
                if (estEchauffement) return null;
                const couleur = compareSetColor(i - nbEchauffement, s.poids, s.reps);
                return (
                  <div
                    key={i}
                    style={{
                      fontSize: 11.5,
                      color: "#FFFFFF",
                      background: couleur,
                      border: `1px solid ${couleur}`,
                      borderRadius: 8,
                      padding: "5px 9px",
                      fontFamily: FONT_MONO,
                      fontWeight: 700,
                    }}
                  >
                    {s.poids}kg×{s.reps} <span style={{ opacity: 0.85 }}>RPE{s.rpe}</span>
                  </div>
                );
              })}
            </div>
          )}

          {ex.type !== "cardio" && log.sets.length < nbEchauffement && (
            <div style={{ background: C.amberSoft, border: `1px solid ${C.amber}`, borderRadius: 10, padding: "10px 12px", marginBottom: 4 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: C.amber, marginBottom: 2 }}>
                <Flame size={14} color="#F5B833" style={ICONE_LIGNE} />{nbEchauffement - log.sets.length} série{nbEchauffement - log.sets.length > 1 ? "s" : ""} d'échauffement à faire
              </div>
              <div style={{ fontSize: 11.5, color: C.textOnBg }}>
                Charge légère, environ 5 répétitions — augmente progressivement le poids à chaque série. Ne compte pas dans tes séries effectives. Valide-les toutes d'un coup ci-dessous.
              </div>
            </div>
          )}

          {ex.type !== "cardio" && log.sets.length < nbEchauffement ? (
            <button
              onClick={validerEchauffement}
              style={{
                width: "100%", background: C.amber, border: "none", color: "#3D2600",
                borderRadius: 12, padding: "14px", fontWeight: 800, fontSize: 14.5,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              <Check size={16} /> Valider {nbEchauffement - log.sets.length > 1 ? `les ${nbEchauffement - log.sets.length} séries d'échauffement` : "la série d'échauffement"}
            </button>
          ) : ex.type === "cardio" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "14px", textAlign: "center" }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 28, color: C.text, fontWeight: 700 }}>{ex.dureeMinutes} min</div>
                <div style={{ fontSize: 11, color: C.textMuted, marginTop: 2 }}>Valide une fois terminé</div>
              </div>
              <button
                onClick={submit}
                style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 10, padding: "12px", fontWeight: 800, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
              >
                <Check size={15} /> Terminé
              </button>
            </div>
          ) : (
            <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div>
              <div style={{ fontSize: 13.5, color: C.textMuted, marginBottom: 6, fontWeight: 600 }}>Charge (kg)</div>
              <input
                type="number"
                value={poids}
                onChange={(e) => setPoids(e.target.value)}
                placeholder={rappelSerieActuelle ? String(rappelSerieActuelle.poids) : "0"}
                style={{
                  width: "100%",
                  background: C.surface,
                  border: `1px solid ${C.cardBorderLight}`,
                  borderRadius: 16,
                  padding: "14px 14px",
                  color: C.text,
                  fontSize: 22,
                  fontWeight: 800,
                  textAlign: "center",
                  fontFamily: FONT_SANS,
                }}
              />
            </div>
            <div>
              <div style={{ fontSize: 13.5, color: C.textMuted, marginBottom: 6, fontWeight: 600 }}>
                Répétitions{rangeActuelle && <span style={{ color: "#F5C542", fontWeight: 800, fontSize: 14 }}> · vise {rangeActuelle.min}-{rangeActuelle.max}</span>}
              </div>
              <input
                type="number"
                value={reps}
                onChange={(e) => setReps(e.target.value)}
                placeholder={rappelSerieActuelle ? String(rappelSerieActuelle.reps) : (rangeActuelle ? `${rangeActuelle.min}-${rangeActuelle.max}` : "0")}
                style={{
                  width: "100%",
                  background: C.surface,
                  border: `1px solid ${C.cardBorderLight}`,
                  borderRadius: 16,
                  padding: "14px 14px",
                  color: C.text,
                  fontSize: 22,
                  fontWeight: 800,
                  textAlign: "center",
                  fontFamily: FONT_SANS,
                }}
              />
            </div>
            </div>

          {((rangeActuelle && parseInt(reps) >= rangeActuelle.max) || (!rangeActuelle && ex.objectifRepsMax && parseInt(reps) >= ex.objectifRepsMax)) && (
            <div style={{ background: C.greenSoft, border: `1px solid ${C.green}`, borderRadius: 10, padding: "9px 12px", fontSize: 12, color: C.green, fontWeight: 700 }}>
              <Target size={14} color="#3AD6A0" style={ICONE_LIGNE} />Objectif de {rangeActuelle ? rangeActuelle.max : ex.objectifRepsMax} reps atteint ! Augmente la charge la prochaine fois.
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div>
              <div style={{ fontSize: 13.5, color: C.textMuted, marginBottom: 6, fontWeight: 600 }}>Tempo</div>
              <input
                type="text"
                value={tempo}
                onChange={(e) => setTempo(e.target.value)}
                placeholder="ex : 3-1-1-0"
                style={{
                  width: "100%",
                  background: C.surface,
                  border: `1px solid ${C.cardBorderLight}`,
                  borderRadius: 10,
                  padding: "9px 10px",
                  color: C.text,
                  fontSize: 13,
                }}
              />
            </div>
            <div>
              <div style={{ fontSize: 13.5, color: C.textMuted, marginBottom: 6, fontWeight: 600 }}>RPE</div>
              <select
                value={rpe}
                onChange={(e) => setRpe(e.target.value)}
                style={{
                  width: "100%",
                  background: C.surface,
                  border: `1px solid ${C.cardBorderLight}`,
                  borderRadius: 10,
                  padding: "9px 10px",
                  color: C.text,
                  fontSize: 13,
                }}
              >
                {["6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10"].map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={submit}
              style={{
                flex: 1,
                background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)",
                border: "none",
                color: "#FFFFFF",
                borderRadius: 16,
                padding: "16px 12px",
                fontWeight: 800,
                fontSize: 16,
                boxShadow: "0 6px 18px rgba(76,125,240,0.45)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <Check size={18} strokeWidth={3} /> Valider la série
            </button>
            </div>
            </>
          )}
        </div>
        </Card>
        </div>
      )}
    </Card>
  );
}
