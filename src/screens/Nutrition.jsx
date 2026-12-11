import { Apple, ClipboardList, Droplet, Edit3, Flame, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { CoursesEtSupplements } from "../components/CoursesEtSupplements";
import { CaloriesSemaine, MacroRing } from "../components/nutrition";
import { Card, ProgressBar, SectionHead, SectionLabel } from "../components/ui";
import { MEAL_DEFS } from "../lib/nutrition";
import { C, FONT_BODY, FONT_DISPLAY, FONT_MONO } from "../lib/theme";
import { useNutritionSemaine } from "../lib/useNutritionSemaine";
import { MealCard } from "./MealCard";
import { PlanAlimentaireModal } from "./PlanAlimentaireModal";

export function Nutrition({ meals, onAdd, onRemove, onUpdate, objectifs, profilId, fireToast, saveObjectifsNutrition, eauVerres, onChangeWater, isCoach = false, selfClientPlan = null, onSaveParJour, onSaveParKg, onSaveNutritionParJour, coachIdAliments = null }) {
  const [showGoalEditor, setShowGoalEditor] = useState(false);
  const [showNutriDetail, setShowNutriDetail] = useState(false);
  const totals = useMemo(() => {
    const all = Object.values(meals).flat();
    return all.reduce(
      (a, i) => ({
        kcal: a.kcal + i.kcal,
        prot: a.prot + i.prot,
        gluc: a.gluc + i.gluc,
        lip: a.lip + i.lip,
        fibres: a.fibres + (i.fibres || 0),
        sucres: a.sucres + (i.sucres || 0),
        sodium: a.sodium + (i.sodium || 0),
        potassium: a.potassium + (i.potassium || 0),
        calcium: a.calcium + (i.calcium || 0),
        fer: a.fer + (i.fer || 0),
        magnesium: a.magnesium + (i.magnesium || 0),
        vitamineD: a.vitamineD + (i.vitamineD || 0),
      }),
      { kcal: 0, prot: 0, gluc: 0, lip: 0, fibres: 0, sucres: 0, sodium: 0, potassium: 0, calcium: 0, fer: 0, magnesium: 0, vitamineD: 0 }
    );
  }, [meals]);

  const semaine = useNutritionSemaine(profilId, totals, objectifs);
  const [jourVu, setJourVu] = useState(semaine.aujourdhui);
  const estAujourdhui = jourVu === semaine.aujourdhui;
  const tAff = estAujourdhui ? totals : semaine.valeurDu(jourVu);
  const oAff = semaine.objectifDu(jourVu) || objectifs;

  const macroStatusColor = (val, obj, baseColor) => {
    if (obj && val > obj) return C.red;
    return baseColor;
  };
  const macro = (label, val, obj, dotColor) => {
    const sColor = macroStatusColor(val, obj, dotColor);
    return (
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, marginBottom: 4 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.textMuted, fontWeight: 700 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: dotColor, display: "inline-block" }} />
            {label}
          </span>
          <span style={{ fontFamily: FONT_MONO, color: sColor, fontWeight: 700 }}>{Math.round(val)}/{obj}g</span>
        </div>
        <ProgressBar value={val} max={obj} color={sColor} height={6} />
      </div>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ width: 38, flexShrink: 0 }} />
        <div style={{ flex: 1, textAlign: "center" }}>
          <div style={{ fontFamily: FONT_BODY, fontSize: 13, color: estAujourdhui ? C.textOnBgMuted : C.amber, fontWeight: 700, textTransform: estAujourdhui ? "none" : "capitalize" }}>
            {estAujourdhui ? "Aujourd'hui" : new Date(`${jourVu}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" })}
          </div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: C.textOnBg }}>Nutrition</div>
        </div>
        <CoursesEtSupplements profilId={profilId} fireToast={fireToast} coachIdListes={coachIdAliments} />
      </div>

      <Card style={{ cursor: "pointer", padding: 18 }} onClick={() => estAujourdhui && setShowNutriDetail(true)}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 46, fontWeight: 800, color: tAff.kcal > oAff.kcal ? C.red : C.text, lineHeight: 1 }}>{Math.round(tAff.kcal)}</span>
          <span
            onClick={(e) => { e.stopPropagation(); setShowGoalEditor(true); }}
            style={{ fontSize: 16, color: C.textMuted, fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            / {Math.round(oAff.kcal).toLocaleString("fr-FR")} kcal <Edit3 size={13} color={C.textDim} />
          </span>
        </div>
        <div style={{ height: 9, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginTop: 14 }}>
          <div style={{
            height: "100%", width: `${Math.min(100, (tAff.kcal / (oAff.kcal || 1)) * 100)}%`, borderRadius: 999,
            background: tAff.kcal > oAff.kcal ? C.red : `linear-gradient(90deg, ${C.amber}, #F28C38)`,
            transition: "width .4s ease",
          }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
          <span style={{ fontSize: 13, color: C.textMuted }}>
            {tAff.kcal <= oAff.kcal
              ? `${Math.round(oAff.kcal - tAff.kcal)} kcal restantes`
              : `${Math.round(tAff.kcal - oAff.kcal)} kcal dépassées`}
          </span>
          {estAujourdhui
            ? <span style={{ fontSize: 13, color: "#7FA0FF", fontWeight: 600 }}>Voir détails →</span>
            : <span onClick={(e) => { e.stopPropagation(); setJourVu(semaine.aujourdhui); }} style={{ fontSize: 13, color: C.amber, fontWeight: 700, cursor: "pointer" }}>← Aujourd'hui</span>}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
          {/* oAff.prot/gluc/lip sont déjà calculés correctement en amont (calculerMacros),
              quel que soit le mode choisi (% / grammes / poids de corps). */}
          <MacroRing label="Protéines" val={tAff.prot} obj={Math.round(oAff.prot) || 0} color="#4C7DF0" />
          <MacroRing label="Glucides" val={tAff.gluc} obj={Math.round(oAff.gluc) || 0} color="#F5C542" />
          <MacroRing label="Lipides" val={tAff.lip} obj={Math.round(oAff.lip) || 0} color="#F28C38" />
        </div>
        <CaloriesSemaine semaine={semaine} sel={jourVu} onSelect={setJourVu} />
      </Card>

      <div>
        <SectionLabel icon={Apple} onBg>Repas</SectionLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {MEAL_DEFS.map((m) => (
            <MealCard key={m.key} meal={m} items={meals[m.key]} onAdd={onAdd} onRemove={onRemove} onUpdate={onUpdate} fireToast={fireToast} profilId={profilId} isCoach={isCoach} coachIdAliments={coachIdAliments} />
          ))}
        </div>
      </div>

      <Card>
        <SectionLabel icon={Droplet}>Eau</SectionLabel>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 24, color: C.text, fontWeight: 700 }}>
              {eauVerres * 50} <span style={{ fontSize: 13, color: C.textMuted, fontWeight: 400 }}>cl</span>
            </div>
            <div style={{ fontSize: 11, color: C.textDim, marginTop: 2 }}>
              {eauVerres} verre{eauVerres > 1 ? "s" : ""} · 50 cl / verre
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {eauVerres > 0 && (
              <button
                onClick={() => onChangeWater(-1)}
                style={{ width: 38, height: 38, borderRadius: "50%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, display: "flex", alignItems: "center", justifyContent: "center", color: C.textMuted }}
              >
                <X size={16} />
              </button>
            )}
            <button
              onClick={() => onChangeWater(1)}
              style={{ width: 38, height: 38, borderRadius: "50%", background: C.blue, border: "none", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <Plus size={18} color="#06171F" />
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
          {Array.from({ length: Math.max(eauVerres, 6) }).map((_, i) => (
            <svg key={i} width="18" height="26" viewBox="0 0 18 26">
              <path
                d="M2 2 H16 L13.5 24 H4.5 Z"
                fill={i < eauVerres ? C.blue : "none"}
                stroke={i < eauVerres ? C.blue : C.cardBorderLight}
                strokeWidth="1.5"
              />
            </svg>
          ))}
        </div>
      </Card>

      {showNutriDetail && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={() => setShowNutriDetail(false)}>
          <Card style={{ width: "100%", maxWidth: 380, maxHeight: "80vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <SectionLabel icon={Flame}>Détail nutritionnel du jour</SectionLabel>
              <button onClick={() => setShowNutriDetail(false)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", letterSpacing: 0 }}>Macronutriments</div>
              {[
                ["Calories", Math.round(totals.kcal), "kcal"],
                ["Protéines", totals.prot.toFixed(1), "g"],
                ["Glucides", totals.gluc.toFixed(1), "g"],
                ["Lipides", totals.lip.toFixed(1), "g"],
              ].map(([label, val, unit]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", background: C.surface, borderRadius: 10, padding: "8px 12px" }}>
                  <span style={{ fontSize: 13, color: C.text }}>{label}</span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.textMuted }}>{val} {unit}</span>
                </div>
              ))}
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", letterSpacing: 0, marginTop: 8 }}>Autres nutriments</div>
              {[
                ["Fibres", totals.fibres.toFixed(1), "g"],
                ["Sucres", totals.sucres.toFixed(1), "g"],
                ["Sodium", (totals.sodium * 1000).toFixed(0), "mg"],
                ["Potassium", (totals.potassium * 1000).toFixed(0), "mg"],
              ].map(([label, val, unit]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", background: C.surface, borderRadius: 10, padding: "8px 12px" }}>
                  <span style={{ fontSize: 13, color: C.text }}>{label}</span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.textMuted }}>{val} {unit}</span>
                </div>
              ))}
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, fontWeight: 600, textTransform: "none", letterSpacing: 0, marginTop: 8 }}>Minéraux & vitamines</div>
              {[
                ["Calcium", (totals.calcium * 1000).toFixed(0), "mg"],
                ["Fer", (totals.fer * 1000).toFixed(1), "mg"],
                ["Magnésium", (totals.magnesium * 1000).toFixed(0), "mg"],
                ["Vitamine D", (totals.vitamineD * 1000000).toFixed(1), "µg"],
              ].map(([label, val, unit]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", background: C.surface, borderRadius: 10, padding: "8px 12px" }}>
                  <span style={{ fontSize: 13, color: C.text }}>{label}</span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.textMuted }}>{val} {unit}</span>
                </div>
              ))}
              <div style={{ fontSize: 10.5, color: C.textDim, marginTop: 4 }}>
                Ces valeurs dépendent des données disponibles pour chaque aliment renseigné (base Open Food Facts) — certains produits peuvent avoir des informations incomplètes, et les aliments ajoutés manuellement n'incluent pas ces détails.
              </div>
            </div>
          </Card>
        </div>
      )}
      {showGoalEditor && selfClientPlan ? (
        // Le coach, sur sa propre nutrition, a le même éditeur complet que celui qu'il utilise
        // pour ses clients (par jour de la semaine, ou par poids de corps).
        <PlanAlimentaireModal
          planActuel={objectifs}
          client={selfClientPlan}
          onClose={() => setShowGoalEditor(false)}
          onSave={(np) => { saveObjectifsNutrition(np); setShowGoalEditor(false); }}
          onSaveParJour={(k) => { onSaveParJour?.(k); setShowGoalEditor(false); }}
          onSaveParKg={(k) => { onSaveParKg?.(k); setShowGoalEditor(false); }}
          onSaveNutritionParJour={(cfg) => { onSaveNutritionParJour?.(cfg); setShowGoalEditor(false); }}
        />
      ) : showGoalEditor ? (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={() => setShowGoalEditor(false)}>
          <Card style={{ width: "100%", maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
            <SectionHead icon={Flame} title={<>Objectif calorique</>} />
            <input type="number" defaultValue={objectifs.kcal} id="goalKcalInput" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 16, fontFamily: FONT_MONO, marginBottom: 16 }} />
            <SectionHead icon={ClipboardList} title={<>Répartition des macros (%)</>} />
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Potéines (%)</div>
                <input type="number" defaultValue={objectifs.pctProt} id="goalProtInput" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14 }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Glucides (%)</div>
                <input type="number" defaultValue={objectifs.pctGluc} id="goalGlucInput" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14 }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Lipides (%)</div>
                <input type="number" defaultValue={objectifs.pctLip} id="goalLipInput" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14 }} />
              </div>
            </div>
            <button onClick={() => {
              const kcal = parseInt(document.getElementById("goalKcalInput").value) || objectifs.kcal;
              const pctProt = parseInt(document.getElementById("goalProtInput").value) || objectifs.pctProt;
              const pctGluc = parseInt(document.getElementById("goalGlucInput").value) || objectifs.pctGluc;
              const pctLip = parseInt(document.getElementById("goalLipInput").value) || objectifs.pctLip;
              saveObjectifsNutrition({ kcal, pctProt, pctGluc, pctLip });
              setShowGoalEditor(false);
            }} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14 }}>Enregistrer</button>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
