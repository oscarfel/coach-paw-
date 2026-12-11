import { Camera, ChevronRight, ClipboardList, Plus, Send, TrendingDown, TrendingUp, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckinSlider, MensurationsCard, PhotoTile } from "../components/bilans";
import { Card, PillButton, SectionLabel } from "../components/ui";
import { PHOTO_CATS } from "../lib/bilans";
import { formatDateDisplay, todayIso } from "../lib/dates";
import { C, FONT_BODY, FONT_DISPLAY, FONT_MONO } from "../lib/theme";

export function Bilans({ weightHistory, addWeightEntry, photosHistory, uploadPhotoBilan, uploadingPhotoKey, checkins, addCheckin, mensurationsHistory, addMensuration }) {
  const [newWeight, setNewWeight] = useState("");
  const [showPhotoHistory, setShowPhotoHistory] = useState(false);
  const [showBilanForm, setShowBilanForm] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(null);

  const photosActuelles = useMemo(() => {
    const moisEnCours = todayIso().slice(0, 7);
    const latest = {};
    for (const p of photosHistory) {
      if (p.mois !== moisEnCours) continue;
      if (!latest[p.categorie]) latest[p.categorie] = p.url;
    }
    return latest;
  }, [photosHistory]);

  const photosParMois = useMemo(() => {
    const groups = {};
    for (const p of photosHistory) {
      const monthKey = p.date.slice(0, 7); // YYYY-MM
      if (!groups[monthKey]) groups[monthKey] = [];
      groups[monthKey].push(p);
    }
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [photosHistory]);

  const formatMonthLabel = (monthKey) => {
    const [y, m] = monthKey.split("-");
    const d = new Date(Number(y), Number(m) - 1, 1);
    const label = d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    return label.charAt(0).toUpperCase() + label.slice(1);
  };
  const emptyForm = {
    sensationForce: 3,
    exerciceProbleme: "",
    ecartsNutrition: 0,
    descriptionEcarts: "",
    heuresSommeil: "",
    satisfaction: 3,
    satisfactionRaison: "",
    centPourcent: null,
    pourquoiPasCent: "",
    estimationPourcentage: "",
    motivation: 3,
    commentaire: "",
  };
  // Brouillon du bilan persisté : si le client quitte l'app en cours de rédaction (ou que
  // l'app se ferme en arrière-plan), il retrouve ce qu'il avait déjà écrit en revenant,
  // au lieu de devoir tout retaper avant de pouvoir l'envoyer à son coach.
  const BILAN_DRAFT_KEY = "bilan_draft_form";
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem(BILAN_DRAFT_KEY);
      if (saved) return { ...emptyForm, ...JSON.parse(saved) };
    } catch { /* ignore */ }
    return emptyForm;
  });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    localStorage.setItem(BILAN_DRAFT_KEY, JSON.stringify(form));
  }, [form]);

  const submitWeight = () => {
    const w = parseFloat(newWeight);
    if (!w) return;
    addWeightEntry(w);
    setNewWeight("");
  };

  const submitCheckin = () => {
    if (form.centPourcent === null) {
      setFormError("Réponds à la question \"As-tu été à 100% cette semaine ?\" avant d'envoyer.");
      return;
    }
    if (!form.pourquoiPasCent.trim()) {
      setFormError("Explique pourquoi avant d'envoyer le bilan.");
      return;
    }
    if (!form.satisfactionRaison.trim()) {
      setFormError("Explique ta satisfaction de la semaine avant d'envoyer le bilan.");
      return;
    }
    setFormError("");
    // Date au format ISO (comme pour les séances) : un format "JJ/MM/AAAA" stocké tel quel
    // se fait reparser jour/mois inversés partout ailleurs (tri, affichage), ce qui faisait
    // apparaître un bilan comme plus récent qu'il ne l'était réellement.
    addCheckin({ ...form, date: todayIso() });
    setForm(emptyForm);
    localStorage.removeItem(BILAN_DRAFT_KEY);
    setShowBilanForm(false);
  };

  const dernierPoids = weightHistory.length ? weightHistory[weightHistory.length - 1].poids : null;
  const premierPoids = weightHistory.length ? weightHistory[0].poids : null;
  const delta = dernierPoids != null && premierPoids != null ? dernierPoids - premierPoids : null;
  const fmtKg = (n) => Number(n).toFixed(1).replace(".", ",");
  const nbPhotosMois = PHOTO_CATS.filter((c) => photosActuelles[c.key]).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div style={{ fontFamily: FONT_BODY, fontSize: 13.5, color: C.textOnBgMuted, fontWeight: 600 }}>Suivi · {weightHistory.length} pesée{weightHistory.length > 1 ? "s" : ""}</div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 28, color: C.textOnBg }}>Bilans</div>
      </div>

      {/* Poids actuel + évolution */}
      {dernierPoids != null && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontSize: 60, fontWeight: 800, color: C.text, lineHeight: 1 }}>{fmtKg(dernierPoids)}</span>
            <span style={{ fontSize: 22, fontWeight: 700, color: C.textMuted }}>kg</span>
          </div>
          {delta != null && weightHistory.length > 1 && (
            <div style={{ background: "rgba(245,184,51,0.2)", border: "1px solid rgba(245,184,51,0.5)", color: "#F8D27A", borderRadius: 12, padding: "7px 12px", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
              {delta <= 0 ? <TrendingDown size={15} /> : <TrendingUp size={15} />} {fmtKg(Math.abs(delta))} kg
            </div>
          )}
        </div>
      )}

      {/* Courbe de poids */}
      <Card style={{ padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <span style={{ fontSize: 15, fontWeight: 600, color: C.textMuted }}>Poids</span>
          {weightHistory.length > 1 && <span style={{ fontSize: 13, fontWeight: 700, color: "#F5C542" }}>Depuis le {weightHistory[0].date}</span>}
        </div>
        <div style={{ height: 190, marginBottom: 14 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={weightHistory} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="wgrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4C7DF0" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#4C7DF0" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="wstroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#7FA0FF" />
                  <stop offset="100%" stopColor="#F5C542" />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: C.textDim }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={28} />
              <YAxis orientation="right" domain={["dataMin - 1", "dataMax + 1"]} tick={{ fontSize: 11, fill: C.textDim }} axisLine={false} tickLine={false} width={34} tickFormatter={(v) => Math.round(v)} />
              <Tooltip contentStyle={{ background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 12, fontSize: 13 }} labelStyle={{ color: C.textMuted }} />
              <Area
                type="monotone" dataKey="poids" stroke="url(#wstroke)" strokeWidth={3.5} fill="url(#wgrad)"
                dot={(pr) => (pr.index === weightHistory.length - 1
                  ? <circle key={pr.index} cx={pr.cx} cy={pr.cy} r={7} fill="#FFFFFF" stroke="#F5C542" strokeWidth={4} />
                  : <g key={pr.index} />)}
                activeDot={{ r: 6, fill: "#FFFFFF", stroke: "#4C7DF0", strokeWidth: 3 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <input type="number" step="0.1" placeholder="Poids de la semaine (kg)" value={newWeight} onChange={(e) => setNewWeight(e.target.value)} style={{ flex: 1, border: "1px solid rgba(255,255,255,0.12)", padding: "13px 14px", color: C.text, fontSize: 14.5 }} />
          <button onClick={submitWeight} style={{ background: C.blue, border: "none", borderRadius: 14, padding: "0 20px", color: "#FFFFFF", fontWeight: 700, fontSize: 14.5 }}>
            Ajouter
          </button>
        </div>
      </Card>

      {/* Repères rapides */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, padding: 16 }}>
          <div style={{ fontSize: 13.5, color: C.textMuted, fontWeight: 500 }}>Bilans envoyés</div>
          <div style={{ marginTop: 6 }}>
            <span style={{ fontSize: 34, fontWeight: 800, color: C.text }}>{checkins.length}</span>
          </div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, padding: 16 }}>
          <div style={{ fontSize: 13.5, color: C.textMuted, fontWeight: 500 }}>Photos du mois</div>
          <div style={{ marginTop: 6 }}>
            <span style={{ fontSize: 34, fontWeight: 800, color: C.text }}>{nbPhotosMois}</span>
            <span style={{ fontSize: 16, fontWeight: 600, color: C.textMuted }}> / {PHOTO_CATS.length}</span>
          </div>
        </div>
      </div>

      {/* Check-in hebdo : carte résumé, le formulaire s'ouvre au clic */}
      {(() => {
        const brouillon = JSON.stringify(form) !== JSON.stringify(emptyForm);
        const dernier = checkins.length ? checkins[checkins.length - 1] : null;
        return (
          <button
            onClick={() => setShowBilanForm(true)}
            style={{
              width: "100%", textAlign: "left", cursor: "pointer", padding: 18, borderRadius: 24,
              background: "linear-gradient(135deg, rgba(76,125,240,0.28), rgba(26,34,74,0.9) 60%)",
              border: "1px solid rgba(76,125,240,0.45)",
              boxShadow: "0 10px 28px rgba(0,0,0,0.4), 0 0 22px rgba(59,111,224,0.2)",
              display: "flex", alignItems: "center", gap: 14, color: C.text,
            }}
          >
            <div style={{ width: 50, height: 50, borderRadius: 16, background: "rgba(76,125,240,0.25)", border: "1px solid rgba(76,125,240,0.5)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <ClipboardList size={24} color="#9DB8FF" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: C.text }}>Bilan de la semaine</div>
              <div style={{ fontSize: 13, color: C.textMuted, marginTop: 3 }}>
                {brouillon ? "Brouillon en cours · reprends où tu t'es arrêté" : dernier ? `Dernier envoi : ${dernier.date}` : "Prends 2 minutes pour faire le point"}
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                {["Sensation de force", "Satisfaction", "Sommeil"].map((t) => (
                  <span key={t} style={{ fontSize: 12, fontWeight: 600, color: "#B9C4E0", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "4px 10px" }}>{t}</span>
                ))}
                <span style={{ fontSize: 12, fontWeight: 700, color: "#F8D27A", background: "rgba(245,184,51,0.16)", borderRadius: 999, padding: "4px 10px" }}>+ 6 questions</span>
              </div>
            </div>
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: C.blue, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 4px 14px rgba(76,125,240,0.55)" }}>
              <Plus size={22} color="#FFFFFF" strokeWidth={3} />
            </div>
          </button>
        );
      })()}

      {showBilanForm && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(2,4,14,0.75)", zIndex: 130, display: "flex", alignItems: "flex-end", justifyContent: "center" }}
          onClick={() => setShowBilanForm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%", maxWidth: 520, maxHeight: "92vh", overflowY: "auto",
              background: "linear-gradient(180deg, #151D42, #0B1230)", borderRadius: "28px 28px 0 0",
              border: "1px solid rgba(76,125,240,0.35)", borderBottom: "none", padding: "20px 20px 28px",
              boxShadow: "0 -12px 40px rgba(0,0,0,0.5)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800, color: C.text }}>Bilan de la semaine</div>
              <button onClick={() => setShowBilanForm(false)} style={{ width: 36, height: 36, borderRadius: "50%", background: "rgba(255,255,255,0.08)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", color: C.text }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: 13, color: C.textMuted, marginBottom: 18 }}>Tes réponses sont enregistrées en brouillon si tu quittes.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <CheckinSlider label="Sensation de force" value={form.sensationForce} onChange={(v) => setForm({ ...form, sensationForce: v })} emojis={["🪫", "😓", "🙂", "💪", "🔥"]} />

          <div>
            <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>Un exercice t'a posé problème ?</div>
            <input type="text" value={form.exerciceProbleme} onChange={(e) => setForm({ ...form, exerciceProbleme: e.target.value })} placeholder="ex : douleur épaule sur développé couché" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 13 }} />
          </div>

          <div>
            <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>Écarts nutritionnels cette semaine</div>
            <div style={{ display: "flex", gap: 8 }}>
              {["0", "1", "2", "3+"].map((label, idx) => (
                <button
                  key={label}
                  onClick={() => setForm({ ...form, ecartsNutrition: idx })}
                  style={{
                    flex: 1, padding: "9px 0", borderRadius: 10, fontWeight: 700, fontSize: 13,
                    border: `1px solid ${form.ecartsNutrition === idx ? C.blue : C.cardBorderLight}`,
                    background: form.ecartsNutrition === idx ? C.blueSoft : C.surface,
                    color: form.ecartsNutrition === idx ? C.blue : C.textMuted,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {form.ecartsNutrition > 0 && (
            <div>
              <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>Qu'as-tu mangé en dehors du plan ?</div>
              <textarea rows={2} value={form.descriptionEcarts} onChange={(e) => setForm({ ...form, descriptionEcarts: e.target.value })} placeholder="ex : fast food samedi soir" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 13, resize: "none" }} />
            </div>
          )}

          <div>
            <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>Heures de sommeil moyennes / nuit</div>
            <input type="number" step="0.5" min="0" max="14" value={form.heuresSommeil} onChange={(e) => setForm({ ...form, heuresSommeil: e.target.value })} placeholder="ex : 7.5" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
          </div>

          <CheckinSlider label="Satisfaction de la semaine" value={form.satisfaction} onChange={(v) => setForm({ ...form, satisfaction: v })} emojis={["😞", "😕", "🙂", "😄", "🤩"]} />
          <div>
            <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>Pourquoi es-tu (ou pas) satisfait(e) de ta semaine ?</div>
            <textarea rows={2} value={form.satisfactionRaison} onChange={(e) => setForm({ ...form, satisfactionRaison: e.target.value })} placeholder="explique en quelques mots..." style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 13, resize: "none" }} />
          </div>

          <div>
            <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>As-tu été à 100% cette semaine (entraînement / alimentation / sommeil) ?</div>
            <div style={{ display: "flex", gap: 8 }}>
              <PillButton active={form.centPourcent === true} onClick={() => setForm({ ...form, centPourcent: true })} style={{ flex: 1, textAlign: "center" }}>Oui</PillButton>
              <PillButton active={form.centPourcent === false} onClick={() => setForm({ ...form, centPourcent: false })} style={{ flex: 1, textAlign: "center" }}>Non</PillButton>
            </div>
          </div>

          {form.centPourcent !== null && (
            <div>
              <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>Pourquoi ?</div>
              <input type="text" value={form.pourquoiPasCent} onChange={(e) => setForm({ ...form, pourquoiPasCent: e.target.value })} placeholder={form.centPourcent ? "ex : tout a été respecté à la lettre" : "ex : voyage professionnel, manque de temps..."} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 13 }} />
            </div>
          )}

          {form.centPourcent === false && (
            <div>
              <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>À combien tu t'estimes ? (%)</div>
              <input type="number" min="0" max="100" value={form.estimationPourcentage} onChange={(e) => setForm({ ...form, estimationPourcentage: e.target.value })} placeholder="ex : 70" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 13, fontFamily: FONT_MONO }} />
            </div>
          )}

          <CheckinSlider label="Motivation" value={form.motivation} onChange={(v) => setForm({ ...form, motivation: v })} emojis={["🥱", "😐", "🙂", "😃", "🚀"]} />

          <div>
            <div style={{ fontSize: 13, color: C.text, fontWeight: 600, marginBottom: 6 }}>Commentaire libre pour ton coach</div>
            <textarea rows={3} value={form.commentaire} onChange={(e) => setForm({ ...form, commentaire: e.target.value })} placeholder="Comment s'est passée ta semaine ?" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 13, resize: "none" }} />
          </div>

          {formError && (
            <div style={{ fontSize: 12.5, color: C.red, background: C.redSoft, borderRadius: 10, padding: "8px 12px" }}>
              {formError}
            </div>
          )}

          <button onClick={submitCheckin} style={{ background: C.blue, border: "none", color: "#02071A", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 13.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <Send size={16} /> Envoyer le bilan de semaine
          </button>
        </div>
          </div>
        </div>
      )}

      {/* Photos */}
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <SectionLabel icon={Camera}>Bilan photo</SectionLabel>
          {photosHistory.length > 0 && (
            <button onClick={() => setShowPhotoHistory(true)} style={{ background: C.blueSoft, border: `1px solid ${C.blueBorder}`, borderRadius: 999, padding: "6px 14px", color: "#7FA0FF", fontSize: 13, fontWeight: 700 }}>
              Historique
            </button>
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <span style={{ fontSize: 13.5, color: C.textMuted }}>Ce mois-ci</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{nbPhotosMois} / {PHOTO_CATS.length}</span>
        </div>
        <div style={{ height: 8, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginBottom: 16 }}>
          <div style={{ height: "100%", width: `${(nbPhotosMois / PHOTO_CATS.length) * 100}%`, borderRadius: 999, background: "linear-gradient(90deg, #4C7DF0, #F5C542)", transition: "width .4s ease" }} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {PHOTO_CATS.map((c) => (
            <PhotoTile
              key={c.key}
              cat={c}
              url={photosActuelles[c.key]}
              uploading={uploadingPhotoKey === c.key}
              onChange={(k, file) => uploadPhotoBilan(k, file)}
            />
          ))}
        </div>
      </Card>

      {showPhotoHistory && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 130, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
          onClick={() => { setShowPhotoHistory(false); setSelectedMonth(null); }}
        >
          <Card style={{ width: "100%", maxWidth: 420, maxHeight: "80vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            {!selectedMonth ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <SectionLabel icon={Camera}>Historique par mois</SectionLabel>
                  <button onClick={() => setShowPhotoHistory(false)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {photosParMois.map(([monthKey, photosOfMonth]) => (
                    <button
                      key={monthKey}
                      onClick={() => setSelectedMonth(monthKey)}
                      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 12, padding: "12px 14px" }}
                    >
                      <span style={{ color: C.text, fontWeight: 700, fontSize: 14 }}>{formatMonthLabel(monthKey)}</span>
                      <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.textMuted, fontSize: 12 }}>
                        {photosOfMonth.length} photo{photosOfMonth.length > 1 ? "s" : ""} <ChevronRight size={14} />
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <button onClick={() => setSelectedMonth(null)} style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
                    <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> {formatMonthLabel(selectedMonth)}
                  </button>
                  <button onClick={() => { setShowPhotoHistory(false); setSelectedMonth(null); }} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
                  {photosParMois.find(([k]) => k === selectedMonth)[1].map((p) => (
                    <div key={p.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <div style={{ width: "100%", aspectRatio: "3/4", borderRadius: 10, background: `url(${p.url}) center/cover`, border: `1px solid ${C.cardBorderLight}` }} />
                      <div style={{ fontSize: 10.5, color: C.textDim, textAlign: "center" }}>
                        {PHOTO_CATS.find((c) => c.key === p.categorie)?.nom || p.categorie} · {formatDateDisplay(p.date)}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      <MensurationsCard mensurationsHistory={mensurationsHistory} addMensuration={addMensuration} />

      {checkins.length > 0 && (
        <Card>
          <SectionLabel icon={ClipboardList}>Historique des bilans</SectionLabel>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {checkins.slice().reverse().map((c, i) => (
              <div key={i} style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "12px 14px" }}>
                <div style={{ fontSize: 14.5, color: C.text, fontWeight: 700, marginBottom: 8 }}>{c.date}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {[
                    [`Force ${c.sensationForce}/5`, "#7FA0FF"],
                    [`Satisfaction ${c.satisfaction}/5`, "#F5C542"],
                    [`Sommeil ${c.heuresSommeil || "—"} h`, "#B9C4E0"],
                    [`Écarts ${c.ecartsNutrition > 0 ? (c.ecartsNutrition === 3 ? "3+" : c.ecartsNutrition) : "0"}`, "#F28C38"],
                  ].map(([txt, col]) => (
                    <span key={txt} style={{ fontSize: 12.5, fontWeight: 600, color: col, background: "rgba(255,255,255,0.06)", borderRadius: 999, padding: "4px 10px" }}>{txt}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
