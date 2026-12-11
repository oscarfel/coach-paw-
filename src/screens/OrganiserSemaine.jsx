import { Calendar, ChevronRight, Dumbbell, Footprints, GripVertical, Trash2, X, Moon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FeuilleBas, TuileChoix } from "../components/feuilles";
import { Card, SectionHead } from "../components/ui";
import { supprimerLignes } from "../lib/api";
import { estSeanceCourse, programmeVisibleCetteSemaine } from "../lib/course";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL } from "../lib/jours";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { ICONE_LIGNE } from "../lib/styles";

// « Nouvelle séance » : d'abord le type (Musculation, Course à pied… d'autres viendront),
// puis l'éditeur correspondant. Une séance existante s'ouvre directement dans le bon éditeur.
// Réorganiser la semaine d'un client : déplacer ses séances d'un jour à l'autre (sans les recréer)
export function OrganiserSemaine({ clientId, onClose, onCreated, fireToast }) {
  const [seances, setSeances] = useState(null);
  const [initial, setInitial] = useState({});
  const [deplacer, setDeplacer] = useState(null); // séance en cours de déplacement
  const [anime, setAnime] = useState(null);
  const [aSupprimer, setASupprimer] = useState([]); // ids marqués pour suppression (appliqué à l'enregistrement)
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("programmes").select("*, programme_exercices(id, sets)").eq("profil_id", clientId).then(({ data, error }) => {
      if (error) { console.error(error); fireToast("Erreur chargement des séances"); setSeances([]); return; }
      const liste = (data || []).filter((p) => programmeVisibleCetteSemaine(p.plan_semaine, p.plan_debut));
      setSeances(liste.map((p) => ({ ...p, jour_fixe: p.jour_fixe || "" })));
      setInitial(Object.fromEntries(liste.map((p) => [p.id, p.jour_fixe || ""])));
    });
  }, [clientId]);

  const visibles = (seances || []).filter((s) => !aSupprimer.includes(s.id));
  const changes = visibles.filter((s) => (initial[s.id] ?? "") !== s.jour_fixe);
  const nbModifs = changes.length + aSupprimer.length;
  const deplacerVers = (id, jour) => {
    setSeances((prev) => prev.map((s) => (s.id === id ? { ...s, jour_fixe: jour } : s)));
    setAnime(id);
    if (navigator.vibrate) navigator.vibrate(8);
    setTimeout(() => setAnime((a) => (a === id ? null : a)), 700);
  };
  const choisirJour = (jour) => { const id = deplacer.id; setDeplacer(null); deplacerVers(id, jour); };

  // Glisser une séance vers un autre jour (doigt ou souris), par la poignée
  const jourRefs = useRef({});
  const boiteRef = useRef(null);
  const [drag, setDrag] = useState(null); // { id, x0, y0, dx, dy, cible, depart }
  const cibleSous = (y) => {
    for (const [k, el] of Object.entries(jourRefs.current)) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y >= r.top - 3 && y <= r.bottom + 3) return k === "aucun" ? "" : k;
    }
    return null;
  };
  const debutDrag = (e, s) => {
    e.preventDefault();
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignoré */ }
    if (navigator.vibrate) navigator.vibrate(10);
    setDrag({ id: s.id, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, cible: s.jour_fixe, depart: s.jour_fixe });
  };
  const bougerDrag = (e) => {
    if (!drag) return;
    const boite = boiteRef.current;
    if (boite) { // défilement automatique près des bords
      const r = boite.getBoundingClientRect();
      if (e.clientY < r.top + 50) boite.scrollTop -= 10;
      else if (e.clientY > r.bottom - 50) boite.scrollTop += 10;
    }
    const cible = cibleSous(e.clientY);
    if (cible !== null && cible !== drag.cible && navigator.vibrate) navigator.vibrate(4);
    setDrag({ ...drag, dx: e.clientX - drag.x0, dy: e.clientY - drag.y0, cible: cible ?? drag.cible });
  };
  const finDrag = () => {
    if (drag && drag.cible !== null && drag.cible !== drag.depart) deplacerVers(drag.id, drag.cible);
    setDrag(null);
  };

  const enregistrer = async () => {
    if (nbModifs === 0) { onClose(); return; }
    setSaving(true);
    let erreurs = 0;
    if (aSupprimer.length) {
      const res = await supprimerLignes("programmes", aSupprimer);
      if (!res.ok) { setSaving(false); fireToast(res.message); return; }
    }
    for (const s of changes) {
      const { data, error } = await supabase.from("programmes").update({ jour_fixe: s.jour_fixe || null, updated_at: new Date().toISOString() }).eq("id", s.id).select("id");
      if (error || !data || data.length === 0) { erreurs++; console.error(error); }
    }
    setSaving(false);
    if (erreurs) { fireToast(`${erreurs} séance(s) n'ont pas pu être déplacées`); return; }
    fireToast([changes.length ? `${changes.length} déplacée${changes.length > 1 ? "s" : ""}` : null, aSupprimer.length ? `${aSupprimer.length} supprimée${aSupprimer.length > 1 ? "s" : ""}` : null].filter(Boolean).join(" · ") || "Semaine enregistrée", "green");
    onCreated && onCreated();
    onClose();
  };

  const jours = [...JOURS_SEMAINE, ""];
  const carteSeance = (s) => {
    const course = estSeanceCourse(s);
    const col = course ? "#3AD6A0" : "#8CBEFF";
    const bouge = (initial[s.id] ?? "") !== s.jour_fixe;
    const nbEx = (s.programme_exercices || []).length;
    return (
      <div key={s.id} role="button" onClick={() => !drag && setDeplacer(s)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", textAlign: "left", padding: "9px 10px 9px 4px", borderRadius: 14, cursor: "pointer",
        background: drag?.id === s.id ? "#1D2650" : bouge ? `${col}1A` : "rgba(255,255,255,0.04)", border: `1.5px solid ${bouge || drag?.id === s.id ? col : col + "44"}`,
        boxShadow: drag?.id === s.id ? `0 16px 34px rgba(0,0,0,0.6), 0 0 20px ${col}66` : anime === s.id ? `0 0 18px ${col}88` : "none",
        animation: anime === s.id ? "supersetIn .6s ease" : "none",
        transform: drag?.id === s.id ? `translate(${drag.dx}px, ${drag.dy}px) scale(1.04)` : "none",
        transition: drag?.id === s.id ? "none" : "transform .18s, box-shadow .2s, background .2s", position: "relative", zIndex: drag?.id === s.id ? 20 : 1 }}>
        <div onPointerDown={(e) => debutDrag(e, s)} onPointerMove={bougerDrag} onPointerUp={finDrag} onPointerCancel={finDrag} onClick={(e) => e.stopPropagation()}
          style={{ padding: "8px 2px 8px 4px", cursor: drag?.id === s.id ? "grabbing" : "grab", touchAction: "none", display: "flex", flexShrink: 0 }} aria-label="Glisser vers un autre jour">
          <GripVertical size={18} color={drag?.id === s.id ? col : C.textDim} />
        </div>
        <span style={{ width: 32, height: 32, borderRadius: 10, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: `${col}22`, border: `1px solid ${col}66` }}>
          {course ? <Footprints size={16} color={col} /> : <Dumbbell size={16} color={col} />}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.nom}</div>
          <div style={{ fontSize: 12, color: C.textMuted }}>
            {course ? "Course à pied" : `${nbEx} exercice${nbEx > 1 ? "s" : ""}`}
            {bouge && <span style={{ color: col, fontWeight: 800 }}> · déplacée (avant : {initial[s.id] ? initial[s.id].charAt(0).toUpperCase() + initial[s.id].slice(1) : "sans jour"})</span>}
          </div>
        </div>
        <ChevronRight size={16} color={col} style={{ flexShrink: 0 }} />
      </div>
    );
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }} onClick={onClose}>
      <div ref={boiteRef} style={{ width: "100%", maxWidth: 440, maxHeight: "90vh", overflowY: "auto", overflowX: "hidden", borderRadius: 22 }} onClick={(e) => e.stopPropagation()}>
      <Card style={{ width: "100%", textAlign: "left" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1 }}><SectionHead icon={Calendar} title="Organiser la semaine" /></div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted }}><X size={16} /></button>
        </div>
        <div style={{ fontSize: 13, color: C.textMuted, margin: "-4px 0 12px" }}>Glisse ⋮⋮ une séance vers un autre jour, ou touche-la pour choisir.</div>
        {seances === null ? (
          <div style={{ color: C.textMuted, textAlign: "center", padding: 24 }}>Chargement...</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {jours.map((j) => {
              const duJour = visibles.filter((s) => s.jour_fixe === j);
              if (j === "" && duJour.length === 0 && !drag) return null;
              const survol = drag && drag.cible === j && drag.depart !== j;
              return (
                <div key={j || "aucun"} ref={(el) => { jourRefs.current[j || "aucun"] = el; }} style={{ display: "grid", gridTemplateColumns: "44px 1fr", gap: 8, alignItems: "start", borderRadius: 14, padding: 3, margin: -3,
                  background: survol ? "rgba(245,184,51,0.12)" : "transparent", outline: survol ? "1.5px dashed rgba(245,184,51,0.8)" : "1.5px dashed transparent", transition: "background .15s, outline-color .15s" }}>
                  <div style={{ fontSize: 12.5, fontWeight: 900, color: duJour.length ? "#F5B833" : C.textDim, paddingTop: duJour.length ? 15 : 9 }}>{j ? JOURS_SEMAINE_LABEL[j] : "Libre"}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {duJour.length ? duJour.map(carteSeance) : (
                      <div style={{ fontSize: 12.5, color: C.textDim, padding: "8px 10px", borderRadius: 12, border: "1px dashed rgba(255,255,255,0.1)" }}><Moon size={13} style={ICONE_LIGNE} />Repos</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {aSupprimer.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14, padding: "9px 12px", borderRadius: 12, background: "rgba(255,93,108,0.08)", border: "1px solid rgba(255,93,108,0.4)", animation: "carteIn .2s ease" }}>
            <Trash2 size={15} color={C.red} />
            <span style={{ flex: 1, fontSize: 13, color: C.text, fontWeight: 700 }}>{aSupprimer.length} séance{aSupprimer.length > 1 ? "s" : ""} à supprimer</span>
            <button type="button" onClick={() => setASupprimer([])} style={{ background: "transparent", border: "none", color: C.red, fontSize: 13, fontWeight: 800, padding: 0 }}>Annuler</button>
          </div>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button onClick={onClose} style={{ flex: 1, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, borderRadius: 14, padding: "13px", fontWeight: 700, fontSize: 15 }}>Annuler</button>
          <button onClick={enregistrer} disabled={saving} style={{ flex: 1.6, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 15, opacity: saving ? 0.6 : 1 }}>
            {saving ? "Enregistrement..." : nbModifs ? `Enregistrer (${nbModifs})` : "Fermer"}
          </button>
        </div>
      </Card>
      </div>
      {deplacer && (
        <FeuilleBas titre={`Déplacer « ${deplacer.nom} »`} couleur="#F5B833" onClose={() => setDeplacer(null)}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
            {jours.map((j) => {
              const nb = visibles.filter((s) => s.jour_fixe === j && s.id !== deplacer.id).length;
              return (
                <TuileChoix key={j || "aucun"} actif={deplacer.jour_fixe === j} couleur="#F5B833" onClick={() => choisirJour(j)}>
                  <span style={{ fontSize: 15, fontWeight: 900, color: deplacer.jour_fixe === j ? "#F5B833" : C.text }}>{j ? JOURS_SEMAINE_LABEL[j] : "Libre"}</span>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: C.textDim }}>{nb ? `${nb} séance${nb > 1 ? "s" : ""}` : j ? "repos" : "sans jour"}</span>
                </TuileChoix>
              );
            })}
          </div>
          <button type="button" onClick={() => { const id = deplacer.id; setDeplacer(null); setASupprimer((p) => [...p, id]); if (navigator.vibrate) navigator.vibrate(12); }}
            style={{ width: "100%", marginTop: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px", borderRadius: 14, background: "rgba(255,93,108,0.08)", border: "1.5px solid rgba(255,93,108,0.55)", color: C.red, fontWeight: 800, fontSize: 14.5 }}>
            <Trash2 size={16} /> Supprimer cette séance
          </button>
        </FeuilleBas>
      )}
    </div>
  );
}
