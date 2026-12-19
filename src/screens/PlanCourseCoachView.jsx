import { ChevronRight, Footprints, Trash2 } from "lucide-react";
import { useState } from "react";
import { PlanSemaines } from "../components/course";
import { Card, FontImports, IconBadge } from "../components/ui";
import { supprimerLignes } from "../lib/api";
import { semaineDuPlan } from "../lib/course";
import { formatDateDisplay } from "../lib/dates";
import { appShellStyle } from "../lib/layout";
import { C } from "../lib/theme";
import { CourseSeanceForm } from "./CourseSeanceForm";
import { demanderConfirmation } from "../lib/confirmation";

// Coach : le plan du mois complet, toujours accessible et modifiable (le client ne voit que la semaine en cours)
export function PlanCourseCoachView({ client, programmesPlan, seances, onBack, onRecharger, onRegenerer, onSupprime, fireToast }) {
  const [edition, setEdition] = useState(null);
  const [suppression, setSuppression] = useState(false);
  const supprimerPlan = async () => {
    if (!(await demanderConfirmation(`Veux-tu vraiment supprimer tout le plan course du mois de ${client.prenom || "ce client"} (${programmesPlan.length} séances) ? Les résultats déjà saisis par le client restent dans son historique.`))) return;
    setSuppression(true);
    const ids = programmesPlan.map((p) => p.id);
    const res = await supprimerLignes("programmes", ids);
    setSuppression(false);
    if (!res.ok) { fireToast(res.message); return; }
    fireToast("Plan course supprimé", "green");
    onSupprime && onSupprime(ids);
  };
  const debut = programmesPlan[0]?.plan_debut;
  const semCourante = semaineDuPlan(debut);
  const plan = programmesPlan.map((p) => ({ id: p.id, semaine: p.plan_semaine, jour: p.jour_fixe, nom: p.nom, blocs: p.course_blocs || [], fait: (seances || []).some((x) => x.programme_id === p.id) }));
  const statut = !debut ? "" : semCourante < 1 ? `Commence le ${formatDateDisplay(String(debut).slice(0, 10))}` : semCourante > 4 ? "Plan terminé · crée le mois suivant" : `Semaine ${semCourante}/4 en cours`;
  const fait = plan.filter((s) => s.fait).length;
  return (
    <div style={appShellStyle}>
      <FontImports />
      <div style={{ width: "100%", maxWidth: 440, padding: "24px 16px 40px", textAlign: "left", display: "flex", flexDirection: "column", gap: 14 }}>
        <button onClick={onBack} style={{ alignSelf: "flex-start", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(110,150,255,0.4)", borderRadius: 999, color: C.text, fontWeight: 700, fontSize: 14, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px" }}>
          <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} /> Retour
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <IconBadge icon={Footprints} color="#3AD6A0" size={48} iconSize={23} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, color: C.textOnBgMuted, fontWeight: 700 }}>Plan du mois · {client.prenom}</div>
            <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.15, color: C.textOnBg }}>{programmesPlan[0]?.plan_objectif || "Course à pied"}</div>
          </div>
        </div>
        <Card style={{ border: "1.5px solid rgba(58,214,160,0.6)", boxShadow: "0 0 18px rgba(58,214,160,0.25), 0 10px 28px rgba(0,0,0,0.4)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: semCourante > 4 ? "#F5B833" : "#3AD6A0" }}>{statut}</div>
            <div style={{ fontSize: 13, fontWeight: 800, color: C.text }}>{fait}/{plan.length} faites</div>
          </div>
          <div style={{ height: 7, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginTop: 10 }}>
            <div style={{ width: `${plan.length ? (fait / plan.length) * 100 : 0}%`, height: "100%", background: "#3AD6A0", boxShadow: "0 0 10px rgba(58,214,160,0.6)" }} />
          </div>
          <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 10 }}>Touche une séance pour la modifier : le client voit la nouvelle version dès sa prochaine ouverture. Il ne voit que la semaine en cours.</div>
        </Card>
        <PlanSemaines plan={plan} semaineCourante={semCourante} onOuvrir={(idx) => setEdition(programmesPlan.find((p) => p.id === plan[idx].id))} />
        <button onClick={onRegenerer} style={{ background: "rgba(58,214,160,0.12)", border: "1.5px solid rgba(58,214,160,0.7)", color: "#3AD6A0", borderRadius: 16, padding: "13px", fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Footprints size={17} /> Créer le mois suivant / refaire le plan
        </button>
        <button onClick={supprimerPlan} disabled={suppression} style={{ background: "rgba(255,93,108,0.08)", border: "1.5px solid rgba(255,93,108,0.55)", color: C.red, borderRadius: 16, padding: "12px", fontWeight: 800, fontSize: 14.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: suppression ? 0.6 : 1 }}>
          <Trash2 size={16} /> {suppression ? "Suppression…" : "Supprimer le plan"}
        </button>
      </div>
      {edition && (
        <CourseSeanceForm clientId={client.id} editingProgramme={edition} onClose={() => setEdition(null)} onCreated={onRecharger} fireToast={fireToast} />
      )}
    </div>
  );
}
