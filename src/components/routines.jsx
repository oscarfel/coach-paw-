import { Check, Lock, RotateCcw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { playBeep, unlockAudio } from "../lib/audio";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL, jourDuJourFr } from "../lib/jours";
import { MOBILITE_CATALOGUE } from "../lib/muscu";
import { C, FONT_DISPLAY, FONT_MONO } from "../lib/theme";
import { Card, SectionHead, SectionLabel } from "./ui";

export function RoutineMobilitePlayer({ routine, onClose }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState("travail"); // "travail" | "repos" | "fini"
  const [secondsLeft, setSecondsLeft] = useState(routine.duree_travail || 30);
  const [paused, setPaused] = useState(false);

  useEffect(() => { unlockAudio(); }, []);

  useEffect(() => {
    if (phase === "fini" || paused) return;
    if (secondsLeft <= 0) {
      playBeep();
      if (navigator.vibrate) navigator.vibrate(200);
      const dernierExercice = index >= routine.exercices.length - 1;
      if (phase === "travail") {
        if (dernierExercice) {
          setPhase("fini");
        } else {
          setPhase("repos");
          setSecondsLeft(routine.duree_repos || 30);
        }
      } else if (phase === "repos") {
        setIndex((i) => i + 1);
        setPhase("travail");
        setSecondsLeft(routine.duree_travail || 30);
      }
      return;
    }
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft, phase, paused, index, routine]);

  const passer = () => {
    playBeep();
    const dernierExercice = index >= routine.exercices.length - 1;
    if (phase === "travail") {
      if (dernierExercice) { setPhase("fini"); return; }
      setPhase("repos");
      setSecondsLeft(routine.duree_repos || 30);
    } else {
      setIndex((i) => i + 1);
      setPhase("travail");
      setSecondsLeft(routine.duree_travail || 30);
    }
  };

  if (phase === "fini") {
    return (
      <div style={{ position: "fixed", inset: 0, background: "rgba(6,12,28,0.94)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <div style={{ fontSize: 44 }}>🎉</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 22, color: "#FFFFFF" }}>Routine terminée</div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)" }}>{routine.nom}</div>
          <button onClick={onClose} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 999, padding: "12px 28px", fontWeight: 800, marginTop: 8 }}>Fermer</button>
        </div>
      </div>
    );
  }

  const exerciceActuel = routine.exercices[index];
  const prochainExercice = routine.exercices[index + 1];

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 300, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", padding: 24,
        background: phase === "travail" ? "#0A1E46" : "#1F1503",
        transition: "background 0.3s",
      }}
    >
      <button onClick={onClose} style={{ position: "absolute", top: 20, right: 20, background: "transparent", border: "none", color: "rgba(255,255,255,0.6)" }}><X size={24} /></button>
      <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: 0, textTransform: "none", color: phase === "travail" ? "#6FA8FF" : C.amber, marginBottom: 10 }}>
        {phase === "travail" ? "Effort" : "Repos"} · {index + 1}/{routine.exercices.length}
      </div>
      <div style={{ fontFamily: FONT_MONO, fontSize: 72, fontWeight: 800, color: "#FFFFFF", lineHeight: 1 }}>{secondsLeft}</div>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 20, fontWeight: 800, color: "#FFFFFF", marginTop: 20, textAlign: "center" }}>{exerciceActuel}</div>
      {phase === "repos" && prochainExercice && (
        <div style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", marginTop: 8 }}>Ensuite : {prochainExercice}</div>
      )}
      <div style={{ display: "flex", gap: 10, marginTop: 32 }}>
        <button onClick={() => setPaused((p) => !p)} style={{ background: "rgba(255,255,255,0.14)", border: "none", color: "#FFFFFF", borderRadius: 999, padding: "12px 20px", fontWeight: 700 }}>{paused ? "Reprendre" : "Pause"}</button>
        <button onClick={passer} style={{ background: "rgba(255,255,255,0.14)", border: "none", color: "#FFFFFF", borderRadius: 999, padding: "12px 20px", fontWeight: 700 }}>Passer</button>
      </div>
    </div>
  );
}

