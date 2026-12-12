import { AlertCircle, Apple, Calendar, MessageCircle, Send, ChevronRight, ClipboardList, Dumbbell, Flame, Plus, Search, TrendingUp, Video as VideoIcon, X } from "lucide-react";
import { useState } from "react";
import { appelApi } from "../lib/api";
import { lireEnvoiPush } from "../lib/push";
import { fmtTime, formatDateDisplay, todayIso } from "../lib/dates";
import { MEAL_DEFS } from "../lib/nutrition";
import { inputStyle } from "../lib/styles";
import { C, FONT_MONO } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { FeuilleBas } from "./feuilles";
import { AvatarInitiales, Card, Field, SectionHead, SectionLabel } from "./ui";
import { VideoThumb } from "./video";

export function AddClientForm({ coachProfilId, onClose, onCreated, fireToast, groupesDisponibles }) {
  const [form, setForm] = useState({ prenom: "", nom: "", email: "", password: "", groupe: "" });
  const [submitting, setSubmitting] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await appelApi("/api/create-client", ({
          prenom: form.prenom,
          nom: form.nom,
          email: form.email,
          password: form.password,
          coachId: coachProfilId,
          groupe: form.groupe || null,
        })
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur création client");

      fireToast("Client ajouté avec succès", "green");
      onCreated();
      onClose();
    } catch (err) {
      console.error(err);
      fireToast(err.message || "Erreur création client");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card style={{ marginBottom: 14, border: "1.5px solid rgba(140,190,255,0.9)", boxShadow: "0 0 22px rgba(120,170,255,0.5), 0 10px 28px rgba(0,0,0,0.45)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}><SectionHead icon={Plus} title={<>Nouveau client</>} /></div>
        <button onClick={onClose} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, borderRadius: 12, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center" }}><X size={16} /></button>
      </div>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Prénom"><input style={inputStyle} required value={form.prenom} onChange={set("prenom")} /></Field>
          <Field label="Nom"><input style={inputStyle} required value={form.nom} onChange={set("nom")} /></Field>
        </div>
        <Field label="Email"><input type="email" style={inputStyle} required value={form.email} onChange={set("email")} /></Field>
        <Field label="Mot de passe"><input type="password" style={inputStyle} required minLength={8} value={form.password} onChange={set("password")} /></Field>
        <Field label="Dossier (optionnel)">
          <input style={inputStyle} list="dossiers-existants" placeholder="ex : Perte de poids" value={form.groupe} onChange={set("groupe")} />
          <datalist id="dossiers-existants">
            {(groupesDisponibles || []).map((g) => <option key={g} value={g} />)}
          </datalist>
        </Field>
        <button type="submit" disabled={submitting} style={{ background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 13.5, opacity: submitting ? 0.6 : 1 }}>
          {submitting ? "Création..." : "Créer le client"}
        </button>
      </form>
    </Card>
  );
}

export function MiniCalendarClient({ seancesDates, poidsDates, bilansDates, nutritionDates, onSelectDay }) {
  const [viewDate, setViewDate] = useState(new Date());
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startWeekday = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const isoFor = (d) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <button onClick={() => setViewDate(new Date(year, month - 1, 1))} style={{ background: "transparent", border: "none", color: C.textMuted }}>
          <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} />
        </button>
        <div style={{ fontWeight: 800, fontSize: 18, color: C.text, textTransform: "capitalize" }}>
          {viewDate.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
        </div>
        <button onClick={() => setViewDate(new Date(year, month + 1, 1))} style={{ background: "transparent", border: "none", color: C.textMuted }}>
          <ChevronRight size={16} />
        </button>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        {[[C.blue, "Séances"], [C.red, "Poids"], [C.green, "Bilan"], [C.amber, "Nutrition"]].map(([col, lab]) => (
          <span key={lab} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: C.text, background: "rgba(255,255,255,0.06)", border: `1px solid ${col}55`, borderRadius: 999, padding: "4px 10px" }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: col, boxShadow: `0 0 6px ${col}` }} />{lab}
          </span>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 12, color: C.textDim, fontWeight: 700, paddingBottom: 4 }}>{d}</div>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <div key={i} />;
          const iso = isoFor(d);
          const hasS = seancesDates.has(iso);
          const hasP = poidsDates.has(iso);
          const hasB = bilansDates.has(iso);
          const hasN = nutritionDates && nutritionDates.has(iso);
          return (
            <button
              key={i}
              onClick={() => onSelectDay && onSelectDay(iso)}
              style={{ height: 46, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderRadius: 14, background: (hasS || hasP || hasB || hasN) ? "rgba(76,125,240,0.16)" : "transparent", border: iso === todayIso() ? "1.5px solid #F5C542" : ((hasS || hasP || hasB || hasN) ? "1px solid rgba(110,150,255,0.35)" : "1px solid transparent"), boxShadow: iso === todayIso() ? "0 0 12px rgba(245,197,66,0.45)" : "none" }}
            >
              <div style={{ fontSize: 14, color: C.text, fontWeight: 600 }}>{d}</div>
              <div style={{ display: "flex", gap: 3, marginTop: 3, minHeight: 6 }}>
                {hasS && <div style={{ width: 6, height: 6, borderRadius: "50%", background: C.blue, boxShadow: `0 0 6px ${C.blue}` }} />}
                {hasP && <div style={{ width: 6, height: 6, borderRadius: "50%", background: C.red, boxShadow: `0 0 6px ${C.red}` }} />}
                {hasB && <div style={{ width: 6, height: 6, borderRadius: "50%", background: C.green, boxShadow: `0 0 6px ${C.green}` }} />}
                {hasN && <div style={{ width: 6, height: 6, borderRadius: "50%", background: C.amber, boxShadow: `0 0 6px ${C.amber}` }} />}
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

export function ResetPasswordCard({ client, fireToast }) {
  const [nouveauMdp, setNouveauMdp] = useState(null);
  const [aConfirmer, setAConfirmer] = useState(false);
  const [loading, setLoading] = useState(false);

  // Deux appuis : le 1er demande confirmation (pas de confirm() du navigateur, qui ne
  // s'affiche pas partout), le 2e génère le mot de passe côté serveur.
  const reinitialiser = async () => {
    if (!aConfirmer) { setAConfirmer(true); return; }
    setAConfirmer(false);
    setLoading(true);
    try {
      const res = await appelApi("/api/reset-client-password", { profilId: client.id });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.motDePasse) throw new Error(data.error || "Erreur inconnue");
      setNouveauMdp(data.motDePasse);
      fireToast("Nouveau mot de passe généré", "green");
    } catch (err) {
      console.error(err);
      fireToast("Erreur : " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const copier = () => {
    navigator.clipboard.writeText(nouveauMdp);
    fireToast("Copié", "green");
  };

  return (
    <Card>
      <SectionHead icon={ClipboardList} title={<>Mot de passe</>} />
      <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 12 }}>
        Si {client.prenom} a oublié son mot de passe, génère-en un nouveau ici et transmets-le-lui toi-même (SMS, en personne...). Aucun email n'est envoyé automatiquement.
      </div>
      {nouveauMdp && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: C.greenSoft, border: `1px solid ${C.green}`, borderRadius: 10, padding: "10px 12px", marginBottom: 10 }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 15, color: C.text, fontWeight: 700, flex: 1 }}>{nouveauMdp}</span>
          <button onClick={copier} style={{ background: C.green, border: "none", borderRadius: 8, padding: "6px 10px", color: "#06171F", fontSize: 11, fontWeight: 700 }}>Copier</button>
        </div>
      )}
      <button
        onClick={reinitialiser}
        disabled={loading}
        style={{ width: "100%", background: aConfirmer ? "rgba(255,93,108,0.12)" : C.surface, border: `1px solid ${aConfirmer ? "rgba(255,93,108,0.5)" : C.cardBorderLight}`, color: aConfirmer ? C.red : C.blue, borderRadius: 12, padding: "12px", fontWeight: 700, fontSize: 13.5, opacity: loading ? 0.6 : 1 }}
      >
        {loading ? "Génération..." : aConfirmer ? `Confirmer : l'ancien mot de passe de ${client.prenom} ne marchera plus` : "Générer un nouveau mot de passe"}
      </button>
    </Card>
  );
}

