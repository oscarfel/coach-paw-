import { Check, ChevronRight, GripVertical, Lock, Minus, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { demanderConfirmation } from "../lib/confirmation";
import { deplacerDans, useDeplacement } from "../lib/deplacement";
import { CHANGEMENT_COTE, MOBILITE_CONSIGNES, MOBILITE_DEUX_COTES, MOBILITE_MODELES, dureeRoutine, etapesRoutine, formatDureeRoutine, resumeRoutine } from "../lib/routines";
import { inputStyle } from "../lib/styles";
import { playBeep, unlockAudio } from "../lib/audio";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL, jourDuJourFr } from "../lib/jours";
import { MOBILITE_CATALOGUE } from "../lib/muscu";
import { C, FONT_DISPLAY, FONT_MONO } from "../lib/theme";
import { FeuilleBas } from "./feuilles";
import { GlisserSupprimer } from "./GlisserSupprimer";
import { Card, SectionLabel } from "./ui";

export function RoutineMobilitePlayer({ routine, onClose }) {
  const etapes = etapesRoutine(routine.exercices);
  const travail = routine.duree_travail || 30;
  const repos = routine.duree_repos || 0;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState("travail"); // "travail" | "cote" | "repos" | "fini"
  const [secondsLeft, setSecondsLeft] = useState(travail);
  const [paused, setPaused] = useState(false);

  useEffect(() => { unlockAudio(); }, []);

  // Après un effort : changement de côté (5 s), repos, ou fin de la routine.
  const suivant = () => {
    if (phase === "travail") {
      const prochaine = etapes[index + 1];
      if (!prochaine) { setPhase("fini"); return; }
      if (prochaine.cote === "droit") { setPhase("cote"); setSecondsLeft(CHANGEMENT_COTE); return; }
      if (repos > 0) { setPhase("repos"); setSecondsLeft(repos); return; }
    }
    setIndex((i) => i + 1);
    setPhase("travail");
    setSecondsLeft(travail);
  };

  useEffect(() => {
    if (phase === "fini" || paused) return;
    if (secondsLeft <= 0) {
      playBeep();
      if (navigator.vibrate) navigator.vibrate(200);
      suivant();
      return;
    }
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, phase, paused, index]);

  const passer = () => { playBeep(); suivant(); };

  if (phase === "fini") {
    return (
      <div style={{ position: "fixed", inset: 0, background: "rgba(6,12,28,0.94)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <div style={{ fontSize: 44 }}>🎉</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 22, color: "#FFFFFF" }}>Routine terminée</div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)" }}>{routine.nom}</div>
          <button onClick={onClose} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#33ADFF,#0077E0)", boxShadow: "0 4px 18px rgba(0,153,255,0.45)", border: "none", color: "#FFFFFF", borderRadius: 999, padding: "12px 28px", fontWeight: 800, marginTop: 8 }}>Fermer</button>
        </div>
      </div>
    );
  }

  // Pendant le repos et le changement de côté, on montre déjà l'exercice qui arrive.
  const etape = phase === "travail" ? etapes[index] : etapes[index + 1];
  const couleur = phase === "travail" ? "#66C2FF" : phase === "cote" ? C.green : C.amber;
  const titrePhase = phase === "travail" ? "Effort" : phase === "cote" ? "Change de côté" : "Repos · ensuite";
  const numeroExercice = routine.exercices.indexOf(etape.nom) + 1;

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 300, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", padding: 24,
        background: phase === "travail" ? "#0A1E46" : phase === "cote" ? "#062A22" : "#1F1503",
        transition: "background 0.3s",
      }}
    >
      <button onClick={onClose} aria-label="Fermer" style={{ position: "absolute", top: 20, right: 20, background: "transparent", border: "none", color: "rgba(255,255,255,0.6)" }}><X size={24} /></button>
      <div style={{ position: "absolute", top: 28, left: 24, right: 64, display: "flex", gap: 4 }}>
        {routine.exercices.map((n, i) => (
          <span key={i} style={{ flex: 1, height: 4, borderRadius: 4, background: i + 1 < numeroExercice || (i + 1 === numeroExercice && phase === "travail") ? couleur : "rgba(255,255,255,0.15)", transition: "background .3s" }} />
        ))}
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: couleur, marginBottom: 10 }}>
        {titrePhase} · {numeroExercice}/{routine.exercices.length}
      </div>
      <div style={{ fontFamily: FONT_MONO, fontSize: 76, fontWeight: 800, color: "#FFFFFF", lineHeight: 1 }}>{secondsLeft}</div>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 21, fontWeight: 800, color: "#FFFFFF", marginTop: 22, textAlign: "center" }}>{etape.nom}</div>
      {etape.cote && (
        <div style={{ marginTop: 8, fontSize: 13, fontWeight: 800, color: "#06171F", background: couleur, borderRadius: 999, padding: "4px 12px" }}>Côté {etape.cote}</div>
      )}
      {MOBILITE_CONSIGNES[etape.nom] && (
        <div style={{ fontSize: 14, color: "rgba(255,255,255,0.72)", marginTop: 12, textAlign: "center", maxWidth: 330, lineHeight: 1.45 }}>{MOBILITE_CONSIGNES[etape.nom]}</div>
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
                        {resumeRoutine(r)}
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
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#FFFFFF", background: C.rouge, backgroundImage: C.rougeDegrade, boxShadow: C.rougeOmbre, padding: "6px 12px", borderRadius: 999, whiteSpace: "nowrap" }}>Lancer</div>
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
          {resumeRoutine(routine)} · {routine.duree_travail} s effort / {routine.duree_repos} s repos
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {routine.exercices.map((ex, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 10px", borderRadius: 10, background: C.surface }}>
              <div style={{ width: 20, height: 20, borderRadius: "50%", background: C.blueSoft, color: C.blue, fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, color: C.text }}>{ex}{MOBILITE_DEUX_COTES.has(ex) && <span style={{ color: C.textDim }}> · 2 côtés</span>}</div>
                {MOBILITE_CONSIGNES[ex] && <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2, lineHeight: 1.4 }}>{MOBILITE_CONSIGNES[ex]}</div>}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// Formulaire : composer une routine de mobilité (coach pour un client, ou pour soi).
// En haut l'ordre de la routine (déplacer, glisser pour retirer), en bas le catalogue
// par zone. Un modèle tout prêt remplit tout d'un coup.
const BLEU = "#66C2FF";
const TITRE = { fontSize: 12.5, color: C.textMuted, fontWeight: 700, marginBottom: 7 };

function Compteur({ label, valeur, onChange, min, max, pas = 5 }) {
  const v = Number(valeur) || 0;
  const bouton = { width: 38, height: 38, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, padding: 0 };
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={TITRE}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(0,153,255,0.25)", borderRadius: 14, padding: 4 }}>
        <button type="button" aria-label={`Moins de ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, v - pas))} style={bouton}><Minus size={16} /></button>
        <div style={{ flex: 1, textAlign: "center", fontFamily: FONT_MONO, fontSize: 17, fontWeight: 800, color: C.text }}>{v}<span style={{ fontSize: 12, color: C.textMuted, fontFamily: "inherit" }}> s</span></div>
        <button type="button" aria-label={`Plus de ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, v + pas))} style={bouton}><Plus size={16} /></button>
      </div>
    </div>
  );
}