// Liste complète des routines du client (pas seulement celle du jour) : celles prévues
// aujourd'hui se lancent directement, les autres affichent un cadenas et n'ouvrent qu'un
// aperçu en lecture seule (pas de minuteur) via onPreview.
export function RoutinesListeClientModal({ routines, onLaunch, onPreview, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <SectionLabel icon={RotateCcw}>Mes routines</SectionLabel>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
        </div>
        {routines.length === 0 ? (
          <div style={{ color: C.textMuted, fontSize: 13 }}>Aucune routine pour l'instant.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {routines.map((r) => {
              const estAujourdhui = (r.jours || []).includes(jourDuJourFr());
              return (
                <div
                  key={r.id}
                  onClick={() => (estAujourdhui ? onLaunch(r) : onPreview(r))}
                  style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 14, padding: 12, cursor: "pointer" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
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
                    <div style={{ flexShrink: 0 }}>
                      {estAujourdhui ? (
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#06171F", background: C.blue, padding: "6px 12px", borderRadius: 999, whiteSpace: "nowrap" }}>Lancer</div>
                      ) : (
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 30, height: 30, borderRadius: "50%", background: "rgba(255,255,255,0.08)" }}>
                          <Lock size={13} color={C.textDim} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

// Aperçu en lecture seule d'une routine qui n'est pas prévue aujourd'hui : le client voit
// le contenu (exercices, durées) mais ne peut pas lancer le minuteur avant le bon jour.
export function RoutinePreviewModal({ routine, onClose }) {
  const joursLabel = JOURS_SEMAINE.filter((j) => routine.jours.includes(j)).map((j) => JOURS_SEMAINE_LABEL[j]).join(", ");
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <SectionLabel icon={RotateCcw}>{routine.nom}</SectionLabel>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.06)", borderRadius: 10, padding: "8px 12px", marginBottom: 14 }}>
          <Lock size={13} color={C.textDim} />
          <div style={{ fontSize: 12, color: C.textMuted }}>
            Prévue {joursLabel || "aucun jour"} · pas encore lançable aujourd'hui
          </div>
        </div>
        <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 8 }}>
          {routine.exercices.length} exercice{routine.exercices.length > 1 ? "s" : ""} · {routine.duree_travail}s effort / {routine.duree_repos}s repos
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {routine.exercices.map((ex, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 10, background: C.surface }}>
              <div style={{ width: 20, height: 20, borderRadius: "50%", background: C.blueSoft, color: C.blue, fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
              <div style={{ fontSize: 13, color: C.text }}>{ex}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// Formulaire coach : composer une routine de mobilité en piochant dans MOBILITE_CATALOGUE,
// choisir les jours où elle doit apparaître sur l'accueil du client, et les durées du
// minuteur effort/repos.
export function RoutineMobiliteModal({ routineActuelle, onSave, onClose }) {
  const [nom, setNom] = useState(routineActuelle?.nom || "");
  const [jours, setJours] = useState(routineActuelle?.jours || []);
  const [dureeTravail, setDureeTravail] = useState(routineActuelle?.duree_travail || 30);
  const [dureeRepos, setDureeRepos] = useState(routineActuelle?.duree_repos || 30);
  const [exercices, setExercices] = useState(routineActuelle?.exercices || []);
  const [saving, setSaving] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [manqueMessage, setManqueMessage] = useState(null);

  const toggleJour = (j) => setJours((prev) => (prev.includes(j) ? prev.filter((x) => x !== j) : [...prev, j]));
  const toggleExercice = (nomEx) => setExercices((prev) => (prev.includes(nomEx) ? prev.filter((x) => x !== nomEx) : [...prev, nomEx]));

  const valide = nom.trim() && exercices.length > 0 && jours.length > 0;

  const save = async () => {
    setErreur(null);
    if (!valide) {
      const manques = [];
      if (!nom.trim()) manques.push("un nom");
      if (jours.length === 0) manques.push("au moins un jour");
      if (exercices.length === 0) manques.push("au moins un exercice");
      setManqueMessage(`Il manque : ${manques.join(", ")}.`);
      return;
    }
    setManqueMessage(null);
    setSaving(true);
    try {
      await onSave({
        nom: nom.trim(),
        jours,
        duree_travail: parseInt(dureeTravail) || 30,
        duree_repos: parseInt(dureeRepos) || 30,
        exercices,
      });
    } catch (err) {
      console.error("Erreur enregistrement routine (modal):", err);
      setErreur(err?.message || "Erreur inconnue lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <SectionHead icon={RotateCcw} title={<>{routineActuelle ? "Modifier la routine" : "Nouvelle routine mobilité"}</>} />

        <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4, marginTop: 10 }}>Nom</div>
        <input
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          placeholder="Ex : Mix chevilles + lombaires"
          style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14, marginBottom: 14, boxSizing: "border-box" }}
        />

        <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 6 }}>Jours</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {JOURS_SEMAINE.map((j) => (
            <button
              key={j}
              onClick={() => toggleJour(j)}
              style={{
                background: jours.includes(j) ? C.blue : C.surface,
                border: `1px solid ${jours.includes(j) ? C.blue : C.cardBorderLight}`,
                color: jours.includes(j) ? "#06171F" : C.textMuted,
                borderRadius: 8, padding: "7px 10px", fontSize: 12, fontWeight: 700,
              }}
            >
              {JOURS_SEMAINE_LABEL[j]}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Effort (sec)</div>
            <input type="number" value={dureeTravail} onChange={(e) => setDureeTravail(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14, fontFamily: FONT_MONO, boxSizing: "border-box" }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Repos (sec)</div>
            <input type="number" value={dureeRepos} onChange={(e) => setDureeRepos(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14, fontFamily: FONT_MONO, boxSizing: "border-box" }} />
          </div>
        </div>

        <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 6 }}>
          Exercices ({exercices.length} sélectionné{exercices.length > 1 ? "s" : ""})
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16, maxHeight: 260, overflowY: "auto", border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: 10 }}>
          {Object.entries(MOBILITE_CATALOGUE).map(([zone, exs]) => (
            <div key={zone}>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.textDim, textTransform: "none", letterSpacing: 0, marginBottom: 4 }}>{zone}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {exs.map((exNom) => {
                  const selected = exercices.includes(exNom);
                  return (
                    <button key={exNom} onClick={() => toggleExercice(exNom)} style={{ display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", padding: "3px 0", textAlign: "left" }}>
                      <div style={{ width: 16, height: 16, borderRadius: 4, border: `1.5px solid ${selected ? C.blue : C.cardBorderLight}`, background: selected ? C.blue : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        {selected && <Check size={11} color="#06171F" />}
                      </div>
                      <span style={{ fontSize: 12.5, color: C.text }}>{exNom}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {manqueMessage && (
          <div style={{ fontSize: 12.5, color: "#F5A623", marginBottom: 10, fontWeight: 600 }}>{manqueMessage}</div>
        )}
        {erreur && (
          <div style={{ fontSize: 12.5, color: "#FF5A5A", marginBottom: 10, fontWeight: 600 }}>{erreur}</div>
        )}

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onClose} disabled={saving} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.textMuted, borderRadius: 12, padding: "12px", fontWeight: 600, fontSize: 14 }}>Annuler</button>
          <button onClick={save} disabled={saving} style={{ flex: 1, background: valide ? C.blue : C.surface, border: "none", color: valide ? "#06171F" : C.textDim, borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14, opacity: saving ? 0.7 : 1 }}>
            {saving ? "Enregistrement..." : "Enregistrer"}
          </button>
        </div>
      </Card>
    </div>
  );
}
