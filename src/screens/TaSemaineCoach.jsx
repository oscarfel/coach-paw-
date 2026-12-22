import { ChevronRight, X, Dumbbell, ClipboardList, Utensils, Trophy, Star, AlertTriangle, Footprints } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "../components/ui";
import { lundiIso } from "../lib/course";
import { ajouterJours, bilanPret, calculerRecordsSemaine, calculerSemaineCoach, lundiParDefaut } from "../lib/semaineCoach";
import { C } from "../lib/theme";
import { ChiffreAnime } from "../components/ChiffreAnime";
import { useUneFoisParOuverture } from "../lib/animations";
import { ICONE_LIGNE } from "../lib/styles";

export function TaSemaineCoach({ clients, onOuvrirClient }) {
  // Anneau du tableau de bord : se remplit une fois par ouverture de l'app
  const animAnneau = useUneFoisParOuverture("coach-semaine");
  const [lundi, setLundi] = useState(lundiParDefaut());
  const [stats, setStats] = useState(null);
  const [records, setRecords] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const options = { repas: true, records: true }; // affichés à titre indicatif, hors pourcentage
  const pret = bilanPret();
  const cle = clients.map((c) => c.id).join(",");
  useEffect(() => {
    let actif = true;
    setStats(null); setRecords(null);
    calculerSemaineCoach(clients, lundi).then((r) => { if (actif) setStats(r); }).catch((e) => { console.error("Ta semaine :", e); if (actif) setStats(false); });
    return () => { actif = false; };
  }, [cle, lundi]);
  useEffect(() => {
    if (!ouvert || !options.records || records !== null || !clients.length) return;
    calculerRecordsSemaine(clients.map((c) => c.id), lundi).then(setRecords).catch(() => setRecords({}));
  }, [ouvert, records, lundi, cle, options.records]);

  // % de la semaine = séances faites (sur prévues) + bilans reçus (1 attendu par client)
  const attendus = stats ? stats.seances.prevues + stats.bilans.total : 0;
  const pct = stats && attendus ? Math.round(((stats.seances.faites + stats.bilans.recus) / attendus) * 100) : null;
  const pctSeances = stats && stats.seances.prevues ? Math.round((stats.seances.faites / stats.seances.prevues) * 100) : null;
  const colPct = pct == null ? C.textMuted : pct >= 80 ? C.green : pct >= 50 ? C.amber : C.red;
  const fmtJ = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  const estCourante = lundi === lundiIso();
  const lignes = stats ? stats.lignes.map((l) => ({ ...l, records: options.records && records ? records[l.client.id] || 0 : null })) : [];
  const nbRecords = records ? Object.values(records).reduce((t, n) => t + n, 0) : null;
  const reussites = lignes.filter((l) => (l.prevues > 0 && l.ratio === 1) || l.records > 0 || l.versObjectif === true);
  const aSurveiller = lignes.filter((l) => (l.prevues > 0 && l.ratio < 0.5) || l.versObjectif === false || (!l.bilan && stats && stats.nbJours === 7));
  const triees = [...lignes].sort((a, b) => (a.ratio ?? 2) - (b.ratio ?? 2));

  const kpi = (emoji, valeur, libelle, col) => (
    <div style={{ borderRadius: 14, padding: "10px 6px", textAlign: "center", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
      <div style={{ display: "flex", justifyContent: "center", height: 19, alignItems: "center" }}>{emoji}</div>
      <div style={{ fontSize: 17, fontWeight: 900, color: col || C.text, marginTop: 2 }}>{valeur}</div>
      <div style={{ fontSize: 11.5, color: C.textDim, fontWeight: 700 }}>{libelle}</div>
    </div>
  );
  const pastilleClient = (l, texte, col) => (
    <button key={l.client.id + texte} type="button" onClick={() => { setOuvert(false); onOuvrirClient(l.client); }} style={{ fontSize: 12, fontWeight: 800, color: col, background: `${col}1A`, border: `1px solid ${col}55`, borderRadius: 999, padding: "4px 10px" }}>{l.client.prenom} · {texte}</button>
  );

  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} aria-label="Ta semaine" style={{ background: "transparent", border: "none", padding: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, cursor: "pointer" }}>
        {(() => {
          const r = 27, circ = 2 * Math.PI * r, v = pct == null ? 0 : Math.min(100, pct);
          return (
            <span style={{ position: "relative", width: 66, height: 66, display: "block", borderRadius: "50%", boxShadow: pret ? "0 0 18px rgba(245,184,51,0.6)" : "none", animation: pret ? "pulseGlow 1.6s ease-in-out infinite" : "none" }}>
              <svg width="66" height="66" viewBox="0 0 66 66">
                <circle cx="33" cy="33" r={r} fill="rgba(22,29,61,0.9)" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
                <circle cx="33" cy="33" r={r} fill="none" stroke={pret ? "#F5B833" : colPct} strokeWidth="6" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - v / 100)} transform="rotate(-90 33 33)" className={animAnneau.animer ? "cw-anneau" : undefined} style={{ transition: "stroke-dashoffset .6s ease", "--circ": circ }} />
              </svg>
              <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 900, color: C.text }}>{stats === null ? "…" : pct == null ? "—" : <><ChiffreAnime cle="coach-semaine-pct" valeur={pct} />%</>}</span>
            </span>
          );
        })()}
        <span style={{ fontSize: 11.5, fontWeight: 800, color: pret ? "#F5B833" : C.textMuted, whiteSpace: "nowrap" }}>{pret ? "Bilan prêt" : "Ta semaine"}</span>
      </button>
      {ouvert && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 150, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={() => setOuvert(false)}>
          <Card onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, maxHeight: "88vh", overflowY: "auto", textAlign: "left" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <button type="button" onClick={() => setLundi(ajouterJours(lundi, -7))} style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><ChevronRight size={16} style={{ transform: "rotate(180deg)" }} /></button>
              <div style={{ flex: 1, textAlign: "center" }}>
                <div style={{ fontSize: 16.5, fontWeight: 900, color: C.text }}>{estCourante ? "Ta semaine" : "Bilan de la semaine"}</div>
                <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700 }}>du {fmtJ(lundi)} au {fmtJ(ajouterJours(lundi, 6))}{estCourante && stats ? ` · ${stats.nbJours}/7 jours` : ""}</div>
              </div>
              <button type="button" disabled={estCourante} onClick={() => setLundi(ajouterJours(lundi, 7))} style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, display: "flex", alignItems: "center", justifyContent: "center", padding: 0, opacity: estCourante ? 0.3 : 1 }}><ChevronRight size={16} /></button>
              <button type="button" onClick={() => setOuvert(false)} style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><X size={16} /></button>
            </div>
            {stats === null ? (
              <div style={{ color: C.textMuted, textAlign: "center", padding: 24 }}>Calcul de la semaine…</div>
            ) : !stats ? (
              <div style={{ color: C.textMuted, textAlign: "center", padding: 24 }}>Aucun client en suivi</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 36, fontWeight: 900, color: colPct, lineHeight: 1 }}>{pct == null ? "—" : `${pct}%`}</div>
                  <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700, marginTop: 4 }}>séances faites + bilans reçus</div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {kpi(<Dumbbell size={17} color="#9DB8FF" />, stats.seances.prevues ? `${stats.seances.faites}/${stats.seances.prevues}` : stats.seances.total, pctSeances != null ? `séances · ${pctSeances}%` : "séances", pctSeances == null ? C.text : pctSeances >= 80 ? C.green : pctSeances >= 50 ? C.amber : C.red)}
                  {kpi(<ClipboardList size={17} color="#F5B833" />, `${stats.bilans.recus}/${stats.bilans.total}`, "bilans", stats.bilans.recus === stats.bilans.total ? C.green : C.amber)}
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: -6 }}>
                  {[[<Utensils key="repas" size={13} />, `${String(Math.round(stats.nutrition * 10) / 10).replace(".", ",")}/${stats.nbJours} j de repas`, C.textMuted], [<Trophy key="records" size={13} />, nbRecords == null ? "records…" : `${nbRecords} record${nbRecords > 1 ? "s" : ""}`, nbRecords ? "#F5B833" : C.textMuted]].map(([e, t, col], k) => (
                    <div key={k} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "6px 4px", borderRadius: 10, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", fontSize: 11.5, fontWeight: 700, color: col }}>
                      <span style={{ display: "flex" }}>{e}</span><span>{t}</span>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 11.5, color: C.textDim, textAlign: "center", marginTop: -8 }}>Repas et records à titre indicatif, hors pourcentage</div>

                {reussites.length > 0 && (
                  <div style={{ borderRadius: 14, padding: 12, background: "rgba(58,214,160,0.07)", border: "1px solid rgba(58,214,160,0.35)" }}>
                    <div style={{ fontSize: 13, fontWeight: 900, color: C.green, marginBottom: 8 }}><Star size={14} style={ICONE_LIGNE} />Les réussites</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {reussites.map((l) => pastilleClient(l, l.records > 0 ? `${l.records} record${l.records > 1 ? "s" : ""}` : l.ratio === 1 && l.prevues ? "100 % des séances" : "vers l'objectif", C.green))}
                    </div>
                  </div>
                )}
                {aSurveiller.length > 0 && (
                  <div style={{ borderRadius: 14, padding: 12, background: "rgba(255,93,108,0.07)", border: "1px solid rgba(255,93,108,0.35)" }}>
                    <div style={{ fontSize: 13, fontWeight: 900, color: C.red, marginBottom: 8 }}><AlertTriangle size={14} style={ICONE_LIGNE} />À surveiller la semaine prochaine</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {aSurveiller.map((l) => pastilleClient(l, l.prevues > 0 && l.ratio < 0.5 ? `${l.faites}/${l.prevues} séances` : l.versObjectif === false ? "poids à l'opposé" : "pas de bilan", C.red))}
                    </div>
                  </div>
                )}

                <div>
                  <div style={{ fontSize: 13, fontWeight: 900, color: C.text, marginBottom: 8 }}>Par client</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {triees.map((l) => {
                      const col = l.ratio == null ? C.textDim : l.ratio >= 0.8 ? C.green : l.ratio >= 0.5 ? C.amber : C.red;
                      return (
                        <div key={l.client.id} onClick={() => { setOuvert(false); onOuvrirClient(l.client); }} style={{ padding: "9px 10px", borderRadius: 12, cursor: "pointer", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.client.prenom} {l.client.nom}</span>
                            <span style={{ fontSize: 12.5, fontWeight: 900, color: col }}>{l.prevues ? `${l.faites}/${l.prevues}` : `${l.faites} séance${l.faites > 1 ? "s" : ""}`}</span>
                          </div>
                          {l.prevues > 0 && <div style={{ height: 5, borderRadius: 5, background: "rgba(255,255,255,0.08)", marginTop: 6, overflow: "hidden" }}><div style={{ width: `${Math.round(l.ratio * 100)}%`, height: "100%", background: col, borderRadius: 5 }} /></div>}
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 10px", marginTop: 6, fontSize: 11.5, fontWeight: 700, color: C.textDim }}>
                            {l.deltaPoids != null && <span style={{ color: l.versObjectif === true ? C.green : l.versObjectif === false ? C.red : C.textMuted }}>{l.deltaPoids > 0 ? "▲" : l.deltaPoids < 0 ? "▼" : "="} {Math.abs(l.deltaPoids).toFixed(1).replace(".", ",")} kg</span>}
                            {options.repas && l.kcalMoy != null && <span>{Math.round(l.kcalMoy)} / {Math.round(l.kcalObj || 0)} kcal</span>}
                            {options.repas && <span>{l.joursNotes}/{stats.nbJours} j notés</span>}
                            {l.km > 0 && <span><Footprints size={12} style={ICONE_LIGNE} />{String(Math.round(l.km * 10) / 10).replace(".", ",")} km</span>}
                            {l.records > 0 && <span style={{ color: "#F5B833" }}><Trophy size={12} style={ICONE_LIGNE} />{l.records}</span>}
                            <span style={{ color: l.bilan ? C.green : C.textDim }}>{l.bilan ? "✓ bilan" : "pas de bilan"}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div style={{ fontSize: 11.5, color: C.textDim }}>% = (séances faites + bilans reçus) ÷ (séances prévues + 1 bilan par client). Séances prévues = séances à jour fixe des jours déjà passés. Record = une série de travail meilleure que la même série de la séance précédente (plus de charge, ou plus de reps à charge égale).</div>
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