export function RoutineMobiliteModal({ routineActuelle, onSave, onClose }) {
  const [nom, setNom] = useState(routineActuelle?.nom || "");
  const [jours, setJours] = useState(routineActuelle?.jours || []);
  const [dureeTravail, setDureeTravail] = useState(routineActuelle?.duree_travail || 30);
  const [dureeRepos, setDureeRepos] = useState(routineActuelle?.duree_repos ?? 15);
  const [exercices, setExercices] = useState(routineActuelle?.exercices || []);
  const [voirModeles, setVoirModeles] = useState(false);
  const [zone, setZone] = useState(Object.keys(MOBILITE_CATALOGUE)[0]);
  const [saving, setSaving] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [manqueMessage, setManqueMessage] = useState(null);
  const lignes = useRef({});
  const { tenu, commencer } = useDeplacement();

  const toggleJour = (j) => setJours((prev) => (prev.includes(j) ? prev.filter((x) => x !== j) : JOURS_SEMAINE.filter((x) => x === j || prev.includes(x))));
  const toggleExercice = (nomEx) => setExercices((prev) => (prev.includes(nomEx) ? prev.filter((x) => x !== nomEx) : [...prev, nomEx]));
  const debut = (e, nomEx) => commencer(e, {
    cle: nomEx, cles: exercices, element: (c) => lignes.current[c], ecart: 6,
    deposer: (de, vers) => setExercices((prev) => deplacerDans(prev, de, vers)),
  });

  const utiliserModele = async (m) => {
    if (exercices.length && !(await demanderConfirmation(`Remplacer les ${exercices.length} exercices actuels par le modèle « ${m.nom} » ?`, { titre: "Utiliser le modèle", bouton: "Remplacer" }))) return;
    setExercices(m.exercices);
    setDureeTravail(m.duree_travail);
    setDureeRepos(m.duree_repos);
    if (!nom.trim() || MOBILITE_MODELES.some((x) => x.nom === nom.trim())) setNom(m.nom);
    setVoirModeles(false);
  };

  const valide = nom.trim() && exercices.length > 0 && jours.length > 0;
  const total = dureeRoutine({ exercices, duree_travail: dureeTravail, duree_repos: dureeRepos });
  const nbCotes = exercices.filter((x) => MOBILITE_DEUX_COTES.has(x)).length;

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
        duree_repos: parseInt(dureeRepos) || 0,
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
    <FeuilleBas titre={routineActuelle ? "Modifier la routine" : "Nouvelle routine"} couleur={BLEU} onClose={onClose} zIndex={200}>
      <button type="button" onClick={() => setVoirModeles(true)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", padding: "11px 12px", borderRadius: 16, marginBottom: 16, background: "rgba(102,194,255,0.08)", border: "1.5px dashed rgba(102,194,255,0.45)", cursor: "pointer" }}>
        <span style={{ width: 36, height: 36, borderRadius: 12, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(102,194,255,0.16)" }}><Sparkles size={17} color={BLEU} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: C.text }}>Partir d'une routine toute prête</span>
          <span style={{ display: "block", fontSize: 12, color: C.textMuted, marginTop: 2 }}>{MOBILITE_MODELES.length} routines selon l'objectif : souplesse, dos, hanches…</span>
        </span>
        <ChevronRight size={18} color={BLEU} style={{ flexShrink: 0 }} />
      </button>
      {voirModeles && (
        <FeuilleBas titre="Routines toutes prêtes" sousTitre="Tu pourras encore tout modifier après." couleur={BLEU} onClose={() => setVoirModeles(false)} zIndex={260}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {MOBILITE_MODELES.map((m) => (
              <button key={m.nom} type="button" onClick={() => utiliserModele(m)} style={{ width: "100%", textAlign: "left", padding: "12px 14px", borderRadius: 16, background: "rgba(255,255,255,0.04)", border: "1.5px solid rgba(255,255,255,0.08)", cursor: "pointer" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 800, color: C.text }}>{m.nom}</div>
                  <div style={{ flexShrink: 0, fontSize: 12, fontWeight: 800, color: BLEU }}>{formatDureeRoutine(dureeRoutine(m))}</div>
                </div>
                <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 3 }}>{m.desc}</div>
                <div style={{ fontSize: 11.5, color: C.textDim, marginTop: 6, lineHeight: 1.45 }}>{m.exercices.join(" · ")}</div>
              </button>
            ))}
          </div>
        </FeuilleBas>
      )}

      <div style={TITRE}>Nom</div>
      <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex : Dos et chevilles du matin" style={{ ...inputStyle, marginBottom: 16, boxSizing: "border-box" }} />

      <div style={TITRE}>Jours</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 5, marginBottom: 16 }}>
        {JOURS_SEMAINE.map((j) => {
          const actif = jours.includes(j);
          return (
            <button key={j} type="button" onClick={() => toggleJour(j)} style={{ padding: "10px 0", borderRadius: 12, fontSize: 12.5, fontWeight: 800, background: actif ? C.blue : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? C.blue : "rgba(255,255,255,0.1)"}`, color: actif ? "#FFFFFF" : C.textMuted, transition: "all .15s" }}>
              {JOURS_SEMAINE_LABEL[j]}
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 8 }}>
        <Compteur label="Effort" valeur={dureeTravail} onChange={setDureeTravail} min={10} max={180} />
        <Compteur label="Repos" valeur={dureeRepos} onChange={setDureeRepos} min={0} max={120} />
      </div>
      <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 18 }}>
        {exercices.length ? <>Durée totale <b style={{ color: C.text }}>{formatDureeRoutine(total)}</b>{nbCotes > 0 && ` · ${nbCotes} exercice${nbCotes > 1 ? "s" : ""} des deux côtés`}</> : "Le même temps pour chaque exercice."}
      </div>

      <div style={{ ...TITRE, display: "flex", justifyContent: "space-between" }}>
        <span>Ta routine</span>
        {exercices.length > 0 && <span style={{ color: BLEU }}>{exercices.length} exercice{exercices.length > 1 ? "s" : ""}</span>}
      </div>
      {exercices.length === 0 ? (
        <div style={{ fontSize: 13, color: C.textDim, padding: "14px 12px", borderRadius: 14, border: "1.5px dashed rgba(255,255,255,0.12)", textAlign: "center", marginBottom: 18 }}>Choisis les exercices plus bas, ou pars du modèle.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 18 }}>
          {exercices.map((ex, i) => (
            <div key={ex} ref={(el) => { lignes.current[ex] = el; }} style={{ position: "relative" }}>
              <GlisserSupprimer rayon={14} actif={!tenu} onSupprimer={() => toggleExercice(ex)}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 10px 9px 4px", borderRadius: 14, background: tenu === ex ? "#22305A" : C.surface, border: `1px solid ${tenu === ex ? BLEU : C.cardBorderLight}`, boxShadow: tenu === ex ? "0 12px 26px rgba(0,0,0,0.5)" : "none" }}>
                  <div data-poignee="" onPointerDown={(e) => debut(e, ex)} aria-label="Déplacer l'exercice" style={{ display: "flex", alignItems: "center", gap: 2, padding: "4px 2px", touchAction: "none", cursor: tenu === ex ? "grabbing" : "grab" }}>
                    <GripVertical size={17} color={tenu === ex ? BLEU : C.textDim} />
                    <span style={{ width: 24, height: 24, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, color: "#06171F", background: BLEU }}>{i + 1}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 700, color: C.text }}>{ex}</div>
                  {MOBILITE_DEUX_COTES.has(ex) && <span style={{ flexShrink: 0, fontSize: 11, fontWeight: 800, color: C.green, background: `${C.green}1A`, borderRadius: 999, padding: "3px 8px" }}>2 côtés</span>}
                </div>
              </GlisserSupprimer>
            </div>
          ))}
        </div>
      )}

      <div style={TITRE}>Ajouter des exercices</div>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 6, marginBottom: 8, marginRight: -16, paddingRight: 16 }}>
        {Object.entries(MOBILITE_CATALOGUE).map(([z, exs]) => {
          const actif = z === zone;
          const n = exs.filter((x) => exercices.includes(x)).length;
          return (
            <button key={z} type="button" onClick={() => setZone(z)} style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 999, fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap", background: actif ? `${BLEU}26` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? BLEU : "rgba(255,255,255,0.1)"}`, color: actif ? C.text : C.textMuted }}>
              {z}
              {n > 0 && <span style={{ minWidth: 17, height: 17, borderRadius: 9, fontSize: 10.5, display: "flex", alignItems: "center", justifyContent: "center", background: BLEU, color: "#06171F" }}>{n}</span>}
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 18 }}>
        {MOBILITE_CATALOGUE[zone].map((exNom) => {
          const actif = exercices.includes(exNom);
          return (
            <button key={exNom} type="button" onClick={() => toggleExercice(exNom)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", padding: "10px 12px", borderRadius: 14, background: actif ? `${BLEU}14` : "rgba(255,255,255,0.03)", border: `1.5px solid ${actif ? `${BLEU}88` : "rgba(255,255,255,0.07)"}`, transition: "all .15s" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: C.text }}>{exNom}</div>
                {MOBILITE_CONSIGNES[exNom] && <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 2, lineHeight: 1.4 }}>{MOBILITE_CONSIGNES[exNom]}</div>}
              </div>
              <span style={{ width: 26, height: 26, borderRadius: 9, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: actif ? BLEU : "rgba(255,255,255,0.06)", border: `1.5px solid ${actif ? BLEU : "rgba(255,255,255,0.15)"}` }}>
                {actif ? <Check size={14} color="#06171F" strokeWidth={3.5} /> : <Plus size={14} color={C.textMuted} />}
              </span>
            </button>
          );
        })}
      </div>

      {manqueMessage && <div style={{ fontSize: 12.5, color: C.amber, marginBottom: 10, fontWeight: 600 }}>{manqueMessage}</div>}
      {erreur && <div style={{ fontSize: 12.5, color: C.red, marginBottom: 10, fontWeight: 600 }}>{erreur}</div>}

      <div style={{ display: "flex", gap: 8, position: "sticky", bottom: 0, paddingTop: 8, background: C.card }}>
        <button type="button" onClick={onClose} disabled={saving} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.textMuted, borderRadius: 14, padding: "13px", fontWeight: 700, fontSize: 14 }}>Annuler</button>
        <button type="button" onClick={save} disabled={saving} style={{ flex: 1.4, background: valide ? C.blue : C.surface, border: "none", color: valide ? "#FFFFFF" : C.textDim, borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14, opacity: saving ? 0.7 : 1 }}>
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </FeuilleBas>
  );
}
