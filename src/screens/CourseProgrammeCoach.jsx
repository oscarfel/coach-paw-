import { ChevronRight, ClipboardList, Footprints, TrendingUp, MessageCircle } from "lucide-react";
import { ListeBlocsCourse, ResultatCourseCoach, SchemaBlocsCourse } from "../components/course";
import { Card, FontImports, IconBadge, SectionHead } from "../components/ui";
import { estSeanceCourse } from "../lib/course";
import { appShellStyle } from "../lib/layout";
import { C } from "../lib/theme";
import { ICONE_LIGNE } from "../lib/styles";

export function CourseProgrammeCoach({ programme, seances, onBack, onEdit }) {
  const realisations = (seances || []).filter((s) => estSeanceCourse(s) && (s.programme_id === programme.id || s.nom_programme === programme.nom));
  // Comparaison avec la course précédente du client (tous programmes de course confondus)
  const toutesCourses = (seances || []).filter((s) => estSeanceCourse(s) && Number(s.distance_km) > 0);
  const derniere = realisations[0];
  // Comparaison avec la précédente séance du même genre (ex : « Fractionné · S1 » pour « Fractionné · S2 »)
  const base = (n) => String(n || "").split(" · ")[0].trim().toLowerCase();
  const precedente = derniere ? toutesCourses.find((s) => s.id !== derniere.id && String(s.date) <= String(derniere.date) && base(s.nom_programme) === base(derniere.nom_programme)) : null;
  return (
    <div style={appShellStyle}>
      <FontImports />
      <div style={{ width: "100%", maxWidth: 440, padding: "24px 16px 40px", textAlign: "left", display: "flex", flexDirection: "column", gap: 14 }}>
        <button onClick={onBack} style={{ alignSelf: "flex-start", background: "rgba(255,255,255,0.07)", border: "1px solid rgba(110,150,255,0.4)", borderRadius: 999, color: C.text, fontWeight: 700, fontSize: 14, display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px" }}>
          <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} /> Retour
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <IconBadge icon={Footprints} color="#3AD6A0" size={48} iconSize={23} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1, color: C.textOnBg }}>{programme.nom}</div>
              <div style={{ fontSize: 13.5, color: C.textOnBgMuted, marginTop: 2 }}>{programme.plan_objectif || "Course à pied"}{programme.plan_semaine ? ` · semaine ${programme.plan_semaine}/4` : ""}</div>
            </div>
          </div>
          <button onClick={onEdit} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "10px 14px", fontWeight: 800, fontSize: 14, flexShrink: 0 }}>Modifier</button>
        </div>
        <Card>
          <SectionHead icon={ClipboardList} title="Séance prévue" color="#3AD6A0" />
          <SchemaBlocsCourse blocs={programme.course_blocs || []} />
          <div style={{ marginTop: 12 }}><ListeBlocsCourse blocs={programme.course_blocs || []} /></div>
          {programme.course_consigne && <div style={{ marginTop: 10, fontSize: 13.5, color: C.textMuted }}><MessageCircle size={14} color="#8CBEFF" style={ICONE_LIGNE} />{programme.course_consigne}</div>}
        </Card>
        <SectionHead icon={TrendingUp} title="Dernière réalisation" />
        {derniere ? <ResultatCourseCoach seance={derniere} precedente={precedente} programme={programme} /> : <Card><div style={{ color: C.textMuted, fontSize: 13 }}>Le client n'a pas encore fait cette séance</div></Card>}
      </div>
    </div>
  );
}
