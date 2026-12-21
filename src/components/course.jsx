import { Check, Edit3, Heart, MessageCircle } from "lucide-react";
import { useState } from "react";
import { COURSE_TYPES_BLOC, COURSE_ZONES, estimerCourse, fmtAllureSec, fmtDureeSec, resumeBloc } from "../lib/course";
import { formatDateDisplay } from "../lib/dates";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL } from "../lib/jours";
import { C } from "../lib/theme";
import { Card } from "./ui";
import { ICONE_LIGNE } from "../lib/styles";

export function ZonePastille({ zone, taille = "normal" }) {
  const [ouvert, setOuvert] = useState(false);
  const z = COURSE_ZONES[zone];
  if (!z) return null;
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOuvert(true); }}
        style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: taille === "petit" ? 11.5 : 12.5, fontWeight: 800, color: z.color, background: `${z.color}1A`, border: `1px solid ${z.color}88`, borderRadius: 999, padding: taille === "petit" ? "2px 8px" : "3px 10px", boxShadow: `0 0 8px ${z.color}44`, cursor: "pointer" }}>
        {z.label} · {z.nom} <span style={{ width: 15, height: 15, borderRadius: "50%", border: `1.5px solid ${z.color}`, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900 }}>i</span>
      </button>
      {ouvert && (
        <div style={{ position: "fixed", inset: 0, zIndex: 260, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={(e) => { e.stopPropagation(); setOuvert(false); }}>
          <Card style={{ width: "100%", maxWidth: 340, textAlign: "left", border: `1.5px solid ${z.color}`, boxShadow: `0 0 26px ${z.color}66, 0 14px 36px rgba(0,0,0,0.5)` }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: z.color }}>{z.label} · {z.fc}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: C.text, marginTop: 2 }}>{z.nom}</div>
            <div style={{ fontSize: 14.5, color: C.text, lineHeight: 1.55, marginTop: 10 }}>{z.info}</div>
            <button onClick={() => setOuvert(false)} style={{ width: "100%", marginTop: 16, background: C.blue, backgroundImage: "linear-gradient(135deg,#33ADFF,#0077E0)", border: "none", color: "#FFF", borderRadius: 12, padding: "12px", fontWeight: 800 }}>Compris</button>
          </Card>
        </div>
      )}
    </>
  );
}

// Schéma visuel des blocs (barres colorées par intensité, largeur ≈ durée)
export function SchemaBlocsCourse({ blocs, hauteur = 34 }) {
  const morceaux = [];
  for (const b of blocs || []) {
    const t = COURSE_TYPES_BLOC[b.type] || COURSE_TYPES_BLOC.footing;
    const reps = Math.max(1, Math.min(20, Number(b.reps) || 1));
    const { minutes: dEffort } = estimerCourse([{ ...b, reps: 1, recup: 0 }]);
    const dRecup = Number(b.recup) ? (b.recupUnite === "s" ? Number(b.recup) / 60 : Number(b.recup)) : 0;
    for (let i = 0; i < reps; i++) {
      morceaux.push({ w: Math.max(0.6, dEffort || 1), h: 0.35 + t.niveau * 0.16, c: t.color });
      if (dRecup && i < reps - 1) morceaux.push({ w: Math.max(0.4, dRecup), h: 0.28, c: "#3AD6A0" });
    }
  }
  const total = morceaux.reduce((a, m) => a + m.w, 0) || 1;
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: hauteur, width: "100%" }} aria-hidden>
      {morceaux.map((m, i) => (
        <span key={i} style={{ flex: `${m.w / total} 0 0`, minWidth: 3, height: `${Math.min(1, m.h) * 100}%`, background: m.c, borderRadius: "4px 4px 2px 2px", boxShadow: `0 0 6px ${m.c}55` }} />
      ))}
    </div>
  );
}

export function PastillesCourse({ blocs }) {
  const { minutes, km } = estimerCourse(blocs);
  const chip = { fontSize: 12, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "3px 9px" };
  return (
    <>
      <span style={{ ...chip, color: "#3AD6A0", background: "rgba(58,214,160,0.12)" }}>Course</span>
      {minutes > 0 && <span style={chip}>≈ {minutes} min</span>}
      {km && <span style={chip}>{String(km).replace(".", ",")} km</span>}
    </>
  );
}

