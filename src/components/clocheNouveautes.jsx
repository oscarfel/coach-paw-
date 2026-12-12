import { useEffect, useState } from "react";
import { Bell, Check, ChefHat, Dumbbell, FileText, Footprints, MessageCircle, ShoppingCart } from "lucide-react";
import { FeuilleBas } from "./feuilles";
import { Card, SectionHead } from "./ui";
import { chargerNouveautesPourClient, dateVuClient, ilYaSeptJours, marquerNouveautesVues, nonVues } from "../lib/nouveautesClient";
import { C } from "../lib/theme";

const STYLE_TYPE = {
  note: { icone: MessageCircle, couleur: "#F5B833" },
  recette: { icone: ChefHat, couleur: "#3AD6A0" },
  seance: { icone: Dumbbell, couleur: "#8CBEFF" },
  course: { icone: Footprints, couleur: "#A78BFA" },
  document: { icone: FileText, couleur: "#8CBEFF" },
  courses: { icone: ShoppingCart, couleur: "#3AD6A0" },
};

const ilYa = (date) => {
  const min = Math.round((Date.now() - new Date(date)) / 60000);
  if (min < 60) return min <= 1 ? "à l'instant" : `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return j === 1 ? "hier" : `il y a ${j} jours`;
};

const cle = (e) => `${e.type}-${e.id}`;

// Une nouveauté : icône, titre, détail. Avec `coche` (page d'ouverture), une case à droite.
function LigneNouveaute({ e, coche, onClick }) {
  const st = STYLE_TYPE[e.type] || STYLE_TYPE.note;
  const Icone = st.icone;
  const avecCase = coche !== undefined;
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      style={{ display: "flex", gap: 11, alignItems: "center", textAlign: "left", width: "100%", borderRadius: 14, padding: "11px 12px", background: avecCase && coche ? `${st.couleur}1F` : `${st.couleur}0F`, border: `1.5px solid ${avecCase && coche ? st.couleur : `${st.couleur}40`}`, color: C.text, cursor: onClick ? "pointer" : "default", transition: "all .15s" }}>
      <span style={{ width: 36, height: 36, borderRadius: 11, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: `${st.couleur}22` }}><Icone size={18} color={st.couleur} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: st.couleur }}>{e.titre}</span>
          {!avecCase && <span style={{ fontSize: 11.5, color: C.textDim, whiteSpace: "nowrap" }}>{ilYa(e.quand)}</span>}
        </span>
        {e.detail && <span style={{ display: "block", fontSize: 14, fontWeight: e.type === "note" ? 500 : 700, color: C.text, marginTop: 2, lineHeight: 1.4, whiteSpace: e.type === "note" ? "pre-wrap" : "normal" }}>{e.detail}</span>}
      </span>
      {avecCase && (
        <span style={{ width: 24, height: 24, flexShrink: 0, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${coche ? st.couleur : C.textDim}`, background: coche ? st.couleur : "transparent" }}>
          {coche && <Check size={15} color="#06171F" strokeWidth={3} />}
        </span>
      )}
    </button>
  );
}

