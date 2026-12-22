import { CheckCircle2, ChevronRight, ClipboardList, Footprints, Send, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Confettis } from "../components/Confettis";
import { ListeBlocsCourse, SchemaBlocsCourse } from "../components/course";
import { Card, Field, IconBadge, SectionHead } from "../components/ui";
import { COURSE_BLOCS_REPETES, estimerCourse, fmtAllureSec, fmtDureeSec, resumeBloc } from "../lib/course";
import { appShellStyle } from "../lib/layout";
import { inputStyle, ICONE_LIGNE } from "../lib/styles";
import { C } from "../lib/theme";

export function CourseSessionView({ programme, onClose, onSubmit, fireToast }) {
  const blocs = programme.courseBlocs || [];
  const cle = `course_brouillon_${programme.id || programme.nom}`;
  const lire = () => { try { return JSON.parse(localStorage.getItem(cle) || "null") || {}; } catch { return {}; } };
  const init = lire();
  const [distance, setDistance] = useState(init.distance || "");
  const [h, setH] = useState(init.h || "");
  const [m, setM] = useState(init.m || "");
  const [s, setS] = useState(init.s || "");
  const [fcMoy, setFcMoy] = useState(init.fcMoy || "");
  const [fcMax, setFcMax] = useState(init.fcMax || "");
  const [rpe, setRpe] = useState(init.rpe || null);
  const [commentaire, setCommentaire] = useState(init.commentaire || "");
  const [reps, setReps] = useState(init.reps || {});
  const [envoi, setEnvoi] = useState(false);
  const [fini, setFini] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(cle, JSON.stringify({ distance, h, m, s, fcMoy, fcMax, rpe, commentaire, reps })); } catch { /* ignoré */ }
  }, [distance, h, m, s, fcMoy, fcMax, rpe, commentaire, reps]);

  const dureeSec = (parseInt(h, 10) || 0) * 3600 + (parseInt(m, 10) || 0) * 60 + (parseInt(s, 10) || 0);
  const km = parseFloat(String(distance).replace(",", "."));
  const allureSec = km > 0 && dureeSec > 0 ? dureeSec / km : null;
  const blocsRepetes = blocs.filter((b) => COURSE_BLOCS_REPETES.includes(b.type) && b.type !== "course_marche" && Number(b.reps) >= 1);

  const valider = async () => {
    if (!(km > 0) || dureeSec <= 0) { fireToast("Renseigne la distance et le temps"); return; }
    if (!rpe) { fireToast("Indique ton ressenti (1 à 10)"); return; }
    setEnvoi(true);
    const detailReps = [];
    for (const b of blocsRepetes) {
      for (let i = 0; i < (Number(b.reps) || 1); i++) {
        const v = reps[`${b.id}_${i}`];
        if (v) detailReps.push({ bloc: resumeBloc(b), type: b.type, rep: i + 1, valeur: v });
      }
    }
    const ok = await onSubmit({ distanceKm: km, dureeSec, fcMoyenne: parseInt(fcMoy, 10) || null, fcMax: parseInt(fcMax, 10) || null, rpe, commentaire: commentaire.trim() || null, reps: detailReps });
    setEnvoi(false);
    if (ok) { try { localStorage.removeItem(cle); } catch { /* ignoré */ } setFini(true); }
  };

  const champ = { ...inputStyle, textAlign: "center", fontSize: 18, fontWeight: 800, padding: "12px 6px" };
  const { minutes: dureePrevue, km: kmPrevu } = estimerCourse(blocs);

  if (fini) {
    return (
      <div style={{ ...appShellStyle, justifyContent: "center" }}>
        <div style={{ width: "100%", maxWidth: 440, padding: 24, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <Confettis />
          <div className="cw-surgit"><IconBadge icon={CheckCircle2} color="#3AD6A0" size={72} iconSize={36} /></div>
          <div style={{ fontSize: 24, fontWeight: 800, color: C.text }}>Course envoyée à ton coach 💪</div>
          <div style={{ fontSize: 15, color: C.textMuted }}>{String(km).replace(".", ",")} km en {fmtDureeSec(dureeSec)} · {fmtAllureSec(allureSec)}</div>
          <button onClick={onClose} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFF", borderRadius: 14, padding: "13px 28px", fontWeight: 800, fontSize: 15 }}>Retour</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14, textAlign: "left" }}>
      <button onClick={onClose} style={{ alignSelf: "flex-start", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(110,150,255,0.4)", borderRadius: 999, color: C.text, fontWeight: 700, fontSize: 14, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px" }}>
        <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} /> Retour
      </button>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <IconBadge icon={Footprints} color="#3AD6A0" size={48} iconSize={23} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1, color: C.textOnBg }}>{programme.nom}</div>
          <div style={{ fontSize: 13.5, color: C.textOnBgMuted, marginTop: 2 }}>{[dureePrevue ? `≈ ${dureePrevue} min` : null, kmPrevu ? `${String(kmPrevu).replace(".", ",")} km` : null].filter(Boolean).join(" · ") || "Course à pied"}</div>
        </div>
      </div>

      <Card>
        <SectionHead icon={ClipboardList} title="Ta séance" color="#3AD6A0" />
        <SchemaBlocsCourse blocs={blocs} />
        <div style={{ marginTop: 12 }}><ListeBlocsCourse blocs={blocs} /></div>
        {programme.courseConsigne && <div style={{ marginTop: 12, fontSize: 14, color: C.text, background: "rgba(140,190,255,0.08)", border: "1px solid rgba(140,190,255,0.35)", borderRadius: 12, padding: "10px 12px" }}><MessageCircle size={14} color="#8CBEFF" style={ICONE_LIGNE} />{programme.courseConsigne}</div>}
        <div style={{ fontSize: 12.5, color: C.textDim, marginTop: 10 }}>Fais ta séance avec ta montre, puis remplis ton résultat ci-dessous.</div>
      </Card>

      <Card style={{ border: "1.5px solid rgba(140,190,255,0.85)", boxShadow: "0 0 22px rgba(120,170,255,0.4), 0 10px 28px rgba(0,0,0,0.45)" }}>
        <SectionHead icon={CheckCircle2} title="Ton résultat" />
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="Distance (km)"><input type="number" inputMode="decimal" style={champ} value={distance} onChange={(e) => setDistance(e.target.value)} placeholder="5,2" /></Field>
          <Field label="Temps total">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input type="number" inputMode="numeric" style={champ} value={h} onChange={(e) => setH(e.target.value)} placeholder="h" aria-label="Heures" />
              <input type="number" inputMode="numeric" style={champ} value={m} onChange={(e) => setM(e.target.value)} placeholder="min" aria-label="Minutes" />
              <input type="number" inputMode="numeric" style={champ} value={s} onChange={(e) => setS(e.target.value)} placeholder="s" aria-label="Secondes" />
            </div>
          </Field>
          {allureSec && <div style={{ fontSize: 14, color: C.textMuted }}>Allure moyenne : <b style={{ color: "#3AD6A0", fontSize: 17 }}>{fmtAllureSec(allureSec)}</b></div>}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <Field label="FC moyenne (optionnel)"><input type="number" inputMode="numeric" style={champ} value={fcMoy} onChange={(e) => setFcMoy(e.target.value)} placeholder="bpm" /></Field>
            <Field label="FC max (optionnel)"><input type="number" inputMode="numeric" style={champ} value={fcMax} onChange={(e) => setFcMax(e.target.value)} placeholder="bpm" /></Field>
          </div>

          {blocsRepetes.map((b) => (
            <Field key={b.id} label={`Détail · ${resumeBloc(b)}`}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))", gap: 6 }}>
                {Array.from({ length: Math.min(30, Number(b.reps) || 1) }).map((_, i) => (
                  <input key={i} style={{ ...inputStyle, padding: "9px 8px", fontSize: 14, textAlign: "center" }} value={reps[`${b.id}_${i}`] || ""} onChange={(e) => setReps((r) => ({ ...r, [`${b.id}_${i}`]: e.target.value }))} placeholder={`#${i + 1} ${b.effortUnite === "m" || b.effortUnite === "km" ? "temps" : "allure"}`} />
                ))}
              </div>
            </Field>
          ))}

          <Field label="Ressenti de la séance">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 4 }}>
              {Array.from({ length: 10 }).map((_, i) => {
                const v = i + 1;
                const col = v <= 4 ? "#3AD6A0" : v <= 7 ? "#F5B833" : "#FF5D6C";
                const sel = rpe === v;
                return <button key={v} onClick={() => setRpe(v)} style={{ aspectRatio: "1 / 1", borderRadius: 10, fontWeight: 800, fontSize: 14, color: sel ? "#06171F" : col, background: sel ? col : `${col}14`, border: `1px solid ${col}${sel ? "" : "66"}`, boxShadow: sel ? `0 0 12px ${col}88` : "none", padding: 0 }}>{v}</button>;
              })}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: C.textDim, marginTop: 4 }}><span>Très facile</span><span>Maximal</span></div>
          </Field>
          <Field label="Commentaire (optionnel)">
            <textarea style={{ ...inputStyle, minHeight: 64, resize: "vertical" }} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Sensations, douleurs, météo…" />
          </Field>
          <button onClick={valider} disabled={envoi} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 6px 22px rgba(59,111,224,0.5)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "15px", fontWeight: 800, fontSize: 15.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: envoi ? 0.6 : 1 }}>
            <Send size={17} /> {envoi ? "Envoi..." : "Terminer et envoyer au coach"}
          </button>
        </div>
      </Card>
    </div>
  );
}
