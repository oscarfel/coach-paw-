import { AlertCircle, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { fmtTime, formatDateDisplay } from "../lib/dates";
import { getProgressionColor } from "../lib/muscu";
import { C, FONT_DISPLAY, FONT_MONO } from "../lib/theme";
import { Card, SectionHead } from "./ui";

export function CalendrierSeances({ recentSeances }) {
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);
  const annee = viewDate.getFullYear();
  const mois = viewDate.getMonth();
  const premierJour = new Date(annee, mois, 1);
  const nbJours = new Date(annee, mois + 1, 0).getDate();
  const decalage = (premierJour.getDay() + 6) % 7;

  const seancesParJour = useMemo(() => {
    const map = {};
    for (const s of (recentSeances || [])) {
      const d = new Date(s.date);
      if (d.getFullYear() !== annee || d.getMonth() !== mois) continue;
      const jour = d.getDate();
      if (!map[jour]) map[jour] = [];
      map[jour].push(s);
    }
    return map;
  }, [recentSeances, annee, mois]);

  const cases = [];
  for (let i = 0; i < decalage; i++) cases.push(null);
  for (let j = 1; j <= nbJours; j++) cases.push(j);

  if (selectedDay && seancesParJour[selectedDay]) {
    const seriesBySeanceMap = Object.fromEntries((recentSeances || []).map((s) => [s.id, s.series || []]));
    return (
      <div>
        <button onClick={() => setSelectedDay(null)} style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12, display: "flex", alignItems: "center", gap: 4, marginBottom: 14 }}>
          <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> Retour au calendrier
        </button>
        <div style={{ display: "flex", gap: 14, marginBottom: 12, flexWrap: "wrap" }}>
          <LegendDot color={C.green} label="Progrès" />
          <LegendDot color={C.amber} label="Stagnation" />
          <LegendDot color={C.red} label="Régression" />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {seancesParJour[selectedDay].map((s) => {
            const sIdx = (recentSeances || []).findIndex((rs) => rs.id === s.id);
            return (
              <Card key={s.id} style={{ padding: 14 }}>
                <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 16, color: C.text }}>{s.nom_programme}</div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 10 }}>{formatDateDisplay(s.date)} · {fmtTime(s.duree_secondes || 0)}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {(s.series || []).map((sr, i) => {
                    const couleur = sIdx >= 0 ? getProgressionColor(recentSeances, seriesBySeanceMap, sIdx, sr.exercice_nom, sr.poids, sr.reps) : C.text;
                    return (
                      <div key={i} style={{ fontSize: 12, color: couleur, background: C.surface, borderRadius: 8, padding: "6px 10px", fontFamily: FONT_MONO, fontWeight: 600, display: "flex", justifyContent: "space-between" }}>
                        <span>{sr.exercice_nom}</span>
                        <span>{sr.poids}kg × {sr.reps} <span style={{ color: C.amber, fontWeight: 400 }}>RPE{sr.rpe}</span></span>
                      </div>
                    );
                  })}
                  {(!s.series || s.series.length === 0) && (
                    <div style={{ fontSize: 12, color: C.textDim }}>Aucune série enregistrée</div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <button onClick={() => setViewDate(new Date(annee, mois - 1, 1))} style={{ background: "transparent", border: "none", color: C.textMuted }}>
          <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} />
        </button>
        <div style={{ fontWeight: 800, fontSize: 18, color: C.text, textTransform: "capitalize" }}>
          {viewDate.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
        </div>
        <button onClick={() => setViewDate(new Date(annee, mois + 1, 1))} style={{ background: "transparent", border: "none", color: C.textMuted }}>
          <ChevronRight size={16} />
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
        {["L", "M", "M", "J", "V", "S", "D"].map((l, i) => (
          <div key={i} style={{ fontSize: 10, color: C.textMuted, textAlign: "center", fontWeight: 700 }}>{l}</div>
        ))}
        {cases.map((j, i) => {
          const aUneSeance = j && seancesParJour[j];
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 32 }}>
              {j && (
                <button
                  onClick={() => aUneSeance && setSelectedDay(j)}
                  style={{
                    width: 28, height: 28, borderRadius: "50%", border: "none",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 12, fontFamily: FONT_MONO,
                    background: aUneSeance ? C.blue : "transparent",
                    color: aUneSeance ? "#FFFFFF" : C.textMuted,
                    fontWeight: aUneSeance ? 700 : 400,
                    cursor: aUneSeance ? "pointer" : "default",
                  }}
                >
                  {j}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 10.5, color: C.textDim, marginTop: 10, textAlign: "center" }}>Touche un jour en bleu pour voir le détail de la séance</div>
    </div>
  );
}

// Étiquette orange affichée sur une séance enregistrée automatiquement (le client a
// rempli des séries mais n'a pas appuyé sur « Terminer »). Cliquable : ouvre une explication.
export const EtiquetteNonValidee = ({ onClick }) => (
  <button
    onClick={(e) => { e.stopPropagation(); onClick && onClick(); }}
    style={{ display: "inline-flex", alignItems: "center", gap: 4, marginLeft: 8, verticalAlign: "middle", fontSize: 11.5, fontWeight: 800, color: "#FFB547", background: "rgba(255,150,40,0.14)", border: "1.5px solid rgba(255,150,40,0.85)", boxShadow: "0 0 10px rgba(255,150,40,0.45)", borderRadius: 999, padding: "2px 9px", textTransform: "none", letterSpacing: 0, cursor: "pointer" }}
  >
    <AlertCircle size={12} /> Non validée
  </button>
);

export function PopupSeanceNonValidee({ pourCoach = false, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 180, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 360, textAlign: "left", border: "1.5px solid rgba(255,150,40,0.85)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 0 26px rgba(255,150,40,0.45), 0 14px 36px rgba(0,0,0,0.5)" }} onClick={(e) => e.stopPropagation()}>
        <SectionHead icon={AlertCircle} title="Séance non validée" color="#FFB547" />
        <div style={{ fontSize: 14, color: C.text, lineHeight: 1.55 }}>
          {pourCoach
            ? "Ton client a rempli des séries mais n'a pas appuyé sur « Terminer ». La séance a été enregistrée automatiquement avec tout ce qu'il avait rempli : il peut manquer les dernières séries."
            : "N'oublie pas de valider toute la séance en appuyant sur « Terminer » à la fin ! Cette fois, elle a été enregistrée automatiquement avec les séries que tu avais remplies, mais ton coach peut ne pas avoir tout."}
        </div>
        <button onClick={onClose} style={{ width: "100%", marginTop: 16, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14.5 }}>
          Compris
        </button>
      </Card>
    </div>
  );
}

