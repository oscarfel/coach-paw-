import { ChevronDown, Flame } from "lucide-react";
import { useState } from "react";
import { CalculateurCalories } from "../components/nutrition";
import { Card, PillButton, SectionHead } from "../components/ui";
import { JOURS_SEMAINE, jourDuJourFr } from "../lib/jours";
import { MACRO_MODES, calculerMacros, configMacroParDefaut } from "../lib/nutrition";
import { C, FONT_DISPLAY, FONT_MONO } from "../lib/theme";

export function PlanAlimentaireModal({ planActuel, onSave, onSaveParJour, onSaveParKg, onSaveNutritionParJour, onClose, client }) {
  const supportsParJour = !!(client && onSaveParJour);
  const [mode, setMode] = useState(supportsParJour ? "parJour" : "pourcentage"); // "pourcentage" | "grammes" | "calculateur" | "parJour"
  const [kcal, setKcal] = useState(planActuel.kcal);
  const [pctProt, setPctProt] = useState(planActuel.pctProt);
  const [pctGluc, setPctGluc] = useState(planActuel.pctGluc);
  const [pctLip, setPctLip] = useState(planActuel.pctLip);
  const [gProt, setGProt] = useState(planActuel.prot);
  const [gGluc, setGGluc] = useState(planActuel.gluc);
  const [gLip, setGLip] = useState(planActuel.lip);
  const poidsClient = client?.poids_actuel || 0;
  const kcalDepuisGrammes = (parseFloat(gProt) || 0) * 4 + (parseFloat(gGluc) || 0) * 4 + (parseFloat(gLip) || 0) * 9;
  const pctTotal = (parseFloat(pctProt) || 0) + (parseFloat(pctGluc) || 0) + (parseFloat(pctLip) || 0);

  // Chaque jour a sa PROPRE config macro (% / grammes / poids de corps), indépendante des
  // autres jours — construite à partir de "nutrition_par_jour" si déjà réglé, sinon migrée
  // depuis l'ancien système global (mêmes valeurs pour tous les jours au départ, puis
  // modifiables jour par jour).
  const buildInitialJoursConfig = () => {
    let parsedNutrition = {};
    try { parsedNutrition = client?.nutrition_par_jour ? JSON.parse(client.nutrition_par_jour) : {}; } catch { /* ignore */ }
    let parsedKcal = {};
    try { parsedKcal = client?.objectifs_kcal_par_jour ? JSON.parse(client.objectifs_kcal_par_jour) : {}; } catch { /* ignore */ }
    const defaultCfg = configMacroParDefaut(planActuel);
    const base = {};
    for (const j of JOURS_SEMAINE) {
      base[j] = parsedNutrition[j] ? { ...defaultCfg, ...parsedNutrition[j] } : { ...defaultCfg, kcal: parsedKcal[j] ?? planActuel.kcal };
    }
    return base;
  };
  const [joursConfig, setJoursConfig] = useState(buildInitialJoursConfig);
  const [semaineCfg, setSemaineCfg] = useState(() => buildInitialJoursConfig()[JOURS_SEMAINE[0]]);
  // "Semaine" = même config (calories + macros) tous les jours ; "Jour" = réglages indépendants
  // par jour. Détection automatique au départ selon si les 7 jours sont déjà identiques.
  const [kcalMode, setKcalMode] = useState(() => {
    const cfg = buildInitialJoursConfig();
    const sig = (c) => JSON.stringify([c.kcal, c.macroMode, c.pctProt, c.pctGluc, c.pctLip, c.gProt, c.gGluc, c.gLip, c.protParKg, c.lipParKg]);
    const sigs = JOURS_SEMAINE.map((j) => sig(cfg[j]));
    return sigs.every((s) => s === sigs[0]) ? "semaine" : "jour";
  });
  const [expandedJour, setExpandedJour] = useState(null);
  const moyenneKcalSemaine = Math.round(JOURS_SEMAINE.reduce((sum, j) => sum + (parseInt(joursConfig[j].kcal) || 0), 0) / 7);

  const save = () => {
    if (mode === "parJour") {
      const finalConfig = {};
      if (kcalMode === "semaine") {
        const sc = { ...semaineCfg, kcal: parseInt(semaineCfg.kcal) || planActuel.kcal };
        for (const j of JOURS_SEMAINE) finalConfig[j] = sc;
      } else {
        for (const j of JOURS_SEMAINE) finalConfig[j] = { ...joursConfig[j], kcal: parseInt(joursConfig[j].kcal) || planActuel.kcal };
      }
      // Un seul appel, une seule écriture en base : "nutrition_par_jour" contient déjà les
      // calories de chaque jour (finalConfig[j].kcal), donc plus besoin d'un deuxième appel
      // à onSaveParJour en parallèle sur l'ancienne colonne "objectifs_kcal_par_jour" — les
      // deux appels indépendants (deux requêtes réseau, deux mises à jour d'état séparées)
      // pouvaient se terminer dans un ordre imprévisible et laisser les grammes de macros
      // affichés ne pas refléter la dernière sauvegarde.
      onSaveNutritionParJour?.(finalConfig);
      return;
    }
    if (mode === "pourcentage") {
      onSave({
        kcal: parseInt(kcal) || planActuel.kcal,
        pctProt: parseInt(pctProt) || 0,
        pctGluc: parseInt(pctGluc) || 0,
        pctLip: parseInt(pctLip) || 0,
      });
    } else {
      const total = kcalDepuisGrammes || 1;
      onSave({
        kcal: Math.round(total),
        pctProt: Math.round(((parseFloat(gProt) || 0) * 4 / total) * 100),
        pctGluc: Math.round(((parseFloat(gGluc) || 0) * 4 / total) * 100),
        pctLip: Math.round(((parseFloat(gLip) || 0) * 9 / total) * 100),
      });
    }
  };

  // Petit éditeur inline de macros (% / grammes / poids) pour UN jour donné (ou pour la
  // config "semaine"). `cfg` et `setCfg` ciblent soit joursConfig[jour], soit semaineCfg.
  const renderMacroInputs = (cfg, setCfg) => (
    <div style={{ marginTop: 8 }}>
      <button
        type="button"
        onClick={() => {
          const idx = MACRO_MODES.findIndex((m) => m.key === cfg.macroMode);
          const next = MACRO_MODES[(idx + 1) % MACRO_MODES.length];
          setCfg({ ...cfg, macroMode: next.key });
        }}
        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 14px", borderRadius: 999, border: `2px solid ${C.blue}`, background: C.blue, color: "#FFFFFF", fontSize: 12.5, fontWeight: 700, boxShadow: "0 0 12px rgba(59,111,224,0.55)", marginBottom: 8 }}
      >
        <span>{MACRO_MODES.find((m) => m.key === cfg.macroMode)?.label || "Pourcentage (%)"}</span>
        <ChevronDown size={14} />
      </button>
      {cfg.macroMode === "pourcentage" && (
        <div style={{ display: "flex", gap: 6 }}>
          {[["P %", "pctProt"], ["G %", "pctGluc"], ["L %", "pctLip"]].map(([label, key]) => (
            <div key={key} style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: C.textDim, marginBottom: 2 }}>{label}</div>
              <input type="number" value={cfg[key]} onChange={(e) => setCfg({ ...cfg, [key]: e.target.value })} style={{ width: "100%", background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "6px 8px", color: C.text, fontSize: 13, boxSizing: "border-box" }} />
            </div>
          ))}
        </div>
      )}
      {cfg.macroMode === "grammes" && (
        <div style={{ display: "flex", gap: 6 }}>
          {[["P g", "gProt"], ["G g", "gGluc"], ["L g", "gLip"]].map(([label, key]) => (
            <div key={key} style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: C.textDim, marginBottom: 2 }}>{label}</div>
              <input type="number" value={cfg[key]} onChange={(e) => setCfg({ ...cfg, [key]: e.target.value })} style={{ width: "100%", background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "6px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO, boxSizing: "border-box" }} />
            </div>
          ))}
        </div>
      )}
      {cfg.macroMode === "poids" && (
        <>
          {!poidsClient && <div style={{ fontSize: 10.5, color: C.red, marginBottom: 6 }}>Poids actuel non renseigné.</div>}
          <div style={{ display: "flex", gap: 6 }}>
            {[["P g/kg", "protParKg"], ["L g/kg", "lipParKg"]].map(([label, key]) => (
              <div key={key} style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: C.textDim, marginBottom: 2 }}>{label}</div>
                <input type="number" step="0.1" value={cfg[key]} onChange={(e) => setCfg({ ...cfg, [key]: e.target.value })} style={{ width: "100%", background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "6px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO, boxSizing: "border-box" }} />
              </div>
            ))}
          </div>
          <div style={{ fontSize: 10, color: C.textDim, marginTop: 3 }}>Glucides = reste des calories du jour</div>
        </>
      )}
    </div>
  );

  // Une ligne "jour" (ou "semaine") : label + champ kcal + aperçu des macros calculées, avec
  // l'éditeur macro qui s'ouvre au clic sur la ligne.
  const renderJourRow = (keyName, label, cfg, setCfg, isOpen, onToggle) => {
    const m = calculerMacros(cfg.kcal, cfg, poidsClient);
    return (
      <div key={keyName} style={{ background: C.surface, borderRadius: 10, padding: "8px 10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={onToggle}>
          <div style={{ fontSize: 13, color: C.text, fontWeight: 600, width: 66, textTransform: "capitalize", flexShrink: 0 }}>{label}</div>
          <input
            type="number"
            value={cfg.kcal}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setCfg({ ...cfg, kcal: e.target.value })}
            style={{ flex: 1, background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "6px 8px", color: C.text, fontSize: 13, fontFamily: FONT_MONO, boxSizing: "border-box" }}
          />
          <span style={{ fontSize: 10, color: C.textDim, width: 22, flexShrink: 0 }}>kcal</span>
          <ChevronDown size={14} color={C.textDim} style={{ transform: isOpen ? "rotate(180deg)" : "none", flexShrink: 0 }} />
        </div>
        <div style={{ fontSize: 10.5, color: C.textDim, marginTop: 4, marginLeft: 66 }}>
          P {m.prot}g · G {m.gluc}g · L {m.lip}g
        </div>
        {isOpen && renderMacroInputs(cfg, setCfg)}
      </div>
    );
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 380, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <SectionHead icon={Flame} title={<>Plan alimentaire</>} />

        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          {supportsParJour ? (
            <PillButton active={mode === "parJour"} onClick={() => setMode("parJour")} style={{ flex: 1, textAlign: "center" }}>Par jour</PillButton>
          ) : (
            <>
              <PillButton active={mode === "pourcentage"} onClick={() => setMode("pourcentage")} style={{ flex: 1, textAlign: "center" }}>En %</PillButton>
              <PillButton active={mode === "grammes"} onClick={() => setMode("grammes")} style={{ flex: 1, textAlign: "center" }}>En grammes</PillButton>
            </>
          )}
          {client && <PillButton active={mode === "calculateur"} onClick={() => setMode("calculateur")} style={{ flex: 1, textAlign: "center" }}>Calculateur</PillButton>}
        </div>

        {mode === "calculateur" && client ? (
          <CalculateurCalories client={client} onUtiliser={(resultat) => {
            if (supportsParJour) setJoursConfig((prev) => ({ ...prev, [jourDuJourFr()]: { ...prev[jourDuJourFr()], kcal: resultat } }));
            else setKcal(resultat);
            setMode(supportsParJour ? "parJour" : "pourcentage");
          }} />
        ) : mode === "parJour" ? (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <PillButton active={kcalMode === "semaine"} onClick={() => setKcalMode("semaine")} style={{ flex: 1, textAlign: "center" }}>Fixe toute la semaine</PillButton>
              <PillButton active={kcalMode === "jour"} onClick={() => setKcalMode("jour")} style={{ flex: 1, textAlign: "center" }}>Par jour</PillButton>
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textDim, marginBottom: 8, fontWeight: 600, textTransform: "none" }}>
              Calories — clique sur un jour pour régler ses macros
            </div>
            {kcalMode === "semaine" ? (
              renderJourRow("semaine", "Semaine", semaineCfg, setSemaineCfg, expandedJour === "semaine", () => setExpandedJour(expandedJour === "semaine" ? null : "semaine"))
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {JOURS_SEMAINE.map((j) =>
                  renderJourRow(
                    j, j, joursConfig[j],
                    (newCfg) => setJoursConfig((prev) => ({ ...prev, [j]: newCfg })),
                    expandedJour === j,
                    () => setExpandedJour(expandedJour === j ? null : j)
                  )
                )}
              </div>
            )}
            <div style={{ fontSize: 12, color: C.text, fontWeight: 700, marginTop: 12, background: C.surface, borderRadius: 10, padding: "8px 10px" }}>
              Moyenne : {kcalMode === "semaine" ? (parseInt(semaineCfg.kcal) || 0) : moyenneKcalSemaine} kcal / jour
            </div>
          </>
        ) : mode === "pourcentage" ? (
          <>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textDim, marginBottom: 4, fontWeight: 600, textTransform: "none" }}>Objectif calorique</div>
            <input type="number" value={kcal} onChange={(e) => setKcal(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", color: C.text, fontSize: 16, fontFamily: FONT_MONO, marginBottom: 16 }} />
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textDim, marginBottom: 8, fontWeight: 600, textTransform: "none" }}>
              Répartition des macros — total {pctTotal}% {pctTotal !== 100 && <span style={{ color: C.red }}>(devrait faire 100%)</span>}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Protéines (%)</div>
                <input type="number" value={pctProt} onChange={(e) => setPctProt(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14 }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Glucides (%)</div>
                <input type="number" value={pctGluc} onChange={(e) => setPctGluc(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14 }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Lipides (%)</div>
                <input type="number" value={pctLip} onChange={(e) => setPctLip(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14 }} />
              </div>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textDim, marginBottom: 8, fontWeight: 600, textTransform: "none" }}>
              Macros en grammes — {Math.round(kcalDepuisGrammes)} kcal calculées
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Protéines (g)</div>
                <input type="number" value={gProt} onChange={(e) => setGProt(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14, fontFamily: FONT_MONO }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Glucides (g)</div>
                <input type="number" value={gGluc} onChange={(e) => setGGluc(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14, fontFamily: FONT_MONO }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>Lipides (g)</div>
                <input type="number" value={gLip} onChange={(e) => setGLip(e.target.value)} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14, fontFamily: FONT_MONO }} />
              </div>
            </div>
          </>
        )}

        {mode !== "calculateur" && (
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button onClick={onClose} style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.textMuted, borderRadius: 12, padding: "12px", fontWeight: 600, fontSize: 14 }}>Annuler</button>
            <button onClick={save} style={{ flex: 1, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14 }}>Enregistrer</button>
          </div>
        )}
      </Card>
    </div>
  );
}
