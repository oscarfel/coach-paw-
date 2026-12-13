import { Footprints, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PlanSemaines } from "../components/course";
import { ChoixDeroulant } from "../components/feuilles";
import { Card, Field, SectionHead } from "../components/ui";
import { COURSE_NIVEAUX, COURSE_OBJECTIFS, genererPlanCourse, lundiIso, parseAllureSec } from "../lib/course";
import { JOURS_SEMAINE, JOURS_SEMAINE_LABEL } from "../lib/jours";
import { inputStyle } from "../lib/styles";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { CourseSeanceForm } from "./CourseSeanceForm";

// modeModele : crée / modifie un plan type (sans client) ; modele : plan type de départ (pré-remplit tout)
export function PlanCourseGenerateur({ client, onClose, onCreated, fireToast, modele = null, modeModele = false, onSaveModele = null }) {
  const [objectif, setObjectif] = useState(modele?.objectif || "5k");
  const [niveau, setNiveau] = useState(modele?.niveau || "debutant");
  const [nb, setNb] = useState(modele?.seances_par_semaine || 3);
  const [jours, setJours] = useState(Array.isArray(modele?.jours) && modele.jours.length ? modele.jours : ["lundi", "mercredi", "dimanche"]);
  const [allure, setAllure] = useState(modele?.allure || "");
  const [mois, setMois] = useState(modele?.mois || 1);
  const [nomPlan, setNomPlan] = useState(modele?.nom || "");
  const premierRendu = useRef(!!(modele && Array.isArray(modele.seances) && modele.seances.length));
  const [debut, setDebut] = useState(() => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return lundiIso(d); });
  const [remplacer, setRemplacer] = useState(true);
  const [saving, setSaving] = useState(false);
  const [plan, setPlan] = useState(() => (premierRendu.current ? modele.seances : genererPlanCourse({ objectif: "5k", niveau: "debutant", seancesParSemaine: 3, jours: ["lundi", "mercredi", "dimanche"], allureFacileSec: null, mois: 1 })));
  const [modifie, setModifie] = useState(premierRendu.current);
  const [editionIdx, setEditionIdx] = useState(null);

  const allureSec = parseAllureSec(allure);
  const joursTries = [...jours].sort((a, b) => JOURS_SEMAINE.indexOf(a) - JOURS_SEMAINE.indexOf(b));
  // Le plan est régénéré quand les réglages changent (les retouches manuelles sont alors perdues)
  useEffect(() => {
    if (premierRendu.current) { premierRendu.current = false; return; } // plan type chargé : on garde ses retouches
    setPlan(genererPlanCourse({ objectif, niveau, seancesParSemaine: nb, jours: joursTries, allureFacileSec: allureSec, mois }));
    setModifie(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objectif, niveau, nb, jours.join(","), allureSec, mois]);

  const nomParDefaut = `${COURSE_OBJECTIFS[objectif]?.label || "Course"} · ${COURSE_NIVEAUX[niveau] || ""} · mois ${mois}`;
  const creer = async () => {
    if (jours.length < nb) { fireToast(`Choisis ${nb} jours de course`); return; }
    if (modeModele) {
      setSaving(true);
      const ok = await onSaveModele({ nom: nomPlan.trim() || nomParDefaut, objectif, niveau, seances_par_semaine: nb, jours: joursTries, mois, allure: allure || null, seances: plan });
      setSaving(false);
      if (ok !== false) onClose();
      return;
    }
    setSaving(true);
    try {
      if (remplacer) {
        const { error: eDel } = await supabase.from("programmes").delete().eq("profil_id", client.id).eq("type_seance", "course").not("plan_semaine", "is", null);
        if (eDel) throw eDel;
      }
      const planId = `plan_${Date.now().toString(36)}`;
      const lignes = plan.map((s) => ({
        profil_id: client.id, nom: s.nom, muscle: "Course à pied", jour_fixe: s.jour, type_seance: "course",
        course_blocs: s.blocs, course_consigne: s.consigne || null, plan_id: planId, plan_semaine: s.semaine, plan_debut: debut,
        plan_objectif: `${COURSE_OBJECTIFS[objectif].label} · mois ${mois}`,
      }));
      const { error } = await supabase.from("programmes").insert(lignes);
      if (error) throw error;
      fireToast("Plan du mois créé", "green");
      onCreated && onCreated();
      onClose();
    } catch (err) {
      console.error(err);
      fireToast(/type_seance|plan_|course_|column/i.test(err?.message || "") ? "Lance d'abord le script SQL « course » dans Supabase" : "Erreur création du plan");
    } finally {
      setSaving(false);
    }
  };

  const enEdition = editionIdx != null ? plan[editionIdx] : null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 460, maxHeight: "90vh", overflowY: "auto", textAlign: "left" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1 }}><SectionHead icon={Footprints} title={modeModele ? (modele?.id ? "Modifier le plan type" : "Nouveau plan type") : "Plan course du mois"} color="#3AD6A0" /></div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted }}><X size={16} /></button>
        </div>
        {!modeModele && modele && client && (
          <div style={{ fontSize: 13, color: C.textMuted, margin: "-4px 0 12px" }}>Plan type « <b style={{ color: C.text }}>{modele.nom}</b> » pour <b style={{ color: C.text }}>{client.prenom}</b> : choisis la date de début, ajuste si besoin, puis crée.</div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {modeModele && <Field label="Nom du plan type"><input style={inputStyle} value={nomPlan} onChange={(e) => setNomPlan(e.target.value)} placeholder={nomParDefaut} /></Field>}
          <ChoixDeroulant label="Objectif" valeur={objectif} onChange={setObjectif} couleur="#3AD6A0" options={[
            { value: "debuter", label: "Débuter / courir 30 min", desc: "Alternance course-marche jusqu'à 30 min sans s'arrêter" },
            { value: "5k", label: "5 km", desc: "Premier 5 km ou améliorer son temps" },
            { value: "10k", label: "10 km", desc: "Fractionné + seuil pour tenir l'allure" },
            { value: "semi", label: "Semi-marathon", desc: "21,1 km : seuil et sorties longues" },
            { value: "marathon", label: "Marathon", desc: "42,2 km : allure marathon et volume" },
          ]} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <ChoixDeroulant label="Niveau" valeur={niveau} onChange={setNiveau} options={[
              { value: "debutant", label: "Débutant", desc: "Court peu ou pas, footing ≈ 25 min" },
              { value: "intermediaire", label: "Intermédiaire", desc: "Court régulièrement, footing ≈ 35 min" },
              { value: "confirme", label: "Confirmé", desc: "Habitué, footing ≈ 45 min" },
            ]} />
            <ChoixDeroulant label="Séances / semaine" valeur={nb} onChange={(v) => { setNb(v); setJours((js) => js.slice(0, v)); }} options={[
              { value: 1, label: "1 séance", desc: "Un footing qui progresse" },
              { value: 2, label: "2 séances", desc: "Footing + séance de qualité" },
              { value: 3, label: "3 séances", desc: "+ sortie longue le week-end" },
              { value: 4, label: "4 séances", desc: "+ un second footing" },
            ]} />
          </div>
          <ChoixDeroulant label={`Jours de course (${jours.length}/${nb})`} valeur={jours} onChange={setJours} multiple max={nb} couleur="#F5B833"
            options={JOURS_SEMAINE.map((j) => ({ value: j, label: j.charAt(0).toUpperCase() + j.slice(1), court: JOURS_SEMAINE_LABEL[j] }))} placeholder="Choisir les jours" />
          {nb > 1 && <div style={{ fontSize: 12, color: C.textDim, marginTop: -4 }}>La séance de qualité tombe sur le 2e jour : évite la veille ou le lendemain des jambes.</div>}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="Allure footing (optionnel)"><input style={inputStyle} value={allure} onChange={(e) => setAllure(e.target.value)} placeholder="ex : 6:30" /></Field>
            <ChoixDeroulant label="Mois du plan" valeur={mois} onChange={setMois} options={[1, 2, 3, 4, 5, 6].map((m) => ({ value: m, label: `Mois ${m}`, desc: m === 1 ? "Démarrage" : "La charge continue de monter" }))} />
          </div>
          {!modeModele && (
            <>
              <Field label="Début (lundi de la semaine 1)"><input type="date" style={inputStyle} value={debut} onChange={(e) => setDebut(lundiIso(new Date(`${e.target.value}T12:00:00`)))} /></Field>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: C.textMuted }}>
                <input type="checkbox" checked={remplacer} onChange={(e) => setRemplacer(e.target.checked)} /> Remplacer le plan de course actuel
              </label>
            </>
          )}

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>Aperçu du plan</div>
              <div style={{ fontSize: 12, color: modifie ? "#F5B833" : C.textDim }}>{modifie ? "Retouché" : "Touche une séance pour la modifier"}</div>
            </div>
            <PlanSemaines plan={plan} onOuvrir={(idx) => setEditionIdx(idx)} />
          </div>
          <button onClick={creer} disabled={saving} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "14px", fontWeight: 800, fontSize: 15, opacity: saving ? 0.6 : 1 }}>
            {saving ? "Enregistrement..." : modeModele ? "Enregistrer le plan type" : "Créer le plan du mois"}
          </button>
        </div>
      </Card>
      {enEdition && (
        <CourseSeanceForm
          modeLocal
          editingProgramme={{ nom: enEdition.nom, jour_fixe: enEdition.jour, course_blocs: enEdition.blocs, course_consigne: enEdition.consigne }}
          onClose={() => setEditionIdx(null)}
          fireToast={fireToast}
          onLocalSave={(l) => { setPlan((pl) => pl.map((s, i) => (i === editionIdx ? { ...s, nom: l.nom, jour: l.jour_fixe, blocs: l.course_blocs, consigne: l.course_consigne } : s))); setModifie(true); }}
        />
      )}
    </div>
  );
}