export function JourDetailModal({ date, checkin, poids, seance, seriesDeLaSeance, repasJour, onClose }) {
  const rienDuTout = !checkin && !poids && !seance && repasJour.length === 0;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 180, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "85vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <SectionLabel icon={Calendar}>{formatDateDisplay(date)}</SectionLabel>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={20} /></button>
        </div>

        {rienDuTout ? (
          <div style={{ color: C.textMuted, fontSize: 13, textAlign: "center", padding: 20 }}>Rien d'enregistré ce jour-là</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {checkin && (
              <div>
                <SectionLabel icon={Flame}>Bilan du jour</SectionLabel>
                <div style={{ display: "flex", gap: 8 }}>
                  <div style={{ flex: 1, background: C.surface, borderRadius: 10, padding: "8px", textAlign: "center" }}>
                    <div style={{ fontSize: 11, color: C.textMuted }}>Fatigue</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{checkin.fatigue}/5</div>
                  </div>
                  <div style={{ flex: 1, background: C.surface, borderRadius: 10, padding: "8px", textAlign: "center" }}>
                    <div style={{ fontSize: 11, color: C.textMuted }}>Sommeil</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{checkin.sommeil}/5</div>
                  </div>
                  <div style={{ flex: 1, background: C.surface, borderRadius: 10, padding: "8px", textAlign: "center" }}>
                    <div style={{ fontSize: 11, color: C.textMuted }}>Énergie</div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{checkin.energie}/5</div>
                  </div>
                </div>
              </div>
            )}

            {poids && (
              <div>
                <SectionLabel icon={TrendingUp}>Poids</SectionLabel>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.text, fontFamily: FONT_MONO }}>{poids.poids} kg</div>
              </div>
            )}

            {seance && (() => {
              const parExercice = [];
              for (const sr of seriesDeLaSeance) {
                let entry = parExercice.find((e) => e.nom === sr.exercice_nom);
                if (!entry) {
                  entry = { nom: sr.exercice_nom, series: [], video: sr.video_url || null };
                  parExercice.push(entry);
                }
                entry.series.push(sr);
                if (!entry.video && sr.video_url) entry.video = sr.video_url;
              }
              return (
                <div>
                  <SectionLabel icon={Dumbbell}>Séance · {seance.nom_programme}</SectionLabel>
                  {seance.enregistree_auto && <div style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 700, color: "#F5B833", marginBottom: 6 }}><AlertCircle size={13} /> Enregistrée automatiquement (non validée)</div>}
                  <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 8 }}>{fmtTime(seance.duree_secondes || 0)}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {parExercice.map((ex, ei) => (
                      <div key={ei} style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "10px 12px", display: "flex", gap: 10 }}>
                        <div style={{ width: 48, height: 48, borderRadius: 10, flexShrink: 0, background: C.card, border: `1px solid ${C.cardBorderLight}`, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                          {ex.video ? (
                            <VideoThumb url={ex.video} />
                          ) : (
                            <VideoIcon size={16} color={C.textDim} />
                          )}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, color: C.text, fontWeight: 700, marginBottom: 6 }}>{ex.nom}</div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {ex.series.map((sr, i) => (
                              <span key={i} style={{ fontSize: 11.5, color: "#FFFFFF", background: C.blue, borderRadius: 8, padding: "5px 9px", fontFamily: FONT_MONO, fontWeight: 700 }}>
                                {sr.poids}kg × {sr.reps} <span style={{ opacity: 0.85 }}>RPE{sr.rpe}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {repasJour.length > 0 && (() => {
              const totalKcalJour = repasJour.reduce((sum, r) => sum + (r.kcal || 0), 0);
              return (
                <div>
                  <SectionLabel icon={Apple}>Nutrition · {totalKcalJour} kcal au total</SectionLabel>
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {MEAL_DEFS.map((m) => {
                      const items = repasJour.filter((r) => r.type_repas === m.key);
                      if (items.length === 0) return null;
                      const totalKcalRepas = items.reduce((sum, r) => sum + (r.kcal || 0), 0);
                      return (
                        <div key={m.key} style={{ border: `2px solid ${C.amber}`, borderRadius: 12, padding: 10 }}>
                          <div style={{ fontSize: 12.5, color: C.amber, fontWeight: 800, marginBottom: 8 }}>
                            {m.emoji} {m.nom} <span style={{ fontWeight: 400 }}>· {totalKcalRepas} kcal</span>
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {items.map((r) => (
                              <div key={r.id} style={{ fontSize: 12, color: C.text, background: C.surface, borderRadius: 8, padding: "8px 10px", display: "flex", justifyContent: "space-between" }}>
                                <span>{r.aliment} <span style={{ color: C.textMuted }}>· {r.grammes}g</span></span>
                                <span style={{ fontFamily: FONT_MONO, fontWeight: 700 }}>{r.kcal} kcal</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </Card>
    </div>
  );
}

// Choisir les clients suivis de près (« Suivi ») et ceux laissés en autonomie
export function GestionSuiviClients({ clients, onChange, onClose, fireToast }) {
  const [enCours, setEnCours] = useState(null);
  const [recherche, setRecherche] = useState("");
  const changer = async (c, valeur) => {
    if ((c.suivi || "suivi") === valeur) return;
    setEnCours(c.id);
    const { data, error } = await supabase.from("profils").update({ suivi: valeur }).eq("id", c.id).select("id");
    setEnCours(null);
    if (error || !data || !data.length) {
      console.error(error);
      fireToast(/suivi|column|schema cache/i.test(error?.message || "") ? "Lance d'abord le script SQL « suivi clients » dans Supabase" : "Impossible de modifier ce client");
      return;
    }
    onChange(c.id, valeur);
    if (navigator.vibrate) navigator.vibrate(6);
  };
  const nbSuivis = clients.filter((c) => c.suivi !== "autonome").length;
  return (
    <FeuilleBas titre="Clients suivis" sousTitre={`${nbSuivis} en suivi · ${clients.length - nbSuivis} en autonomie. Les clients en autonomie n'apparaissent plus dans « À traiter » ni dans les bilans en attente.`} couleur="#8CBEFF" onClose={onClose}>
      <div style={{ position: "relative", marginBottom: 10 }}>
        <Search size={16} color={C.textDim} style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)" }} />
        <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un client" style={{ ...inputStyle, paddingLeft: 38 }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {clients.filter((c) => `${c.prenom} ${c.nom}`.toLowerCase().includes(recherche.trim().toLowerCase())).map((c) => {
          const auto = c.suivi === "autonome";
          return (
            <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 14, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", opacity: enCours === c.id ? 0.6 : 1 }}>
              <AvatarInitiales prenom={c.prenom} nom={c.nom} photo={c.photo_url} size={34} ring={auto ? "#7C88AD" : "#3AD6A0"} />
              <div style={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 800, color: auto ? C.textMuted : C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.prenom} {c.nom}</div>
              <div style={{ display: "flex", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 11, padding: 3, gap: 3, flexShrink: 0 }}>
                {[["suivi", "Suivi", "#3AD6A0"], ["autonome", "Autonome", "#B9C4E0"]].map(([v, l, col]) => {
                  const actif = (c.suivi || "suivi") === v;
                  return (
                    <button key={v} type="button" onClick={() => changer(c, v)} disabled={enCours === c.id}
                      style={{ padding: "6px 10px", borderRadius: 8, border: "none", fontSize: 12.5, fontWeight: 800, color: actif ? "#06171F" : C.textMuted, background: actif ? col : "transparent", transition: "background .15s" }}>{l}</button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </FeuilleBas>
  );
}

// Petite note du coach à un client : apparaît dans la cloche « Nouveautés » de son accueil
// (et en notification push si le client les a activées).
export function NoteAuClient({ client, fireToast }) {
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const envoyer = async () => {
    const message = texte.trim();
    if (!message) return;
    setEnvoi(true);
    try {
      const titre = "Note de ton coach";
      const { error } = await supabase.from("notifications").insert({ coach_id: client.coach_id, client_id: client.id, titre, message, lu: false, envoyee: true, type: "note" });
      if (error) throw error;
      const push = await appelApi("/api/send-push", { clientId: client.id, titre, message, manuel: true }).then(lireEnvoiPush).catch(() => ({ sent: 0 }));
      fireToast(push.sent ? "Note envoyée ✅" : "Note envoyée · visible dans sa cloche (notifications non activées)", "green");
      setTexte("");
    } catch (err) {
      console.error(err);
      fireToast("Erreur envoi de la note");
    } finally {
      setEnvoi(false);
    }
  };
  return (
    <Card>
      <SectionHead icon={MessageCircle} title={<>Note à {client.prenom}</>} />
      <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={3} placeholder="ex : Pense à boire 2 L aujourd'hui 💧" style={{ ...inputStyle, fontSize: 14.5, resize: "vertical" }} />
      <button onClick={envoyer} disabled={envoi || !texte.trim()} style={{ marginTop: 10, width: "100%", border: "none", borderRadius: 14, padding: 12, fontWeight: 800, fontSize: 14.5, color: "#FFF", background: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", display: "flex", alignItems: "center", justifyContent: "center", gap: 7, opacity: envoi || !texte.trim() ? 0.5 : 1 }}>
        <Send size={15} /> {envoi ? "Envoi..." : "Envoyer la note"}
      </button>
    </Card>
  );
}
