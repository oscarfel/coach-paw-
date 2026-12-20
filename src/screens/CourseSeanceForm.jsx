import { ChevronDown, Footprints, GripVertical, Plus, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { SchemaBlocsCourse } from "../components/course";
import { ChoixDeroulant } from "../components/feuilles";
import { GlisserSupprimer } from "../components/GlisserSupprimer";
import { Card, Field, SectionHead } from "../components/ui";
import { supprimerLignes } from "../lib/api";
import { COURSE_BLOCS_REPETES, COURSE_DESC_BLOC, COURSE_TYPES_BLOC, COURSE_ZONES, ZONE_PAR_DEFAUT, estimerCourse, resumeBloc } from "../lib/course";
import { aDejaGlisse } from "../lib/glisser";
import { nouvelIdBloc } from "../lib/ids";
import { JOURS_SEMAINE } from "../lib/jours";
import { inputStyle } from "../lib/styles";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

// modeLocal : modifie une séance de l'aperçu du plan (pas encore en base) et la renvoie via onLocalSave.
export function CourseSeanceForm({ clientId, editingProgramme, onClose, onCreated, fireToast, entete = null, modeLocal = false, onLocalSave = null }) {
  const p = editingProgramme || {};
  // Nouvelle séance : vide, c'est au coach de composer (le plan du mois, lui, arrive pré-rempli)
  const blocsInit = (Array.isArray(p.course_blocs) ? p.course_blocs : Array.isArray(p.courseBlocs) ? p.courseBlocs : [])
    .map((b) => ({ zone: ZONE_PAR_DEFAUT[b.type] || "z2", ...b }));
  const [nom, setNom] = useState(p.nom || "");
  const [jourFixe, setJourFixe] = useState(p.jour_fixe || p.jourFixe || "");
  const [consigne, setConsigne] = useState(p.course_consigne || p.courseConsigne || "");
  const [blocs, setBlocs] = useState(blocsInit);
  const [ouvertId, setOuvertId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [choixBloc, setChoixBloc] = useState(false);

  // Glisser-déposer des blocs (doigt ou souris) par la poignée
  const itemRefs = useRef({});
  const [drag, setDrag] = useState(null); // { id, dernierY, dy }
  const ECART = 10;
  const debutDrag = (e, id) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignoré */ }
    setOuvertId(null);
    if (navigator.vibrate) navigator.vibrate(10);
    setDrag({ id, dernierY: e.clientY, dy: 0 });
  };
  const bougerDrag = (e) => {
    if (!drag) return;
    let dy = drag.dy + (e.clientY - drag.dernierY);
    const idx = blocs.findIndex((b) => b.id === drag.id);
    const suivant = blocs[idx + 1], precedent = blocs[idx - 1];
    const hSuiv = suivant && itemRefs.current[suivant.id] ? itemRefs.current[suivant.id].offsetHeight + ECART : 0;
    const hPrec = precedent && itemRefs.current[precedent.id] ? itemRefs.current[precedent.id].offsetHeight + ECART : 0;
    if (suivant && dy > hSuiv / 2) {
      setBlocs((bs) => { const a = [...bs]; [a[idx], a[idx + 1]] = [a[idx + 1], a[idx]]; return a; });
      dy -= hSuiv;
      if (navigator.vibrate) navigator.vibrate(5);
    } else if (precedent && dy < -hPrec / 2) {
      setBlocs((bs) => { const a = [...bs]; [a[idx], a[idx - 1]] = [a[idx - 1], a[idx]]; return a; });
      dy += hPrec;
      if (navigator.vibrate) navigator.vibrate(5);
    }
    setDrag({ ...drag, dernierY: e.clientY, dy });
  };
  const finDrag = () => setDrag(null);

  const majBloc = (id, champ, val) => setBlocs((bs) => bs.map((b) => (b.id === id ? { ...b, [champ]: val, ...(champ === "type" ? { zone: ZONE_PAR_DEFAUT[val] || b.zone } : {}) } : b)));
  const supprimerBloc = async (b) => {
    const label = (COURSE_TYPES_BLOC[b.type] || COURSE_TYPES_BLOC.footing).label;
    if (!(await demanderConfirmation(`Veux-tu vraiment supprimer le bloc « ${label} · ${resumeBloc(b)} » ?`))) return;
    setBlocs((bs) => bs.filter((x) => x.id !== b.id));
  };
  const ajouter = (type) => {
    const id = nouvelIdBloc();
    const repete = COURSE_BLOCS_REPETES.includes(type);
    setBlocs((bs) => [...bs, { id, type, reps: repete ? 4 : 1, effort: type === "fractionne" ? 400 : 10, effortUnite: type === "fractionne" ? "m" : "min", recup: repete ? 1 : 0, recupUnite: "min", recupType: type === "course_marche" ? "marche" : "trot", zone: ZONE_PAR_DEFAUT[type] || "z2", allure: "", consigne: "" }]);
    setOuvertId(id);
  };

  const enregistrer = async () => {
    if (!nom.trim()) { fireToast("Donne un nom à la séance"); return; }
    if (blocs.length === 0) { fireToast("Ajoute au moins un bloc"); return; }
    const ligne = { nom: nom.trim(), muscle: "Course à pied", jour_fixe: jourFixe || null, type_seance: "course", course_blocs: blocs, course_consigne: consigne || null };
    if (modeLocal) { onLocalSave && onLocalSave(ligne); onClose(); return; }
    setSaving(true);
    try {
      const { error } = p.id
        ? await supabase.from("programmes").update({ ...ligne, updated_at: new Date().toISOString() }).eq("id", p.id)
        : await supabase.from("programmes").insert({ ...ligne, profil_id: clientId });
      if (error) throw error;
      fireToast(p.id ? "Séance modifiée · le client voit la nouvelle version" : "Séance de course créée", "green");
      onCreated && onCreated();
      onClose();
    } catch (err) {
      console.error(err);
      fireToast(/type_seance|course_|column/i.test(err?.message || "") ? "Lance d'abord le script SQL « course » dans Supabase" : "Erreur enregistrement de la séance");
    } finally {
      setSaving(false);
    }
  };

  const supprimerSeance = async () => {
    if (!(await demanderConfirmation(`Veux-tu vraiment supprimer définitivement la séance « ${p.nom || nom} » ? Le client ne la verra plus dans son programme.`))) return;
    setSaving(true);
    const res = await supprimerLignes("programmes", p.id);
    setSaving(false);
    if (!res.ok) { fireToast(res.message); return; }
    fireToast("Séance supprimée", "green");
    onCreated && onCreated();
    onClose();
  };
  const etiquette = { fontSize: 11.5, color: C.textMuted, fontWeight: 700, marginBottom: 4 };
  const champ = { ...inputStyle, padding: "10px 12px", fontSize: 15 };
  const segment = (options, valeur, onChange, col) => (
    <div style={{ display: "flex", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: 3, gap: 3 }}>
      {options.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} style={{ flex: 1, padding: "8px 4px", borderRadius: 9, fontSize: 13, fontWeight: 800, border: "none",
          color: valeur === v ? "#06171F" : C.textMuted, background: valeur === v ? col : "transparent" }}>{l}</button>
      ))}
    </div>
  );
  const iconBtn = { width: 34, height: 34, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, padding: 0, flexShrink: 0 };
  const { minutes, km } = estimerCourse(blocs);

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: modeLocal ? 230 : 100, padding: 16 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 440, maxHeight: "90vh", overflowY: "auto", textAlign: "left" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1 }}><SectionHead icon={Footprints} title={p.id || (modeLocal && p.nom) ? "Modifier la course" : "Nouvelle séance de course"} color="#3AD6A0" /></div>
          <button onClick={onClose} style={iconBtn}><X size={16} /></button>
        </div>
        {entete}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 10 }}>
            <Field label="Nom"><input style={champ} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="ex : Fractionné court" /></Field>
            <ChoixDeroulant label="Jour" valeur={jourFixe} onChange={setJourFixe} couleur="#F5B833"
              options={[{ value: "", label: "Sans jour", desc: "Séance à faire quand il veut" }, ...JOURS_SEMAINE.map((j) => ({ value: j, label: j.charAt(0).toUpperCase() + j.slice(1) }))]} />
          </div>

          {/* Aperçu de la séance */}
          <div style={{ borderRadius: 16, padding: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: C.textMuted, fontWeight: 700, marginBottom: 8 }}>
              <span>Aperçu</span><span style={{ color: C.text }}>≈ {minutes} min{km ? ` · ${String(km).replace(".", ",")} km` : ""}</span>
            </div>
            <SchemaBlocsCourse blocs={blocs} />
          </div>

          {blocs.length === 0 && (
            <div style={{ borderRadius: 16, padding: "20px 14px", textAlign: "center", border: "1.5px dashed rgba(140,190,255,0.35)", color: C.textMuted, fontSize: 13.5 }}>
              Aucun bloc pour l'instant.<br />Ajoute l'échauffement, puis le corps de la séance.
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: ECART }}>
          {blocs.map((b, i) => {
            const t = COURSE_TYPES_BLOC[b.type] || COURSE_TYPES_BLOC.footing;
            const repete = COURSE_BLOCS_REPETES.includes(b.type) || Number(b.reps) > 1;
            const ouvert = ouvertId === b.id;
            const glisse = drag?.id === b.id;
            return (
              <GlisserSupprimer key={b.id} rayon={18} actif={!ouvert && !drag} onSupprimer={() => supprimerBloc(b)}>
                <div ref={(el) => { itemRefs.current[b.id] = el; }} style={{ borderRadius: 18, background: glisse ? C.card2 || "#1D2650" : "rgba(255,255,255,0.04)", border: `1.5px solid ${ouvert || glisse ? t.color : t.color + "55"}`,
                  boxShadow: glisse ? `0 16px 34px rgba(0,0,0,0.55), 0 0 20px ${t.color}55` : ouvert ? `0 0 16px ${t.color}33` : "none", overflow: "hidden",
                  transform: glisse ? `translateY(${drag.dy}px) scale(1.03)` : "none", transition: glisse ? "none" : "transform .18s ease, box-shadow .18s", position: "relative", zIndex: glisse ? 5 : 1, touchAction: drag ? "none" : "auto" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px 10px 6px" }}>
                    <div data-poignee="" onPointerDown={(e) => debutDrag(e, b.id)} onPointerMove={bougerDrag} onPointerUp={finDrag} onPointerCancel={finDrag}
                      style={{ display: "flex", alignItems: "center", gap: 2, padding: "6px 2px 6px 4px", cursor: glisse ? "grabbing" : "grab", touchAction: "none", flexShrink: 0 }} aria-label="Glisser pour déplacer">
                      <GripVertical size={18} color={glisse ? t.color : C.textDim} />
                      <span style={{ width: 26, height: 26, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12.5, fontWeight: 900, color: "#06171F", background: t.color }}>{i + 1}</span>
                    </div>
                    <button type="button" onClick={() => !drag && setOuvertId(ouvert ? null : b.id)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", textAlign: "left", cursor: "pointer", padding: 0 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: t.color }}>{t.label}{b.zone && COURSE_ZONES[b.zone] ? ` · ${COURSE_ZONES[b.zone].label}` : ""}</div>
                        <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{resumeBloc(b)}</div>
                      </div>
                      <ChevronDown size={18} color={C.textMuted} style={{ transform: ouvert ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                    </button>
                  </div>
                  {ouvert && (
                    <div style={{ padding: "0 12px 12px", display: "flex", flexDirection: "column", gap: 10 }}>
                      <div>
                        <ChoixDeroulant valeur={b.type} onChange={(v) => majBloc(b.id, "type", v)} couleur={t.color} label=""
                          options={Object.entries(COURSE_TYPES_BLOC).map(([k, v]) => ({ value: k, label: v.label, desc: COURSE_DESC_BLOC[k] }))} />
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: repete ? "80px 1fr" : "1fr", gap: 8 }}>
                        {repete && <div><div style={etiquette}>Répétitions</div><input type="number" inputMode="numeric" style={{ ...champ, textAlign: "center", fontWeight: 800 }} value={b.reps} onChange={(e) => majBloc(b.id, "reps", e.target.value)} /></div>}
                        <div><div style={etiquette}>{b.type === "course_marche" ? "Course" : "Durée ou distance"}</div><input type="number" inputMode="decimal" style={{ ...champ, fontWeight: 800 }} value={b.effort} onChange={(e) => majBloc(b.id, "effort", e.target.value)} /></div>
                      </div>
                      {segment([["min", "min"], ["s", "sec"], ["km", "km"], ["m", "m"]], b.effortUnite, (v) => majBloc(b.id, "effortUnite", v), t.color)}
                      {repete && (
                        <>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            <div><div style={etiquette}>Récupération</div><input type="number" inputMode="decimal" style={{ ...champ, fontWeight: 800 }} value={b.recup ?? ""} onChange={(e) => majBloc(b.id, "recup", e.target.value)} /></div>
                            <div><div style={etiquette}>Unité</div>{segment([["min", "min"], ["s", "sec"]], b.recupUnite || "min", (v) => majBloc(b.id, "recupUnite", v), "#8CBEFF")}</div>
                          </div>
                          <div><div style={etiquette}>Pendant la récup</div>{segment([["trot", "Trottiner"], ["marche", "Marcher"], ["repos", "Arrêt"]], b.recupType || "trot", (v) => majBloc(b.id, "recupType", v), "#8CBEFF")}</div>
                        </>
                      )}
                      <div>
                        <div style={etiquette}>Zone d'intensité</div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 5 }}>
                          {Object.entries(COURSE_ZONES).map(([k, z]) => {
                            const actif = b.zone === k;
                            return (
                              <button key={k} type="button" onClick={() => majBloc(b.id, "zone", actif ? null : k)} style={{ padding: "8px 2px", borderRadius: 11, textAlign: "center", border: `1.5px solid ${actif ? z.color : z.color + "44"}`, background: actif ? `${z.color}26` : "transparent", boxShadow: actif ? `0 0 10px ${z.color}66` : "none" }}>
                                <div style={{ fontSize: 13.5, fontWeight: 900, color: z.color }}>Z{k.slice(1)}</div>
                                <div style={{ fontSize: 11, color: C.textMuted, fontWeight: 700 }}>{z.nom}</div>
                              </button>
                            );
                          })}
                        </div>
                        {b.zone && COURSE_ZONES[b.zone] && <div style={{ fontSize: 12, color: C.textDim, marginTop: 5 }}>{COURSE_ZONES[b.zone].info}</div>}
                      </div>
                      <div><div style={etiquette}>Allure cible (optionnel)</div><input style={champ} value={b.allure || ""} onChange={(e) => majBloc(b.id, "allure", e.target.value)} placeholder="ex : 5:10/km" /></div>
                      <div><div style={etiquette}>Consigne (optionnel)</div><input style={champ} value={b.consigne || ""} onChange={(e) => majBloc(b.id, "consigne", e.target.value)} placeholder="ex : relâche les épaules" /></div>
                    </div>
                  )}
                </div>
              </GlisserSupprimer>
            );
          })}
          </div>
          {blocs.length > 0 && !aDejaGlisse() && (
            <div style={{ fontSize: 12, color: C.textDim, textAlign: "center", marginTop: -4 }}>Glisse un bloc vers la gauche pour le supprimer</div>
          )}

          <button type="button" onClick={() => setChoixBloc(true)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "13px", borderRadius: 16, fontWeight: 800, fontSize: 15, color: "#3AD6A0", background: "rgba(58,214,160,0.1)", border: "1.5px dashed rgba(58,214,160,0.7)" }}>
            <Plus size={18} /> Ajouter un bloc
          </button>
          {choixBloc && (
            <div style={{ position: "fixed", inset: 0, zIndex: 240, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={() => setChoixBloc(false)}>
              <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, maxHeight: "78vh", overflowY: "auto", background: C.card, borderTop: "1.5px solid #3AD6A0", borderRadius: "22px 22px 0 0", padding: "16px 16px max(20px, env(safe-area-inset-bottom))", boxShadow: "0 -10px 30px rgba(58,214,160,0.2)", textAlign: "left" }}>
                <div style={{ width: 40, height: 4, borderRadius: 4, background: "rgba(255,255,255,0.2)", margin: "0 auto 12px" }} />
                <div style={{ fontSize: 17, fontWeight: 800, color: C.text, marginBottom: 10 }}>Ajouter un bloc</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {Object.entries(COURSE_TYPES_BLOC).map(([k, v]) => (
                    <button key={k} type="button" onClick={() => { ajouter(k); setChoixBloc(false); }} style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: "12px 14px", borderRadius: 14, cursor: "pointer", background: "rgba(255,255,255,0.04)", border: `1.5px solid ${v.color}55` }}>
                      <span style={{ width: 34, height: 34, borderRadius: 11, flexShrink: 0, background: `${v.color}22`, border: `1px solid ${v.color}88`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ width: 10, height: 10, borderRadius: "50%", background: v.color, boxShadow: `0 0 8px ${v.color}` }} />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{v.label}</div>
                        <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 1 }}>{COURSE_DESC_BLOC[k]}</div>
                      </div>
                      <span style={{ fontSize: 11.5, fontWeight: 800, color: COURSE_ZONES[ZONE_PAR_DEFAUT[k]]?.color }}>{COURSE_ZONES[ZONE_PAR_DEFAUT[k]]?.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <Field label="Consigne générale (optionnel)">
            <textarea style={{ ...champ, minHeight: 60, resize: "vertical" }} value={consigne} onChange={(e) => setConsigne(e.target.value)} placeholder="ex : hydrate-toi bien, terrain plat" />
          </Field>

          <div style={{ display: "flex", gap: 8 }}>
            {p.id && !modeLocal && (
              <button onClick={supprimerSeance} disabled={saving} aria-label="Supprimer la séance" style={{ width: 52, flexShrink: 0, background: "rgba(255,93,108,0.08)", border: "1.5px solid rgba(255,93,108,0.55)", color: C.red, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center" }}><Trash2 size={18} /></button>
            )}
            <button onClick={enregistrer} disabled={saving} style={{ flex: 1, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "14px", fontWeight: 800, fontSize: 15, opacity: saving ? 0.6 : 1 }}>
              {saving ? "Enregistrement..." : modeLocal ? (p.nom ? "Valider la modification" : "Enregistrer la séance") : p.id ? "Enregistrer les modifications" : "Créer la séance"}
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}