export const TrophyIcon = ({ color, size = 52 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="trophyBody" x1="14" y1="8" x2="50" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="0.35" stopColor={color} />
        <stop offset="1" stopColor={color} />
      </linearGradient>
      <linearGradient id="trophyShade" x1="0" y1="8" x2="0" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.4" />
      </linearGradient>
    </defs>
    <path d="M19 15 H10 C10 25 13.5 30.5 21.5 32.5" stroke={color} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M45 15 H54 C54 25 50.5 30.5 42.5 32.5" stroke={color} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M17 8 H47 V26 C47 35.5 40.5 41.5 32 41.5 C23.5 41.5 17 35.5 17 26 Z" fill="url(#trophyBody)" />
    <path d="M17 8 H47 V26 C47 35.5 40.5 41.5 32 41.5 C23.5 41.5 17 35.5 17 26 Z" fill="url(#trophyShade)" />
    <path d="M22 12 V26 C22 31 24.5 35 28 37" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M32 15.5 L34.6 21 L40.5 21.7 L36.2 25.7 L37.4 31.5 L32 28.6 L26.6 31.5 L27.8 25.7 L23.5 21.7 L29.4 21 Z" fill="#FFFFFF" fillOpacity="0.92" />
    <rect x="28.5" y="41" width="7" height="8" rx="1.5" fill={color} />
    <rect x="28.5" y="41" width="7" height="8" rx="1.5" fill="url(#trophyShade)" />
    <rect x="20" y="49" width="24" height="7.5" rx="3" fill="url(#trophyBody)" />
    <rect x="20" y="49" width="24" height="7.5" rx="3" fill="url(#trophyShade)" />
  </svg>
);

export const MedalBadge = ({ color, size = 36 }) => {
  const gradId = `trophyGrad-${color.replace("#", "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor={color} stopOpacity="0.6" />
        </linearGradient>
      </defs>
      {/* Anses */}
      <path d="M14 9 C7 9 6 18 11.5 21 C13 21.9 15 21.9 16.5 20.8" stroke={color} strokeWidth="2.3" fill="none" strokeLinecap="round" opacity="0.7" />
      <path d="M34 9 C41 9 42 18 36.5 21 C35 21.9 33 21.9 31.5 20.8" stroke={color} strokeWidth="2.3" fill="none" strokeLinecap="round" opacity="0.7" />
      {/* Coupe */}
      <path d="M14.5 8 H33.5 V15.5 C33.5 23.5 27.8 27.5 24 27.5 C20.2 27.5 14.5 23.5 14.5 15.5 Z" fill={`url(#${gradId})`} stroke={color} strokeWidth="1.4" strokeLinejoin="round" />
      {/* Reflet */}
      <path d="M18.5 11 C17.5 15 18.3 18.5 21 21" stroke="#FFFFFF" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.55" />
      {/* Pied */}
      <rect x="21.3" y="27.5" width="5.4" height="7" fill={color} opacity="0.85" />
      {/* Socle */}
      <rect x="15" y="34.5" width="18" height="4" rx="1.5" fill={color} />
      <rect x="17.5" y="38.7" width="13" height="3" rx="1.3" fill={color} opacity="0.65" />
    </svg>
  );
};

export const LegendDot = ({ color, label }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
    <div style={{ width: 8, height: 8, borderRadius: "50%", background: color, flexShrink: 0 }} />
    <span style={{ fontSize: 11, color: C.textOnBg, fontWeight: 700 }}>{label}</span>
  </div>
);
