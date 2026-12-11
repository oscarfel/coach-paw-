import { ChevronRight, Clock, Dumbbell, X } from "lucide-react";
import { useState } from "react";
import { GROUPES_MUSCULAIRES } from "../lib/exercices";
import { REPOS_INFOS, REPOS_VALEURS, REP_RANGES, RPE_INFOS, RPE_VALEURS, TEMPO_PHASES, TEMPO_VALEURS, couleurRpe, infoFourchette } from "../lib/muscu";
import { inputStyle } from "../lib/styles";
import { C, FONT_DISPLAY, FONT_MONO } from "../lib/theme";
import { FeuilleBas, OptionFeuille, TuileChoix } from "./feuilles";
import { ligneInfo } from "./outils";
import { Card, SectionHead } from "./ui";

export function RPEPickerModal({ value, onSelect, onClose }) {
  return (
    <FeuilleBas titre="💪 RPE" couleur="#F5B833" onClose={onClose}
      info={<>{RPE_VALEURS.filter((v) => Number.isInteger(v)).map((v) => ligneInfo(String(v), RPE_INFOS[v], couleurRpe(v)))}<div style={{ marginTop: 4 }}>Les demi-points sont entre les deux.</div></>}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {RPE_VALEURS.map((v) => {
          const col = couleurRpe(v);
          return (
            <TuileChoix key={v} actif={String(value) === String(v)} couleur={col} onClick={() => { onSelect(v); onClose(); }}>
              <span style={{ fontSize: 19, fontWeight: 900, fontFamily: FONT_MONO, color: col }}>{String(v).replace(".", ",")}</span>
              <span style={{ width: "70%", height: 3, borderRadius: 3, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}><span style={{ display: "block", width: `${((v - 5) / 5) * 100}%`, height: "100%", background: col }} /></span>
            </TuileChoix>
          );
        })}
      </div>
      {value !== "" && value != null && (
        <button type="button" onClick={() => { onSelect(""); onClose(); }} style={{ width: "100%", marginTop: 8, background: "transparent", border: "none", color: C.red, fontSize: 13, fontWeight: 700, padding: 8 }}>Retirer le RPE</button>
      )}
    </FeuilleBas>
  );
}

export function TempoTuiles({ tempo, taille = 26 }) {
  const c = String(tempo || "").toUpperCase().split("");
  return (
    <span style={{ display: "flex", gap: 3, flexShrink: 0 }}>
      {TEMPO_PHASES.map(([, col], i) => (
        <span key={i} style={{ width: taille, height: taille + 6, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_MONO, fontWeight: 900, fontSize: 14, color: c[i] === "X" ? "#F5B833" : col, background: `${c[i] === "X" ? "#F5B833" : col}1A`, border: `1px solid ${c[i] === "X" ? "#F5B833" : col}66` }}>{c[i] || "–"}</span>
      ))}
    </span>
  );
}

export function TempoPickerModal({ value, onSelect, onClose }) {
  const [perso, setPerso] = useState(value && !TEMPO_VALEURS.includes(value) ? value : "");
  const persoOk = /^[0-9X]{4}$/i.test(perso);
  return (
    <FeuilleBas titre="⏱️ Tempo" couleur="#8CBEFF" onClose={onClose}
      info={<>Les 4 chiffres, dans l'ordre :{TEMPO_PHASES.map(([l, col], i) => ligneInfo(String(i + 1), l === "Descente" ? "Descente (phase excentrique), en secondes" : l === "Montée" ? "Montée (phase concentrique) — X = explosive" : `${l}, en secondes`, col))}<div style={{ marginTop: 4 }}>Ex : 30X0 = 3 s de descente, pas de pause, montée explosive.</div></>}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
        {TEMPO_VALEURS.map((v) => (
          <TuileChoix key={v} actif={value === v} couleur="#8CBEFF" onClick={() => { onSelect(v); onClose(); }}>
            <TempoTuiles tempo={v} taille={24} />
          </TuileChoix>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <input value={perso} onChange={(e) => setPerso(e.target.value.toUpperCase().slice(0, 4))} placeholder="Autre (ex : 4010)" style={{ ...inputStyle, flex: 1, fontFamily: FONT_MONO, fontWeight: 800 }} />
        <button type="button" disabled={!persoOk} onClick={() => { onSelect(perso.toUpperCase()); onClose(); }} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFF", borderRadius: 12, padding: "0 16px", fontWeight: 800, opacity: persoOk ? 1 : 0.4 }}>OK</button>
      </div>
      {value && <button type="button" onClick={() => { onSelect(""); onClose(); }} style={{ width: "100%", marginTop: 8, background: "transparent", border: "none", color: C.red, fontSize: 13, fontWeight: 700, padding: 8 }}>Retirer le tempo</button>}
    </FeuilleBas>
  );
}

export function TempoExplanationModal({ tempo, onClose }) {
  const chiffres = (tempo || "").split("");
  const labels = ["Descente (excentrique)", "Pause en bas", "Montée (concentrique)", "Pause en haut"];
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 190, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <SectionHead icon={Clock} title={<>Tempo {tempo}</>} />
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {chiffres.map((c, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: C.blue, color: "#06171F", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontFamily: FONT_MONO, flexShrink: 0 }}>
                {c}
              </div>
              <div>
                <div style={{ fontSize: 12.5, color: C.text, fontWeight: 700 }}>{labels[i]}</div>
                <div style={{ fontSize: 11, color: C.textMuted }}>
                  {c.toUpperCase() === "X" ? "Le plus vite possible, de façon explosive" : `${c} seconde${c !== "1" ? "s" : ""}`}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function RepoPickerModal({ value, onSelect, onClose }) {
  return (
    <FeuilleBas titre="⏸️ Repos" couleur="#3AD6A0" onClose={onClose}
      info={<>{REPOS_VALEURS.map((r) => ligneInfo(r.label, REPOS_INFOS[r.val], "#3AD6A0"))}</>}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {REPOS_VALEURS.map((r) => (
          <TuileChoix key={r.val} actif={value === r.val} couleur="#3AD6A0" onClick={() => { onSelect(r.val); onClose(); }}>
            <span style={{ fontSize: 17, fontWeight: 900, fontFamily: FONT_MONO, color: value === r.val ? "#3AD6A0" : C.text }}>{r.label}</span>
            <span style={{ width: "70%", height: 3, borderRadius: 3, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}><span style={{ display: "block", width: `${(r.val / 300) * 100}%`, height: "100%", background: "linear-gradient(90deg,#3AD6A0,#8CBEFF)" }} /></span>
          </TuileChoix>
        ))}
      </div>
    </FeuilleBas>
  );
}

export function RepRangePickerModal({ value, onSelect, onClose, titre }) {
  const [min, setMin] = useState(value && !REP_RANGES.some((r) => r.min === value.min && r.max === value.max) ? value.min : "");
  const [max, setMax] = useState(value && !REP_RANGES.some((r) => r.min === value.min && r.max === value.max) ? value.max : "");
  const mn = parseInt(min, 10), mx = parseInt(max, 10);
  const persoOk = mn > 0 && mx >= mn;
  return (
    <FeuilleBas titre={`🎯 ${titre || "Fourchette de reps"}`} sousTitre="Quand le client atteint le haut de la fourchette, l'appli lui propose d'augmenter la charge." couleur="#8CBEFF" onClose={onClose}>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {REP_RANGES.map((r) => {
          const [lib, col] = infoFourchette(r);
          return (
            <OptionFeuille key={`${r.min}-${r.max}`} actif={!!value && value.min === r.min && value.max === r.max} couleur={col} onClick={() => { onSelect({ min: r.min, max: r.max }); onClose(); }}
              gauche={<span style={{ width: 54, height: 34, borderRadius: 11, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_MONO, fontWeight: 900, fontSize: 14, color: col, background: `${col}1F`, border: `1px solid ${col}88` }}>{r.min}-{r.max}</span>}
              titre={`${r.min} à ${r.max} reps`} desc={lib} />
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700, margin: "14px 0 6px" }}>Fourchette personnalisée</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input type="number" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} placeholder="min" style={{ ...inputStyle, flex: 1, textAlign: "center", fontWeight: 800 }} />
        <span style={{ color: C.textDim, fontWeight: 800 }}>à</span>
        <input type="number" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} placeholder="max" style={{ ...inputStyle, flex: 1, textAlign: "center", fontWeight: 800 }} />
        <button type="button" disabled={!persoOk} onClick={() => { onSelect({ min: mn, max: mx }); onClose(); }} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFF", borderRadius: 12, padding: "12px 16px", fontWeight: 800, opacity: persoOk ? 1 : 0.4 }}>OK</button>
      </div>
      {value && <button type="button" onClick={() => { onSelect(null); onClose(); }} style={{ width: "100%", marginTop: 8, background: "transparent", border: "none", color: C.red, fontSize: 13, fontWeight: 700, padding: 8 }}>Retirer la fourchette</button>}
    </FeuilleBas>
  );
}

export function ExercicePickerInline({ bibliotheque, onSelect }) {
  const [groupeSelectionne, setGroupeSelectionne] = useState(null);
  const [recherche, setRecherche] = useState("");

  const groupesDisponibles = GROUPES_MUSCULAIRES.filter((g) => bibliotheque.some((ex) => (ex.groupe_musculaire || "Autre") === g));

  const exercicesAffiches = recherche.trim()
    ? bibliotheque.filter((ex) => ex.nom.toLowerCase().includes(recherche.toLowerCase()))
    : groupeSelectionne
      ? bibliotheque.filter((ex) => (ex.groupe_musculaire || "Autre") === groupeSelectionne)
      : [];

  return (
    <div style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: 10, marginTop: 6, maxHeight: 320, overflowY: "auto" }}>
      <input
        type="text"
        value={recherche}
        onChange={(e) => { setRecherche(e.target.value); setGroupeSelectionne(null); }}
        placeholder="🔍 Rechercher un exercice..."
        style={{ width: "100%", background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 13, marginBottom: 10 }}
      />
      <div>
        {recherche.trim() ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {exercicesAffiches.length === 0 ? (
              <div style={{ color: C.textMuted, fontSize: 12.5, textAlign: "center", padding: 12 }}>Aucun exercice trouvé</div>
            ) : exercicesAffiches.map((ex) => (
              <button key={ex.id} onClick={() => onSelect(ex.id)} style={{ background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "9px 10px", display: "flex", alignItems: "center", gap: 8, textAlign: "left" }}>
                <Dumbbell size={14} color={C.blue} />
                <span style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{ex.nom}</span>
              </button>
            ))}
          </div>
        ) : groupeSelectionne ? (
          <>
            <button
              onClick={() => setGroupeSelectionne(null)}
              style={{ background: "transparent", border: "none", color: C.text, fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", gap: 4, marginBottom: 8 }}
            >
              <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> Retour aux groupes
            </button>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {exercicesAffiches.map((ex) => (
                <button key={ex.id} onClick={() => onSelect(ex.id)} style={{ background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "9px 10px", display: "flex", alignItems: "center", gap: 8, textAlign: "left" }}>
                  <Dumbbell size={14} color={C.blue} />
                  <span style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{ex.nom}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {groupesDisponibles.length === 0 ? (
              <div style={{ color: C.textMuted, fontSize: 12.5, textAlign: "center", padding: 12 }}>Ta bibliothèque d'exercices est vide</div>
            ) : groupesDisponibles.map((g) => {
              const count = bibliotheque.filter((ex) => (ex.groupe_musculaire || "Autre") === g).length;
              return (
                <button key={g} onClick={() => setGroupeSelectionne(g)} style={{ background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "9px 10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Dumbbell size={15} color={C.blue} />
                    <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 13.5, color: C.text }}>{g}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 11, color: C.textDim }}>{count}</span>
                    <ChevronRight size={14} color={C.textMuted} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
