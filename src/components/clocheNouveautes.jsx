import { useEffect, useState } from "react";
import { Bell, ChefHat, Dumbbell, FileText, Footprints, MessageCircle, ShoppingCart } from "lucide-react";
import { FeuilleBas } from "./feuilles";
import { chargerNouveautesPourClient, dateVuClient, marquerNouveautesVues } from "../lib/nouveautesClient";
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

// Cloche de l'accueil client : pastille avec le nombre de nouveautés envoyées par le coach
export function ClocheNouveautes({ profilRow, setTab }) {
  const [evts, setEvts] = useState([]);
  const [ouvert, setOuvert] = useState(false);
  const [affiches, setAffiches] = useState([]); // liste figée à l'ouverture (la pastille repasse à 0)
  const [depuis, setDepuis] = useState(() => dateVuClient(profilRow));

  useEffect(() => {
    let actif = true;
    const charger = () => chargerNouveautesPourClient(profilRow.id, profilRow.coach_id, depuis, profilRow.role === "coach").then((e) => actif && setEvts(e)).catch(() => {});
    charger();
    const auRetour = () => { if (!document.hidden) charger(); };
    document.addEventListener("visibilitychange", auRetour);
    return () => { actif = false; document.removeEventListener("visibilitychange", auRetour); };
  }, [profilRow.id, profilRow.coach_id, profilRow.role, depuis]);

  const ouvrir = async () => {
    setAffiches(evts);
    setOuvert(true);
    if (!evts.length) return;
    const vu = await marquerNouveautesVues(profilRow.id, evts.filter((e) => e.type === "note").map((e) => e.id)).catch(() => null);
    setEvts([]);
    if (vu) setDepuis(vu);
  };

  const n = evts.length;
  return (
    <>
      <button onClick={ouvrir} aria-label={n ? `${n} nouveauté${n > 1 ? "s" : ""}` : "Nouveautés"} style={{ position: "relative", width: 44, height: 44, borderRadius: 14, flexShrink: 0, background: "rgba(255,255,255,0.06)", border: `1px solid ${n ? "rgba(245,184,51,0.55)" : "rgba(150,175,255,0.18)"}`, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}>
        <Bell size={19} color={n ? C.amber : C.text} />
        {n > 0 && (
          <span style={{ position: "absolute", top: -6, right: -6, minWidth: 20, height: 20, padding: "0 5px", borderRadius: 999, background: C.red, color: "#FFF", fontSize: 11.5, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${C.bg}`, animation: "carteIn .25s ease" }}>
            {n > 9 ? "9+" : n}
          </span>
        )}
      </button>
      {ouvert && (
        <FeuilleBas titre="Nouveautés" couleur="#F5B833" onClose={() => setOuvert(false)}>
          {affiches.length === 0 ? (
            <div style={{ fontSize: 14, color: C.textMuted, textAlign: "center", padding: "14px 0 6px" }}>Rien de nouveau pour le moment.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {affiches.map((e) => {
                const st = STYLE_TYPE[e.type] || STYLE_TYPE.note;
                const Icone = st.icone;
                const cliquable = !!e.onglet;
                return (
                  <button key={`${e.type}-${e.id}`} type="button" disabled={!cliquable} onClick={() => { if (cliquable) { setOuvert(false); setTab(e.onglet); } }}
                    style={{ display: "flex", gap: 11, alignItems: "flex-start", textAlign: "left", width: "100%", borderRadius: 14, padding: "11px 12px", background: `${st.couleur}12`, border: `1px solid ${st.couleur}40`, color: C.text, cursor: cliquable ? "pointer" : "default" }}>
                    <span style={{ width: 36, height: 36, borderRadius: 11, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: `${st.couleur}22` }}><Icone size={18} color={st.couleur} /></span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: st.couleur }}>{e.titre}</span>
                        <span style={{ fontSize: 11.5, color: C.textDim, whiteSpace: "nowrap" }}>{ilYa(e.quand)}</span>
                      </span>
                      {e.detail && <span style={{ display: "block", fontSize: 14, fontWeight: e.type === "note" ? 500 : 700, color: C.text, marginTop: 2, lineHeight: 1.4, whiteSpace: e.type === "note" ? "pre-wrap" : "normal" }}>{e.detail}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </FeuilleBas>
      )}
    </>
  );
}