// Nouveautés envoyées par le coach (clients seulement) :
// - à l'ouverture de l'app (`pret` = check-in et photo faits), une page bloquante liste ce
//   qui n'a pas encore été validé ; le client coche chaque nouveauté puis « Lu et validé » ;
// - sur l'accueil (`afficherCloche`), une cloche pour relire les nouveautés de la semaine.
export function NouveautesClient({ profilRow, setTab, pret, afficherCloche }) {
  const [evts, setEvts] = useState([]);
  const [vu, setVu] = useState(() => dateVuClient(profilRow));
  const [cochees, setCochees] = useState([]);
  const [validation, setValidation] = useState(false);
  const [clocheOuverte, setClocheOuverte] = useState(false);

  useEffect(() => {
    let actif = true;
    const charger = () => chargerNouveautesPourClient(profilRow.id, profilRow.coach_id, ilYaSeptJours()).then((e) => actif && setEvts(e)).catch(() => {});
    charger();
    const auRetour = () => { if (!document.hidden) charger(); };
    document.addEventListener("visibilitychange", auRetour);
    return () => { actif = false; document.removeEventListener("visibilitychange", auRetour); };
  }, [profilRow.id, profilRow.coach_id]);

  const aValider = nonVues(evts, vu);
  const toutCoche = aValider.length > 0 && aValider.every((e) => cochees.includes(cle(e)));
  const basculer = (e) => setCochees((p) => (p.includes(cle(e)) ? p.filter((k) => k !== cle(e)) : [...p, cle(e)]));

  const valider = async () => {
    if (!toutCoche) return;
    setValidation(true);
    const notes = aValider.filter((e) => e.type === "note").map((e) => e.id);
    const quand = await marquerNouveautesVues(profilRow.id, notes).catch(() => new Date().toISOString());
    setEvts((p) => p.map((e) => (notes.includes(e.id) && e.type === "note" ? { ...e, nonLue: false } : e)));
    setVu(quand);
    setCochees([]);
    setValidation(false);
  };

  const n = aValider.length;
  return (
    <>
      {afficherCloche && (
        <button onClick={() => setClocheOuverte(true)} aria-label="Nouveautés" style={{ position: "relative", width: 44, height: 44, borderRadius: 14, flexShrink: 0, background: "rgba(255,255,255,0.06)", border: `1px solid ${n ? "rgba(245,184,51,0.55)" : "rgba(150,175,255,0.18)"}`, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
          <Bell size={19} color={n ? C.amber : C.text} />
          {n > 0 && (
            <span style={{ position: "absolute", top: -6, right: -6, minWidth: 20, height: 20, padding: "0 5px", borderRadius: 999, background: C.red, color: "#FFF", fontSize: 11.5, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${C.bg}` }}>
              {n > 9 ? "9+" : n}
            </span>
          )}
        </button>
      )}

      {clocheOuverte && (
        <FeuilleBas titre="Nouveautés de la semaine" couleur="#F5B833" onClose={() => setClocheOuverte(false)}>
          {evts.length === 0 ? (
            <div style={{ fontSize: 14, color: C.textMuted, textAlign: "center", padding: "14px 0 6px" }}>Rien de nouveau cette semaine.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {evts.map((e) => <LigneNouveaute key={cle(e)} e={e} onClick={e.onglet ? () => { setClocheOuverte(false); setTab(e.onglet); } : undefined} />)}
            </div>
          )}
        </FeuilleBas>
      )}

      {pret && n > 0 && (
        <div style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "rgba(5,6,12,0.72)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}>
          <Card style={{ width: "100%", maxWidth: 400, maxHeight: "88vh", overflowY: "auto", padding: 18, textAlign: "left", border: "1.5px solid rgba(245,184,51,0.9)", boxShadow: "0 0 28px rgba(245,184,51,0.35), 0 14px 36px rgba(0,0,0,0.5)" }}>
            <SectionHead icon={Bell} title="Nouveautés de ton coach" count={`${aValider.filter((e) => cochees.includes(cle(e))).length}/${n}`} color="#F5B833" />
            <div style={{ fontSize: 13, color: C.textMuted, marginTop: -6, marginBottom: 14 }}>Touche chaque nouveauté pour la marquer comme lue.</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {aValider.map((e) => <LigneNouveaute key={cle(e)} e={e} coche={cochees.includes(cle(e))} onClick={() => basculer(e)} />)}
            </div>
            <button onClick={valider} disabled={!toutCoche || validation} style={{ marginTop: 14, width: "100%", border: "none", borderRadius: 14, padding: 13, fontWeight: 800, fontSize: 15, color: "#FFF", background: toutCoche ? "linear-gradient(135deg,#5B8CFF,#2F5BD0)" : "rgba(255,255,255,0.08)", opacity: validation ? 0.6 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, transition: "all .2s" }}>
              <Check size={17} /> {validation ? "..." : "Lu et validé"}
            </button>
          </Card>
        </div>
      )}
    </>
  );
}
