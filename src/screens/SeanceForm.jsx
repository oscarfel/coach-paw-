import { Calendar, ChevronRight, Plus, X } from "lucide-react";
import { useState } from "react";
import { Card, IconBadge, SectionHead } from "../components/ui";
import { estSeanceCourse } from "../lib/course";
import { TYPES_SEANCE } from "../lib/muscu";
import { C } from "../lib/theme";
import { CourseSeanceForm } from "./CourseSeanceForm";
import { OrganiserSemaine } from "./OrganiserSemaine";
import { SeanceFormMuscu } from "./SeanceFormMuscu";

export function SeanceForm(props) {
  const { editingProgramme, estModele, onClose } = props;
  const estCourse = estSeanceCourse(editingProgramme);
  const [type, setType] = useState(null);
  if (estModele) return <SeanceFormMuscu {...props} />;
  if (editingProgramme?.id) return estCourse ? <CourseSeanceForm {...props} /> : <SeanceFormMuscu {...props} />;
  const retour = (
    <button type="button" onClick={() => setType(null)} style={{ alignSelf: "flex-start", background: "transparent", border: "none", color: C.textMuted, fontSize: 13, fontWeight: 700, padding: "0 0 10px", display: "inline-flex", alignItems: "center", gap: 4 }}>
      <ChevronRight size={14} style={{ transform: "rotate(180deg)" }} /> Changer de type
    </button>
  );
  if (type === "course") return <CourseSeanceForm {...props} entete={retour} />;
  if (type === "organiser") return <OrganiserSemaine clientId={props.clientId} onClose={onClose} onCreated={props.onCreated} fireToast={props.fireToast} />;
  if (type === "muscu") return <SeanceFormMuscu {...props} entete={retour} />;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, textAlign: "left" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1 }}><SectionHead icon={Plus} title="Nouvelle séance" /></div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted }}><X size={16} /></button>
        </div>
        <div style={{ fontSize: 13.5, color: C.textMuted, margin: "-4px 0 14px" }}>Quel type de séance veux-tu créer ?</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {TYPES_SEANCE.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.key} type="button" onClick={() => setType(t.key)} style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left", padding: "16px 14px", borderRadius: 18, cursor: "pointer", background: `linear-gradient(135deg, ${t.color}14, rgba(255,255,255,0.02))`, border: `1.5px solid ${t.color}88`, boxShadow: `0 0 16px ${t.color}22` }}>
                <IconBadge icon={Icon} color={t.color} size={48} iconSize={23} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 17, fontWeight: 800, color: C.text }}>{t.label}</div>
                  <div style={{ fontSize: 13, color: C.textMuted, marginTop: 2 }}>{t.desc}</div>
                </div>
                <ChevronRight size={20} color={t.color} />
              </button>
            );
          })}
          {props.clientId && (
            <button type="button" onClick={() => setType("organiser")} style={{ alignSelf: "center", marginTop: 2, background: "transparent", border: "none", color: "#F5B833", fontSize: 13.5, fontWeight: 800, padding: "6px 10px", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Calendar size={15} /> Modifier le plan de la semaine
            </button>
          )}
        </div>
      </Card>
    </div>
  );
}
