import { Clock, Dumbbell, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, IconBadge } from "../components/ui";
import { C, FONT_DISPLAY, FONT_SANS } from "../lib/theme";

// 95 -> "1:35", 45 -> "45 s"
const fmtRepos = (s) => {
  const n = Math.max(0, Math.round(s || 0));
  return n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}` : `${n} s`;
};

export function RestScreen({ rest, programme, history, onSkip, onUpdateSet, onAjuster }) {
  const exIndex = programme.exercices.findIndex((e) => e.id === rest.exId);
  const ex = programme.exercices[exIndex];
  const [poids, setPoids] = useState(rest.poids != null ? String(rest.poids) : "");
  const [reps, setReps] = useState(rest.reps != null ? String(rest.reps) : "");

  // Sécurité : si l'exercice n'est pas retrouvé (identifiant introuvable), on ne plante pas —
  // on affiche un écran de repos minimal avec juste un bouton pour continuer.
  useEffect(() => {
    if (!ex) console.error("RestScreen: exercice introuvable pour exId =", rest.exId);
  }, [ex]);

  if (!ex) {
    return (
      <div style={{ position: "fixed", inset: 0, background: C.bg, zIndex: 200, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}>
        <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 22, color: C.text }}>Repos</span>
        <button onClick={onSkip} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "14px 28px", fontWeight: 800, fontSize: 15 }}>
          Continuer
        </button>
      </div>
    );
  }

  const estDerniereSerieDeLExercice = rest.setNumber >= ex.sets;
  const prochainExercice = estDerniereSerieDeLExercice ? programme.exercices[exIndex + 1] : null;

  const nextInfo = estDerniereSerieDeLExercice
    ? (prochainExercice
        ? { label: "Prochain exercice", nom: prochainExercice.nom, last: history[`${programme.nom}::${prochainExercice.nom}`]?.sets?.[0] }
        : null)
    : { label: `Prochaine série · ${rest.setNumber + 1}/${ex.sets}`, nom: ex.nom, last: history[`${programme.nom}::${ex.nom}`]?.sets?.[rest.setNumber] };


  const pct = rest.total > 0 ? Math.min(100, ((rest.total - rest.left) / rest.total) * 100) : 100;
  const ringRadius = 92;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (pct / 100) * ringCirc;

  const restInput = { width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(110,150,255,0.45)", borderRadius: 16, padding: "14px", color: C.text, fontSize: 24, fontWeight: 800, textAlign: "center", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" };
  const restLabel = { fontSize: 12.5, color: C.textMuted, marginBottom: 6, fontWeight: 700, textAlign: "center" };

  return (
    <div style={{ position: "fixed", inset: 0, background: `radial-gradient(ellipse 90% 45% at 50% 30%, rgba(245,184,51,0.13) 0%, rgba(8,11,26,0) 70%), ${C.bg}`, zIndex: 200, display: "flex", flexDirection: "column", padding: "24px 20px", overflowY: "auto", textAlign: "left" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <IconBadge icon={Clock} color="#F5B833" size={34} iconSize={17} />
          <span style={{ fontFamily: FONT_DISPLAY, fontSize: 18, color: C.text, fontWeight: 800 }}>Repos</span>
        </div>
        <button onClick={onSkip} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: C.text, borderRadius: 12, width: 38, height: 38, display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
      </div>

      {nextInfo ? (
        <Card style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20, padding: 14 }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(150,175,255,0.16)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden" }}>
            {nextInfo.image ? (
              <img src={nextInfo.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <Dumbbell size={26} color="#9DB8FF" />
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12.5, color: "#8CBEFF", fontWeight: 700 }}>{nextInfo.label}</div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 17, color: C.text, marginTop: 1 }}>{nextInfo.nom}</div>
            {nextInfo.last && (
              <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 3, fontWeight: 600 }}>Dernière fois : <span style={{ color: C.text, fontWeight: 800 }}>{nextInfo.last.poids}kg × {nextInfo.last.reps}</span></div>
            )}
          </div>
        </Card>
      ) : (
        <Card style={{ marginBottom: 20, textAlign: "center" }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 17, color: C.text }}>Dernière série de la séance 💪</div>
        </Card>
      )}

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 240 }}>
        {rest.termine ? (
          <div style={{ textAlign: "center", animation: "pulseGlow 1s infinite" }}>
            <div style={{ width: 150, height: 150, borderRadius: "50%", background: "linear-gradient(135deg,#FFD25A,#F5A020)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 18px", boxShadow: "0 0 50px rgba(255,170,50,0.7), inset 0 2px 0 rgba(255,255,255,0.4)" }}>
              <Clock size={60} color="#3D2600" />
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: C.text }}>Temps écoulé !</div>
            <div style={{ fontSize: 14, color: C.textMuted, marginTop: 4 }}>C'est reparti 💪</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <div style={{ position: "relative", width: 240, height: 240, filter: "drop-shadow(0 0 14px rgba(255,170,50,0.28))" }}>
            <svg width="240" height="240" viewBox="0 0 220 220">
              <defs>
                <linearGradient id="restGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFD25A" />
                  <stop offset="100%" stopColor="#F58A20" />
                </linearGradient>
              </defs>
              <circle cx="110" cy="110" r={ringRadius} fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.07)" strokeWidth="14" />
              <circle
                cx="110" cy="110" r={ringRadius} fill="none" stroke="url(#restGrad)" strokeWidth="14"
                strokeDasharray={ringCirc} strokeDashoffset={ringOffset}
                strokeLinecap="round" transform="rotate(-90 110 110)"
                style={{ transition: "stroke-dashoffset 1s linear" }}
              />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <div style={{ fontFamily: FONT_SANS, fontSize: 60, color: C.text, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{fmtRepos(rest.left)}</div>
              <div style={{ fontSize: 13, color: C.textMuted, fontWeight: 600, marginTop: 6 }}>sur {fmtRepos(rest.total)}</div>
            </div>
          </div>
          {onAjuster && (
            <div style={{ display: "flex", gap: 10 }}>
              {[-15, 15].map((d) => (
                <button key={d} onClick={() => onAjuster(d)} style={{ minWidth: 84, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, borderRadius: 999, padding: "9px 16px", fontWeight: 800, fontSize: 14, fontVariantNumeric: "tabular-nums" }}>
                  {d > 0 ? "+" : "−"}15 s
                </button>
              ))}
            </div>
          )}
          </div>
        )}
      </div>

      <Card style={{ marginBottom: 16, padding: 14 }}>
        <div style={{ fontSize: 13, color: C.textMuted, fontWeight: 700, marginBottom: 10, textAlign: "center" }}>Ta série qui vient d'être validée</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <div style={restLabel}>Charge (kg)</div>
            <input type="number" value={poids} onChange={(e) => setPoids(e.target.value)} style={restInput} />
          </div>
          <div>
            <div style={restLabel}>Répétitions</div>
            <input type="number" value={reps} onChange={(e) => setReps(e.target.value)} style={restInput} />
          </div>
        </div>
      </Card>

      <button
        onClick={() => { onUpdateSet(poids, reps); onSkip(); }}
        style={{
          width: "100%", border: "none", borderRadius: 16, padding: "16px", fontWeight: 800, fontSize: 16,
          background: rest.termine ? C.amber : C.blue,
          backgroundImage: rest.termine ? "linear-gradient(135deg,#FFD25A,#F5A020)" : "linear-gradient(135deg,#5B8CFF,#2F5BD0)",
          boxShadow: rest.termine ? "0 6px 20px rgba(255,170,50,0.35)" : "0 4px 14px rgba(59,111,224,0.3)",
          color: rest.termine ? "#3D2600" : "#FFFFFF",
        }}
      >
        {rest.termine ? "Continuer la séance" : "Terminer le repos"}
      </button>
    </div>
  );
}