export function ListeBlocsCourse({ blocs }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {(blocs || []).map((b, i) => {
        const t = COURSE_TYPES_BLOC[b.type] || COURSE_TYPES_BLOC.footing;
        return (
          <div key={b.id || i} style={{ display: "flex", gap: 12, alignItems: "stretch", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: "10px 12px" }}>
            <span style={{ width: 4, borderRadius: 4, background: t.color, boxShadow: `0 0 8px ${t.color}`, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: t.color }}>{t.label}</span>
                {b.zone && <ZonePastille zone={b.zone} taille="petit" />}
              </div>
              <div style={{ fontSize: 15.5, fontWeight: 800, color: C.text, marginTop: 3 }}>{resumeBloc(b)}</div>
              {b.allure && <div style={{ fontSize: 13, color: C.textMuted, marginTop: 2 }}>Allure : <b style={{ color: C.text }}>{b.allure}</b></div>}
              {Array.isArray(b.exercices) && b.exercices.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6 }}>
                  {b.exercices.map((ex) => <span key={ex} style={{ fontSize: 12, fontWeight: 700, color: C.text, background: `${t.color}1A`, border: `1px solid ${t.color}55`, borderRadius: 999, padding: "3px 9px" }}>{ex}</span>)}
                </div>
              )}
              {b.consigne && <div style={{ fontSize: 13, color: C.textMuted, marginTop: 4 }}>{b.consigne}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Les 4 semaines d'un plan, séance par séance. plan : [{ semaine, jour, nom, blocs, fait? }]
export function PlanSemaines({ plan, onOuvrir, semaineCourante = null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {[1, 2, 3, 4].map((w) => {
        const seances = plan.map((s, idx) => ({ ...s, idx })).filter((s) => s.semaine === w).sort((a, b) => JOURS_SEMAINE.indexOf(a.jour) - JOURS_SEMAINE.indexOf(b.jour));
        const totalMin = seances.reduce((t, s) => t + estimerCourse(s.blocs).minutes, 0);
        const enCours = semaineCourante === w;
        return (
          <div key={w} style={{ borderRadius: 16, padding: 12, background: w === 4 ? "rgba(245,184,51,0.06)" : "rgba(255,255,255,0.03)", border: `1.5px solid ${enCours ? "#3AD6A0" : w === 4 ? "rgba(245,184,51,0.4)" : "rgba(255,255,255,0.08)"}`, boxShadow: enCours ? "0 0 14px rgba(58,214,160,0.3)" : "none" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: enCours ? "#3AD6A0" : w === 4 ? "#F5B833" : C.text }}>Semaine {w}{w === 4 ? " · allégée" : ""}{enCours ? " · en cours" : ""}</div>
              <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700 }}>≈ {totalMin} min</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {seances.map((s) => {
                const principal = s.blocs.find((b) => !["echauffement", "retour_calme", "prepa"].includes(b.type)) || s.blocs[0];
                return (
                  <button key={s.idx} type="button" onClick={() => onOuvrir && onOuvrir(s.idx)} style={{ display: "grid", gridTemplateColumns: "40px 1fr auto", gap: 10, alignItems: "center", textAlign: "left", padding: "9px 10px", borderRadius: 12, cursor: "pointer",
                    background: "rgba(255,255,255,0.04)", border: `1px solid ${s.fait ? "rgba(58,214,160,0.55)" : "rgba(255,255,255,0.07)"}` }}>
                    <span style={{ fontSize: 12.5, fontWeight: 800, color: "#F5B833" }}>{s.jour ? JOURS_SEMAINE_LABEL[s.jour] : "—"}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>{String(s.nom).split(" · ")[0]}</span>
                        {principal?.zone && COURSE_ZONES[principal.zone] && <span style={{ fontSize: 11, fontWeight: 800, color: COURSE_ZONES[principal.zone].color }}>Z{principal.zone.slice(1)}</span>}
                      </div>
                      <div style={{ fontSize: 12, color: C.textMuted, margin: "1px 0 5px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.blocs.filter((b) => !["echauffement", "retour_calme", "prepa"].includes(b.type)).map(resumeBloc).join(" + ") || resumeBloc(s.blocs[0] || {})}</div>
                      <SchemaBlocsCourse blocs={s.blocs} hauteur={12} />
                    </div>
                    {s.fait ? <Check size={16} color={C.green} /> : <Edit3 size={15} color={C.textDim} />}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ResultatCourseCoach({ seance, precedente, programme }) {
  const km = Number(seance.distance_km) || 0;
  const allure = km > 0 && seance.duree_secondes ? seance.duree_secondes / km : null;
  const allurePrec = precedente && Number(precedente.distance_km) > 0 && precedente.duree_secondes ? precedente.duree_secondes / Number(precedente.distance_km) : null;
  const ecart = allure && allurePrec ? Math.round(allure - allurePrec) : null;
  const { minutes: prevuMin, km: prevuKm } = estimerCourse(programme?.course_blocs || programme?.courseBlocs || []);
  const rpe = Number(seance.rpe_seance) || null;
  const colRpe = !rpe ? C.textMuted : rpe <= 4 ? C.green : rpe <= 7 ? "#F5B833" : C.red;
  const tuile = (label, val, col = C.text) => (
    <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: 14, padding: "10px 8px", textAlign: "center" }}>
      <div style={{ fontSize: 19, fontWeight: 800, color: col }}>{val}</div>
      <div style={{ fontSize: 11.5, color: C.textMuted }}>{label}</div>
    </div>
  );
  return (
    <Card style={{ padding: 16, textAlign: "left" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 8 }}>
        <div style={{ fontSize: 19, fontWeight: 800, color: C.text }}>{formatDateDisplay(String(seance.date).slice(0, 10))}</div>
        {rpe && <span style={{ fontSize: 13, fontWeight: 800, color: colRpe, background: `${colRpe}1A`, border: `1px solid ${colRpe}66`, borderRadius: 999, padding: "4px 11px" }}>Ressenti {rpe}/10</span>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {tuile("km", km ? String(km).replace(".", ",") : "–")}
        {tuile("temps", fmtDureeSec(seance.duree_secondes))}
        {tuile("allure", allure ? fmtAllureSec(allure).replace("/km", "") : "–", "#3AD6A0")}
      </div>
      {(prevuMin || prevuKm) && (
        <div style={{ fontSize: 13, color: C.textMuted, marginTop: 10 }}>
          Prévu : {[prevuKm ? `${String(prevuKm).replace(".", ",")} km` : null, prevuMin ? `≈ ${prevuMin} min` : null].filter(Boolean).join(" · ")}
          {" · "}Réalisé : {[km ? `${String(km).replace(".", ",")} km` : null, seance.duree_secondes ? `${Math.round(seance.duree_secondes / 60)} min` : null].filter(Boolean).join(" · ")}
        </div>
      )}
      {ecart != null && (
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6, color: ecart < 0 ? C.green : ecart > 0 ? C.red : "#F5B833" }}>
          {ecart < 0 ? `▲ ${Math.abs(ecart)} s/km plus rapide` : ecart > 0 ? `▼ ${ecart} s/km plus lent` : "= même allure"} que la séance du {formatDateDisplay(String(precedente.date).slice(0, 10))}
        </div>
      )}
      {(seance.fc_moyenne || seance.fc_max) && (
        <div style={{ fontSize: 13.5, color: C.text, marginTop: 8 }}><Heart size={14} color="#FF6B84" style={ICONE_LIGNE} />FC moy. <b>{seance.fc_moyenne || "–"}</b> · max <b>{seance.fc_max || "–"}</b> bpm</div>
      )}
      {Array.isArray(seance.course_reps) && seance.course_reps.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: C.textMuted, marginBottom: 6 }}>Détail des répétitions</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {seance.course_reps.map((r, i) => (
              <span key={i} style={{ fontSize: 12.5, fontWeight: 700, color: C.text, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "4px 9px" }}>#{r.rep} {r.valeur}</span>
            ))}
          </div>
        </div>
      )}
      {seance.commentaire && <div style={{ marginTop: 10, fontSize: 13.5, color: C.text, background: "rgba(102,194,255,0.08)", border: "1px solid rgba(102,194,255,0.3)", borderRadius: 12, padding: "9px 11px" }}><MessageCircle size={14} color="#66C2FF" style={ICONE_LIGNE} />{seance.commentaire}</div>}
      {seance.enregistree_auto && <div style={{ marginTop: 8, fontSize: 12.5, color: "#FFB547" }}>Non validée par le client</div>}
    </Card>
  );
}
