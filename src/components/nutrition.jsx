import { useState } from "react";
import { FACTEURS_ACTIVITE } from "../lib/nutrition";
import { C, FONT_MONO } from "../lib/theme";
import { Card, PillButton } from "./ui";

// Anneau de progression pour un macronutriment (pourcentage de l'objectif atteint au centre).
export function MacroRing({ label, val, obj, color }) {
  const size = 78, r = 32, circ = 2 * Math.PI * r;
  const ratio = obj > 0 ? val / obj : 0;
  const depasse = obj > 0 && val > obj;
  const arc = depasse ? C.red : color;
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", minWidth: 0 }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
          <circle
            cx={size / 2} cy={size / 2} r={r} fill="none" stroke={arc} strokeWidth="8" strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={circ - Math.min(1, ratio) * circ}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className="cw-anneau" style={{ transition: "stroke-dashoffset .4s ease", "--circ": circ }}
          />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 800, color: depasse ? C.red : C.text }}>
          {Math.round(ratio * 100)}%
        </div>
      </div>
      <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 8, fontWeight: 500 }}>{label}</div>
      <div style={{ fontSize: 14, color: C.text, fontWeight: 700, marginTop: 2, whiteSpace: "nowrap" }}>
        {Math.round(val)} / {obj} g
      </div>
    </div>
  );
}

// Barres des calories de la semaine (L → D) ; toucher un jour l'affiche dans la carte au-dessus
export function CaloriesSemaine({ semaine, sel, onSelect }) {
  const { dates, aujourdhui, objectifDu, valeurDu } = semaine;
  const LETTRES = ["L", "M", "M", "J", "V", "S", "D"];
  return (
    <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.08)", cursor: "default" }}>
      <div style={{ fontSize: 14, fontWeight: 800, color: C.text, marginBottom: 12 }}>Calories cette semaine</div>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", height: 84 }}>
        {dates.map((d, i) => {
          const v = valeurDu(d).kcal, obj = objectifDu(d)?.kcal || 0;
          const ratio = obj ? v / obj : 0;
          const futur = d > aujourdhui;
          const estAuj = d === aujourdhui, estSel = d === sel;
          const col = ratio > 1.1 ? C.red : estAuj ? C.amber : ratio >= 0.9 ? C.green : "#7FA0FF";
          return (
            <button key={d} type="button" onClick={() => onSelect(estSel ? aujourdhui : d)} disabled={futur}
              style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, background: "transparent", border: "none", padding: 0, cursor: futur ? "default" : "pointer" }}>
              <div style={{ flex: 1, width: "100%", maxWidth: 34, borderRadius: 9, background: futur ? "transparent" : "rgba(255,255,255,0.06)", position: "relative", overflow: "hidden",
                outline: estSel && !futur ? `1.5px solid ${col}` : "none", outlineOffset: 2 }}>
                {futur ? (
                  <span style={{ position: "absolute", left: 4, right: 4, bottom: 0, height: 3, borderRadius: 2, background: "rgba(255,255,255,0.12)" }} />
                ) : (
                  <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${Math.min(100, ratio * 100)}%`, borderRadius: 9, background: col, opacity: estAuj || estSel ? 1 : 0.75,
                    boxShadow: estAuj ? `0 0 12px ${col}88` : "none", transition: "height .5s ease" }} />
                )}
              </div>
              <span style={{ fontSize: 12, fontWeight: estAuj || estSel ? 900 : 700, color: estSel ? C.text : estAuj ? C.amber : C.textDim }}>{LETTRES[i]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CalculateurCalories({ client, onUtiliser }) {
  const [sexe, setSexe] = useState("homme");
  const [poids, setPoids] = useState(client.poids_actuel || "");
  const [taille, setTaille] = useState(client.taille || "");
  const [age, setAge] = useState(client.age || "");
  const [activite, setActivite] = useState("modere");
  const [objectif, setObjectif] = useState("maintien"); // "deficit" | "maintien" | "surplus"

  const poidsN = parseFloat(poids) || 0;
  const tailleN = parseFloat(taille) || 0;
  const ageN = parseInt(age) || 0;
  const facteur = FACTEURS_ACTIVITE.find((f) => f.key === activite)?.valeur || 1.2;

  const bmr = poidsN && tailleN && ageN
    ? 10 * poidsN + 6.25 * tailleN - 5 * ageN + (sexe === "homme" ? 5 : -161)
    : 0;
  const maintenance = bmr * facteur;
  const ajustement = objectif === "deficit" ? 0.8 : objectif === "surplus" ? 1.15 : 1;
  const resultat = Math.round(maintenance * ajustement);

  return (
    <>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <PillButton active={sexe === "homme"} onClick={() => setSexe("homme")} style={{ flex: 1, textAlign: "center" }}>Homme</PillButton>
        <PillButton active={sexe === "femme"} onClick={() => setSexe("femme")} style={{ flex: 1, textAlign: "center" }}>Femme</PillButton>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 4 }}>Poids (kg)</div>
          <input type="number" value={poids} onChange={(e) => setPoids(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
        </div>
        <div>
          <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 4 }}>Taille (cm)</div>
          <input type="number" value={taille} onChange={(e) => setTaille(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
        </div>
        <div>
          <div style={{ fontSize: 11, color: C.textMuted, marginBottom: 4 }}>Âge</div>
          <input type="number" value={age} onChange={(e) => setAge(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
        </div>
      </div>

      <div style={{ fontSize: 12.5, color: C.textMuted, marginBottom: 6, fontWeight: 600, textTransform: "none" }}>Niveau d'activité</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
        {FACTEURS_ACTIVITE.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setActivite(f.key)}
            style={{
              textAlign: "left", border: `1px solid ${activite === f.key ? C.blue : C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px",
              background: activite === f.key ? C.blueSoft : "transparent", color: activite === f.key ? C.blue : C.text,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 700 }}>{f.label}</div>
            <div style={{ fontSize: 10.5, color: activite === f.key ? C.blue : C.textMuted }}>{f.description}</div>
          </button>
        ))}
      </div>

      <div style={{ fontSize: 12.5, color: C.textMuted, marginBottom: 6, fontWeight: 600, textTransform: "none" }}>Objectif</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <PillButton active={objectif === "deficit"} onClick={() => setObjectif("deficit")} style={{ flex: 1, textAlign: "center" }}>Perte (-20%)</PillButton>
        <PillButton active={objectif === "maintien"} onClick={() => setObjectif("maintien")} style={{ flex: 1, textAlign: "center" }}>Maintien</PillButton>
        <PillButton active={objectif === "surplus"} onClick={() => setObjectif("surplus")} style={{ flex: 1, textAlign: "center" }}>Prise (+15%)</PillButton>
      </div>

      <Card style={{ textAlign: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", marginBottom: 4 }}>Résultat estimé</div>
        <div style={{ fontFamily: FONT_MONO, fontSize: 26, color: C.text, fontWeight: 700 }}>{resultat || "—"} <span style={{ fontSize: 13, color: C.textMuted, fontWeight: 400 }}>kcal / jour</span></div>
        {!resultat && <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>Renseigne poids, taille et âge</div>}
      </Card>

      <button
        onClick={() => resultat && onUtiliser(resultat)}
        disabled={!resultat}
        style={{ width: "100%", background: resultat ? C.blue : C.surface, border: "none", color: resultat ? "#06171F" : C.textDim, borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14 }}
      >
        Utiliser ce résultat
      </button>
    </>
  );
}
