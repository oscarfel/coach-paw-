import { ChevronRight, Utensils } from "lucide-react";
import { useMemo, useState } from "react";
import { MacroRing } from "../components/nutrition";
import { Card, EtatVide } from "../components/ui";
import { formatDateDisplay, todayIso } from "../lib/dates";
import { MEAL_DEFS } from "../lib/nutrition";
import { C, FONT_MONO } from "../lib/theme";

export function CalendrierNutritionCoach({ repas, plan }) {
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startWeekday = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const isoFor = (d) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const datesAvecRepas = useMemo(() => new Set(repas.map((r) => r.date)), [repas]);
  const repasDuJour = useMemo(() => repas.filter((r) => r.date === selectedDate), [repas, selectedDate]);
  const totalKcalJour = repasDuJour.reduce((sum, r) => sum + (r.kcal || 0), 0);

  return (
    <>
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <button onClick={() => setViewDate(new Date(year, month - 1, 1))} style={{ background: "transparent", border: "none", color: C.textMuted }}>
            <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} />
          </button>
          <div style={{ fontWeight: 800, fontSize: 18, color: C.text, textTransform: "capitalize" }}>
            {viewDate.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
          </div>
          <button onClick={() => setViewDate(new Date(year, month + 1, 1))} style={{ background: "transparent", border: "none", color: C.textMuted }}>
            <ChevronRight size={16} />
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
          {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
            <div key={i} style={{ textAlign: "center", fontSize: 12, color: C.textDim, fontWeight: 700, paddingBottom: 4 }}>{d}</div>
          ))}
          {cells.map((d, i) => {
            if (d === null) return <div key={i} />;
            const iso = isoFor(d);
            const hasRepas = datesAvecRepas.has(iso);
            const estSelectionne = iso === selectedDate;
            return (
              <button
                key={i}
                onClick={() => setSelectedDate(iso)}
                style={{
                  height: 46, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  borderRadius: 14, background: estSelectionne ? C.blue : (hasRepas ? C.surface : "transparent"),
                  border: estSelectionne ? "none" : "1px solid transparent",
                }}
              >
                <div style={{ fontSize: 11.5, color: estSelectionne ? "#FFFFFF" : C.text, fontWeight: estSelectionne ? 700 : 400 }}>{d}</div>
                {hasRepas && <div style={{ width: 4, height: 4, borderRadius: "50%", background: estSelectionne ? "#FFFFFF" : C.green, marginTop: 2 }} />}
              </button>
            );
          })}
        </div>
      </Card>

      {(() => {
        const tot = repasDuJour.reduce((t, r) => ({ p: t.p + (Number(r.prot) || 0), g: t.g + (Number(r.gluc) || 0), l: t.l + (Number(r.lip) || 0) }), { p: 0, g: 0, l: 0 });
        const objK = plan && plan.kcal ? Number(plan.kcal) : 0;
        return (
          <Card style={{ margin: "12px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{formatDateDisplay(selectedDate)}</span>
              <span style={{ fontSize: 14, color: C.textMuted, fontWeight: 600 }}><span style={{ fontSize: 26, fontWeight: 800, color: C.text }}>{Math.round(totalKcalJour)}</span>{objK ? ` / ${objK}` : ""} kcal</span>
            </div>
            {objK > 0 && (
              <div style={{ height: 10, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginBottom: 14 }}>
                <div style={{ height: "100%", width: `${Math.min(100, (totalKcalJour / objK) * 100)}%`, borderRadius: 999, background: totalKcalJour > objK * 1.05 ? "linear-gradient(90deg, #F5C542, #FF6B84)" : "linear-gradient(90deg, #4C7DF0, #7FA0FF)" }} />
              </div>
            )}
            {plan && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
                <MacroRing label="Protéines" val={tot.p} obj={plan.prot} color="#7FA0FF" />
                <MacroRing label="Glucides" val={tot.g} obj={plan.gluc} color="#3AD6A0" />
                <MacroRing label="Lipides" val={tot.l} obj={plan.lip} color="#F5C542" />
              </div>
            )}
          </Card>
        );
      })()}
      {repasDuJour.length === 0 ? (
        <Card><EtatVide icone={Utensils} texte={"Aucun repas enregistré ce jour-là"} couleur="#3AD6A0" /></Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {MEAL_DEFS.map((m) => {
            const items = repasDuJour.filter((r) => r.type_repas === m.key);
            if (items.length === 0) return null;
            const totalKcalRepas = items.reduce((sum, r) => sum + (r.kcal || 0), 0);
            return (
              <div key={m.key}>
                <div style={{ fontSize: 12.5, color: C.textOnBg, fontWeight: 700, marginBottom: 6 }}>
                  {m.emoji} {m.nom} <span style={{ color: C.textOnBgMuted, fontWeight: 400 }}>· {totalKcalRepas} kcal</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {items.map((r) => (
                    <Card key={r.id} style={{ padding: 12 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{r.aliment}</div>
                      <div style={{ fontSize: 12, color: C.textMuted }}>{r.grammes}g · {r.kcal} kcal</div>
                      <div style={{ fontSize: 11, color: C.textDim, fontFamily: FONT_MONO, marginTop: 4 }}>
                        P{r.prot} G{r.gluc} L{r.lip}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
