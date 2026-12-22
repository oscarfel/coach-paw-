import { Check, ChevronRight, ClipboardList, Pill, ShoppingCart, X } from "lucide-react";
import { useEffect, useState } from "react";
import { COURSES_POINTS_PAR_ARTICLE, cleItemCourse, formatQteCourse, grouperItemsCourse, normaliserItemCourse } from "../lib/listesCourses";
import { chargerRecettesCoachPourMoi } from "../lib/recettes";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { RecettesClient } from "./RecettesClient";
import { Card, SectionHead, EtatVide } from "./ui";

export function ListeCoursesClient({ liste, profilId, onClose }) {
  const items = (liste?.items || []).map(normaliserItemCourse);
  const groupes = grouperItemsCourse(liste?.items || []);
  const storageKey = liste ? `courses_coches_${liste.id}` : null;
  const [coches, setCoches] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem(storageKey) || "[]")); } catch { return new Set(); }
  });
  const [anim, setAnim] = useState(null); // clé de l'article qui vient d'être coché (pop + « +0,5 pt »)

  useEffect(() => {
    if (!liste || !profilId) return;
    supabase.from("listes_courses_coches").select("coches").eq("profil_id", profilId).eq("liste_id", liste.id).maybeSingle()
      .then(({ data, error }) => { if (!error && data && Array.isArray(data.coches)) setCoches(new Set(data.coches)); });
  }, [liste?.id, profilId]);

  const toggle = (it) => {
    const k = cleItemCourse(it);
    const next = new Set(coches);
    const coche = !next.has(k);
    if (coche) next.add(k); else next.delete(k);
    setCoches(next);
    if (coche) { setAnim(k); setTimeout(() => setAnim((a) => (a === k ? null : a)), 900); if (navigator.vibrate) navigator.vibrate(15); }
    const arr = [...next];
    try { localStorage.setItem(storageKey, JSON.stringify(arr)); } catch { /* ignoré */ }
    if (profilId) {
      supabase.from("listes_courses_coches")
        .upsert({ profil_id: profilId, liste_id: liste.id, coches: arr, updated_at: new Date().toISOString() }, { onConflict: "profil_id,liste_id" })
        .then(({ error }) => { if (error) console.error("Sauvegarde cases cochées :", error.message); });
    }
  };

  const total = items.length;
  const fait = items.filter((it, i) => coches.has(`${i}:${it.nom}`)).length;
  const pct = total > 0 ? (fait / total) * 100 : 0;
  const reste = total - fait;

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 150, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={onClose}>
      <style>{`
        @keyframes coursePop { 0% { transform: scale(.6); } 60% { transform: scale(1.2); } 100% { transform: scale(1); } }
        @keyframes courseFloat { 0% { opacity: 0; transform: translateY(4px); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-22px); } }
        @keyframes courseIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
      `}</style>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "86vh", overflowY: "auto", textAlign: "left", padding: 18 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, color: "#F5B833", letterSpacing: "0.06em" }}>● COURSES</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: C.text, marginTop: 2 }}>{liste?.nom || "Ta liste de courses"}</div>
          </div>
          {total > 0 && <span style={{ fontSize: 12.5, fontWeight: 800, color: C.text, background: "rgba(255,255,255,0.08)", borderRadius: 999, padding: "4px 10px", flexShrink: 0 }}>{fait} / {total}</span>}
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, borderRadius: 12, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><X size={16} /></button>
        </div>

        {total === 0 ? (
          <EtatVide icone={ShoppingCart} texte={"Ton coach ne t'a pas encore envoyé de liste de courses"} />
        ) : (
          <>
            {/* Barre compacte avec le caddie qui avance */}
            <div style={{ position: "relative", height: 30, margin: "14px 0 4px" }}>
              <div style={{ position: "absolute", left: 0, right: 0, top: 13, height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)" }} />
              <div style={{ position: "absolute", left: 0, top: 13, height: 6, borderRadius: 999, width: `${pct}%`, background: "linear-gradient(90deg,#3B6FE0,#3AD6A0)", boxShadow: "0 0 10px rgba(58,214,160,0.5)", transition: "width .5s cubic-bezier(.34,1.3,.64,1)" }} />
              <div style={{ position: "absolute", top: 0, left: `calc(${pct}% - ${pct * 0.26}px)`, fontSize: 22, lineHeight: 1, transition: "left .5s cubic-bezier(.34,1.3,.64,1)", transform: "scaleX(-1)" }}><ShoppingCart size={22} color="#8CBEFF" /></div>
            </div>
            <div style={{ fontSize: 13, color: C.textMuted, marginBottom: 14 }}>
              {reste === 0 ? "Courses terminées, bravo ! 🎉" : `Encore ${reste} produit${reste > 1 ? "s" : ""}, tu tiens le bon bout 💪`}
              <span style={{ color: "#F5B833", fontWeight: 700 }}> · +{String(COURSES_POINTS_PAR_ARTICLE).replace(".", ",")} pt de palier par article</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {groupes.map((g) => {
                const faitsGroupe = g.items.filter((it) => coches.has(cleItemCourse(it))).length;
                return (
                  <div key={g.key} style={{ animation: "courseIn .35s ease both" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ width: 4, height: 18, borderRadius: 4, background: g.color, boxShadow: `0 0 8px ${g.color}` }} />
                      <span style={{ fontSize: 16 }}>{g.emoji}</span>
                      <span style={{ flex: 1, fontSize: 15, fontWeight: 800, color: C.text }}>{g.label}</span>
                      <span style={{ fontSize: 12, fontWeight: 800, color: g.color, background: `${g.color}1F`, borderRadius: 999, padding: "2px 9px" }}>{faitsGroupe}/{g.items.length}</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                      {g.items.map((it) => {
                        const k = cleItemCourse(it);
                        const ok = coches.has(k);
                        const q = formatQteCourse(it);
                        return (
                          <div key={k} onClick={() => toggle(it)} style={{ position: "relative", display: "flex", alignItems: "center", gap: 12, cursor: "pointer", borderRadius: 14, padding: "11px 12px",
                            background: ok ? "rgba(58,214,160,0.13)" : "rgba(255,255,255,0.04)", border: `1px solid ${ok ? "rgba(58,214,160,0.45)" : "rgba(255,255,255,0.08)"}`, transition: "background .25s, border-color .25s" }}>
                            <div style={{ width: 24, height: 24, borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                              background: ok ? C.green : "transparent", border: `2px solid ${ok ? C.green : "rgba(255,255,255,0.3)"}`, boxShadow: ok ? "0 0 10px rgba(58,214,160,0.6)" : "none",
                              animation: anim === k ? "coursePop .35s ease" : "none", transition: "background .2s" }}>
                              {ok && <Check size={15} color="#06171F" strokeWidth={3.5} />}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 14.5, fontWeight: 700, color: C.text, opacity: ok ? 0.72 : 1, textDecoration: ok ? "line-through" : "none", textDecorationColor: "rgba(255,255,255,0.55)", textDecorationThickness: 1.5 }}>{it.nom}</div>
                              {q && <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 1, opacity: ok ? 0.75 : 1 }}>{q}</div>}
                            </div>
                            {anim === k && <span style={{ position: "absolute", right: 12, top: 6, fontSize: 12, fontWeight: 800, color: "#F5B833", animation: "courseFloat .9s ease forwards", pointerEvents: "none" }}>+{String(COURSES_POINTS_PAR_ARTICLE).replace(".", ",")} pt</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

export function CoursesEtSupplements({ profilId, fireToast, coachIdListes = null }) {
  const [listeCourse, setListeCourse] = useState(null);
  const [supplements, setSupplements] = useState([]);
  const [showChoix, setShowChoix] = useState(false);
  const [showCourses, setShowCourses] = useState(false);
  const [showSupplements, setShowSupplements] = useState(false);
  const [recettesCoach, setRecettesCoach] = useState([]);
  const [showRecettes, setShowRecettes] = useState(false);

  useEffect(() => {
    if (!profilId) return;
    chargerRecettesCoachPourMoi(profilId, coachIdListes).then(setRecettesCoach).catch(() => setRecettesCoach([]));
    // Seulement les listes ENVOYÉES qui me sont destinées : à moi directement, ou « à tous »
    // par mon coach (jamais les listes de côté du coach, ni celles d'autres clients).
    supabase.from("listes_courses").select("*").order("updated_at", { ascending: false }).limit(50)
      .then(({ data }) => {
        const pourMoi = (data || []).filter((l) => l.envoyee !== false && (
          l.client_id === profilId || (!l.client_id && coachIdListes && l.coach_id === coachIdListes && coachIdListes !== profilId)
        ));
        setListeCourse(pourMoi[0] || null);
      });
    supabase.from("listes_supplements").select("*").order("created_at", { ascending: false })
      .then(({ data }) => setSupplements(data || []));
  }, [profilId]);


  return (
    // zIndex : le menu doit passer au-dessus des cartes qui suivent (elles sont positionnées)
    <div style={{ position: "relative", zIndex: showChoix ? 40 : "auto" }}>
      <button
        onClick={() => setShowChoix(!showChoix)}
        style={{
          width: 38, height: 38, borderRadius: "50%",
          background: C.blue, border: `2px solid ${C.cardBorderLight}`,
          display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: "0 0 10px rgba(59,111,224,0.4), 0 4px 12px rgba(0,0,0,0.4)",
        }}
      >
        <ShoppingCart size={17} color="#06171F" />
      </button>

      {showChoix && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 0 }} onClick={() => setShowChoix(false)} />
          <div style={{ position: "absolute", zIndex: 1, top: 46, right: 0, background: C.card, border: `1px solid ${C.cardBorderLight}`, borderRadius: 12, padding: 6, minWidth: 160, boxShadow: "0 8px 24px rgba(10,30,70,0.35)" }}>
            <button
              onClick={() => { setShowCourses(true); setShowChoix(false); }}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: C.text, padding: "9px 10px", borderRadius: 8, fontSize: 13, fontWeight: 600, textAlign: "left" }}
            >
              <ShoppingCart size={15} color={C.blue} /> Courses
              {listeCourse && <span style={{ marginLeft: "auto", color: C.textDim, fontSize: 11 }}>{(listeCourse.items || []).length}</span>}
            </button>
            <button
              onClick={() => { setShowSupplements(true); setShowChoix(false); }}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: C.text, padding: "9px 10px", borderRadius: 8, fontSize: 13, fontWeight: 600, textAlign: "left" }}
            >
              <Pill size={15} color={C.blue} /> Suppléments
              {supplements.length > 0 && <span style={{ marginLeft: "auto", color: C.textDim, fontSize: 11 }}>{supplements.length}</span>}
            </button>
            <button
              onClick={() => { setShowRecettes(true); setShowChoix(false); }}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: C.text, padding: "9px 10px", borderRadius: 8, fontSize: 13, fontWeight: 600, textAlign: "left" }}
            >
              <ClipboardList size={15} color={C.blue} /> Recettes
              {recettesCoach.length > 0 && <span style={{ marginLeft: "auto", color: C.textDim, fontSize: 11 }}>{recettesCoach.length}</span>}
            </button>
          </div>
        </>
      )}

      {showCourses && <ListeCoursesClient liste={listeCourse} profilId={profilId} onClose={() => setShowCourses(false)} />}
      {showRecettes && <RecettesClient recettes={recettesCoach} onClose={() => setShowRecettes(false)} />}

      {showSupplements && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 150, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={() => setShowSupplements(false)}>
          <Card style={{ width: "100%", maxWidth: 400, maxHeight: "80vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <SectionHead icon={Pill} title={<>Suppléments recommandés</>} />
              <button onClick={() => setShowSupplements(false)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={18} /></button>
            </div>
            {supplements.length === 0 ? (
              <div style={{ color: C.textMuted, fontSize: 13, textAlign: "center" }}>Ton coach n'a pas encore recommandé de supplément</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {supplements.map((s) => (
                  <a
                    key={s.id}
                    href={s.lien || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, borderRadius: 10, padding: "10px 12px", textDecoration: "none", cursor: s.lien ? "pointer" : "default" }}
                  >
                    <Pill size={16} color={C.blue} style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, color: C.text, fontWeight: 700 }}>{s.nom}</div>
                      {s.note && <div style={{ fontSize: 11, color: C.textDim }}>{s.note}</div>}
                    </div>
                    {s.lien && <ChevronRight size={16} color={C.textMuted} />}
                  </a>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
