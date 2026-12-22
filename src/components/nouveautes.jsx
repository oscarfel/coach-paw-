import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { formatDateDisplay } from "../lib/dates";
import { NOUVEAUTE_STYLE, libelleJour } from "../lib/nouveautes";
import { ROW_STYLE } from "../lib/styles";
import { C } from "../lib/theme";
import { ResultatCourseCoach } from "./course";
import { AvatarInitiales, Card, IconBadge } from "./ui";

export function DetailSeanceNouveaute({ analyse }) {
  if (analyse.premiere) {
    return <div style={{ padding: "0 12px 12px", fontSize: 13, color: C.textMuted }}>Première séance de ce programme : pas encore de comparaison possible.</div>;
  }
  const col = analyse.pct >= 60 ? C.green : analyse.pct >= 30 ? "#F5B833" : C.red;
  const larg = (n) => `${(n / analyse.total) * 100}%`;
  return (
    <div style={{ padding: "2px 12px 12px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 10 }}>
        <span style={{ fontSize: 26, fontWeight: 800, color: col, lineHeight: 1 }}>{analyse.pct}%</span>
        <span style={{ fontSize: 13, color: C.textMuted }}>des séries en progrès vs le {formatDateDisplay(String(analyse.dateAvant).slice(0, 10))}</span>
      </div>
      <div style={{ display: "flex", height: 8, borderRadius: 999, overflow: "hidden", background: "rgba(255,255,255,0.06)", marginTop: 8 }}>
        <div style={{ width: larg(analyse.progres), background: C.green }} />
        <div style={{ width: larg(analyse.stagne), background: "#F5B833" }} />
        <div style={{ width: larg(analyse.regresse), background: C.red }} />
      </div>
      <div style={{ display: "flex", gap: 12, fontSize: 12, fontWeight: 700, marginTop: 6 }}>
        <span style={{ color: C.green }}>{analyse.progres} progrès</span>
        <span style={{ color: "#F5B833" }}>{analyse.stagne} pareil</span>
        <span style={{ color: C.red }}>{analyse.regresse} en baisse</span>
      </div>
      {analyse.regressions.length > 0 ? (
        <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: C.red }}>Exercices en baisse</div>
          {analyse.regressions.map((r) => (
            <div key={r.nom} style={{ background: "rgba(255,93,108,0.08)", border: "1px solid rgba(255,93,108,0.35)", borderRadius: 12, padding: "8px 10px" }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>{r.nom}</div>
              {r.details.map((d, k) => <div key={k} style={{ fontSize: 12.5, color: C.textMuted, marginTop: 2 }}>{d}</div>)}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ marginTop: 10, fontSize: 13, color: C.green, fontWeight: 700 }}>Aucun exercice en baisse 💪</div>
      )}
    </div>
  );
}

export function DetailNutritionNouveaute({ n }) {
  const { total, objectif } = n;
  const ligne = (label, val, obj, couleur, unite) => {
    const pct = obj ? Math.min(100, (val / obj) * 100) : 0;
    const depasse = obj && val > obj * 1.05;
    return (
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
          <span style={{ color: couleur, fontWeight: 800 }}>{label}</span>
          <span style={{ color: depasse ? C.red : C.text, fontWeight: 800 }}>{Math.round(val)}{obj ? <span style={{ color: C.textMuted, fontWeight: 600 }}> / {Math.round(obj)} {unite}</span> : ` ${unite}`}</span>
        </div>
        <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: depasse ? C.red : couleur, boxShadow: `0 0 8px ${couleur}66` }} />
        </div>
      </div>
    );
  };
  return (
    <div style={{ padding: "10px 12px 12px", borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", flexDirection: "column", gap: 9 }}>
      {ligne("Calories", total.kcal, objectif?.kcal, "#FFFFFF", "kcal")}
      {ligne("Protéines", total.prot, objectif?.prot, "#7FA0FF", "g")}
      {ligne("Glucides", total.gluc, objectif?.gluc, "#F5C542", "g")}
      {ligne("Lipides", total.lip, objectif?.lip, "#F28C38", "g")}
    </div>
  );
}

export function NouveautesClientModal({ client, evenements, onLu, onFermer, onOuvrirOnglet }) {
  const [ouverts, setOuverts] = useState({});
  const groupes = [];
  for (const e of evenements) {
    const lib = libelleJour(e.quand);
    const g = groupes.find((x) => x.lib === lib);
    if (g) g.items.push(e); else groupes.push({ lib, items: [e] });
  }
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 190, background: "rgba(3,6,20,0.72)", backdropFilter: "blur(5px)", WebkitBackdropFilter: "blur(5px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }} onClick={onFermer}>
      <style>{`@keyframes nouvIn { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: none; } }`}</style>
      <Card onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 400, maxHeight: "78vh", display: "flex", flexDirection: "column", padding: 0, textAlign: "left", animation: "nouvIn .3s ease",
        border: "1.5px solid rgba(140,190,255,0.9)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14), 0 0 30px rgba(120,170,255,0.5), 0 18px 44px rgba(0,0,0,0.55)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "16px 16px 12px" }}>
          <AvatarInitiales prenom={client.prenom} nom={client.nom} photo={client.photo_url} size={42} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12.5, color: "#8CBEFF", fontWeight: 700 }}>Quoi de neuf ?</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{client.prenom}</div>
          </div>
          <button onClick={onLu} style={{ display: "flex", alignItems: "center", gap: 7, padding: "8px 13px 8px 9px", borderRadius: 999, background: "rgba(58,214,160,0.14)", border: "1.5px solid rgba(58,214,160,0.75)", boxShadow: "0 0 12px rgba(58,214,160,0.4)", color: C.green, fontWeight: 800, fontSize: 14 }}>
            <span style={{ width: 20, height: 20, borderRadius: 6, border: `2px solid ${C.green}`, display: "flex", alignItems: "center", justifyContent: "center" }}><Check size={13} strokeWidth={3.5} /></span>
            Lu
          </button>
        </div>
        <div style={{ fontSize: 13, color: C.textMuted, padding: "0 16px 10px" }}>
          {evenements.length} nouveauté{evenements.length > 1 ? "s" : ""} depuis ta dernière visite
        </div>
        <div style={{ overflowY: "auto", padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: 14 }}>
          {groupes.map((g) => (
            <div key={g.lib}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: C.textDim, letterSpacing: "0.03em", marginBottom: 7 }}>{g.lib}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                {g.items.map((e, i) => {
                  const st = NOUVEAUTE_STYLE[e.type] || NOUVEAUTE_STYLE.bilan;
                  const Icon = st.icon;
                  const cle = `${g.lib}-${i}`;
                  const depliable = (e.type === "seance" && e.analyse) || (e.type === "nutrition" && e.nutrition) || (e.type === "course" && e.course);
                  const ouvert = !!ouverts[cle];
                  return (
                    <div key={i} style={{ ...ROW_STYLE, flexDirection: "column", alignItems: "stretch", padding: 0, gap: 0, border: ouvert ? `1px solid ${st.color}66` : ROW_STYLE.border }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 8px 10px 12px" }}>
                        <button onClick={() => onOuvrirOnglet(st.tab)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", padding: 0, textAlign: "left", cursor: "pointer" }}>
                          <IconBadge icon={Icon} color={st.color} size={34} iconSize={16} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text }}>{e.titre}</div>
                            {e.detail && <div style={{ fontSize: 12.5, color: e.alerte ? "#FFB547" : C.textMuted, marginTop: 1 }}>{e.detail}</div>}
                          </div>
                        </button>
                        <span style={{ fontSize: 11.5, color: C.textDim, flexShrink: 0 }}>{e.quand.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
                        {depliable && (
                          <button onClick={() => setOuverts((o) => ({ ...o, [cle]: !o[cle] }))} style={{ width: 30, height: 30, borderRadius: 10, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: ouvert ? `${st.color}22` : "rgba(255,255,255,0.06)", border: `1px solid ${ouvert ? st.color + "88" : "rgba(255,255,255,0.12)"}`, color: ouvert ? st.color : C.textMuted }}>
                            <ChevronDown size={16} style={{ transform: ouvert ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                          </button>
                        )}
                      </div>
                      {ouvert && e.type === "seance" && <DetailSeanceNouveaute analyse={e.analyse} />}
                      {ouvert && e.type === "nutrition" && <DetailNutritionNouveaute n={e.nutrition} />}
                      {ouvert && e.type === "course" && <div style={{ padding: "0 8px 8px" }}><ResultatCourseCoach seance={e.course.seance} precedente={null} programme={e.course.programme} /></div>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
