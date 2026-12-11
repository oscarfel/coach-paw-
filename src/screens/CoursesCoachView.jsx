import { Edit3, Folder, Plus, Send, ShoppingCart, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, Field, SectionHead, SqueletteListe } from "../components/ui";
import { appelApi } from "../lib/api";
import { COURSES_CATEGORIES, COURSES_UNITES, devinerCategorieCourse, formatQteCourse, grouperItemsCourse, normaliserItemCourse } from "../lib/listesCourses";
import { formatDateDisplay } from "../lib/dates";
import { ROW_STYLE, inputStyle } from "../lib/styles";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

// Coach : créer des listes, les garder de côté (modèles réutilisables) et les envoyer
// à un client, à tous, ou à soi-même.
export function CoursesCoachView({ coachId, clients, fireToast }) {
  const [listes, setListes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editId, setEditId] = useState(null);
  const [nomListe, setNomListe] = useState("");
  const [items, setItems] = useState([]);
  const [nomItem, setNomItem] = useState("");
  const [qteItem, setQteItem] = useState("");
  const [uniteItem, setUniteItem] = useState("g");
  const [catItem, setCatItem] = useState("autres");
  const [catManuelle, setCatManuelle] = useState(false);
  const [cible, setCible] = useState("tous");
  const [cibleParModele, setCibleParModele] = useState({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("listes_courses").select("*").eq("coach_id", coachId).order("updated_at", { ascending: false });
    if (error) { console.error(error); fireToast("Erreur chargement des listes"); }
    setListes(data || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, [coachId]);

  const modeles = listes.filter((l) => l.envoyee === false);
  const envoyees = listes.filter((l) => l.envoyee !== false);

  const nomCible = (id) => {
    if (!id) return "Tous mes clients";
    if (id === coachId) return "Moi";
    const c = clients.find((cl) => cl.id === id);
    return c ? `${c.prenom} ${c.nom}` : "Client";
  };
  const optionsCible = (
    <>
      <option value="tous">Tous mes clients</option>
      <option value={coachId}>Moi (ma propre liste)</option>
      {clients.map((c) => <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>)}
    </>
  );
  const selectStyle = { ...inputStyle, padding: "11px 12px" };

  const onNomItem = (v) => {
    setNomItem(v);
    if (!catManuelle) setCatItem(devinerCategorieCourse(v));
  };
  const ajouterItem = () => {
    if (!nomItem.trim()) return;
    const q = parseFloat(String(qteItem).replace(",", "."));
    setItems((prev) => [...prev, { nom: nomItem.trim(), qte: Number.isFinite(q) ? q : null, unite: Number.isFinite(q) ? uniteItem : "", cat: catItem }]);
    setNomItem(""); setQteItem(""); setCatManuelle(false); setCatItem("autres");
  };
  const reset = () => { setEditId(null); setNomListe(""); setItems([]); setNomItem(""); setQteItem(""); setCatManuelle(false); setCatItem("autres"); };

  const erreurMigration = (err) => /column|envoyee|nom|schema/i.test(err?.message || "")
    ? "Exécute d'abord le script SQL des listes de courses dans Supabase"
    : "Erreur enregistrement de la liste";

  const mettreDeCote = async () => {
    if (items.length === 0) { fireToast("Ajoute au moins un article"); return; }
    setSaving(true);
    try {
      const ligne = { nom: nomListe.trim() || "Liste sans nom", items, updated_at: new Date().toISOString() };
      const { error } = editId
        ? await supabase.from("listes_courses").update(ligne).eq("id", editId)
        : await supabase.from("listes_courses").insert({ ...ligne, coach_id: coachId, client_id: null, envoyee: false });
      if (error) throw error;
      fireToast(editId ? "Liste mise à jour" : "Liste mise de côté", "green");
      reset();
      load();
    } catch (err) { console.error(err); fireToast(erreurMigration(err)); } finally { setSaving(false); }
  };

  const envoyer = async (nom, its, cibleValeur) => {
    const { error } = await supabase.from("listes_courses").insert({
      coach_id: coachId, client_id: cibleValeur === "tous" ? null : cibleValeur, nom: nom || "Liste de courses", items: its, envoyee: true, updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    // Prévient le(s) destinataire(s) si ce n'est pas le coach lui-même
    if (cibleValeur !== coachId) {
      const ids = cibleValeur === "tous" ? clients.map((c) => c.id) : [cibleValeur];
      ids.forEach((id) => appelApi("/api/send-push", ({ clientId: id, titre: "Nouvelle liste de courses 🛒", message: "Ton coach t'a envoyé une liste de courses, retrouve-la dans Nutrition." })).catch(() => {}));
    }
  };

  const envoyerBuilder = async () => {
    if (items.length === 0) { fireToast("Ajoute au moins un article"); return; }
    setSaving(true);
    try {
      await envoyer(nomListe.trim(), items, cible);
      fireToast(`Liste envoyée à ${nomCible(cible === "tous" ? null : cible)}`, "green");
      reset();
      load();
    } catch (err) { console.error(err); fireToast(erreurMigration(err)); } finally { setSaving(false); }
  };

  const envoyerModele = async (m) => {
    const c = cibleParModele[m.id] || "tous";
    try {
      await envoyer(m.nom, m.items, c);
      fireToast(`« ${m.nom} » envoyée à ${nomCible(c === "tous" ? null : c)}`, "green");
      load();
    } catch (err) { console.error(err); fireToast(erreurMigration(err)); }
  };

  const modifier = (m) => {
    setEditId(m.id); setNomListe(m.nom || ""); setItems((m.items || []).map(normaliserItemCourse));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const supprimer = async (l) => {
    if (!(await demanderConfirmation(`Supprimer « ${l.nom || "cette liste"} » ?`))) return;
    const { error } = await supabase.from("listes_courses").delete().eq("id", l.id);
    if (error) { fireToast("Erreur suppression"); return; }
    setListes((prev) => prev.filter((x) => x.id !== l.id));
    if (editId === l.id) reset();
  };

  const resumeCategories = (its) => grouperItemsCourse(its || []).map((g) => (
    <span key={g.key} style={{ fontSize: 11.5, fontWeight: 700, color: g.color, background: `${g.color}1A`, border: `1px solid ${g.color}55`, borderRadius: 999, padding: "2px 8px" }}>{g.emoji} {g.items.length}</span>
  ));
  const btnPrimaire = { background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFFFFF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14.5 };
  const btnSecondaire = { background: "rgba(59,111,224,0.15)", border: "1px solid rgba(110,150,255,0.6)", color: "#B9D0FF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14.5 };

  return (
    <div style={{ textAlign: "left" }}>
      <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 14 }}>
        Prépare tes listes, garde-les de côté et envoie-les à un client, à tous, ou à toi-même. Le client les retrouve dans Nutrition et coche ses articles.
      </div>

      <Card style={{ marginBottom: 18, border: editId ? "1.5px solid rgba(245,184,51,0.85)" : undefined }}>
        <SectionHead icon={ShoppingCart} title={editId ? "Modifier la liste" : "Nouvelle liste de courses"} count={items.length || null} />
        <Field label="Nom de la liste">
          <input style={inputStyle} value={nomListe} onChange={(e) => setNomListe(e.target.value)} placeholder="ex : Sèche – semaine type" />
        </Field>

        <div style={{ marginTop: 14, padding: 12, borderRadius: 16, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 700, marginBottom: 8 }}>Ajouter un article</div>
          <input style={inputStyle} value={nomItem} onChange={(e) => onNomItem(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") ajouterItem(); }} placeholder="ex : Pâtes complètes, Œufs, Brocolis…" />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input type="number" inputMode="decimal" style={{ ...inputStyle, flex: 1 }} value={qteItem} onChange={(e) => setQteItem(e.target.value)} placeholder="Quantité" />
            <select style={{ ...selectStyle, flex: 1 }} value={uniteItem} onChange={(e) => setUniteItem(e.target.value)}>
              {COURSES_UNITES.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
            {COURSES_CATEGORIES.map((c) => {
              const actif = catItem === c.key;
              return (
                <button key={c.key} onClick={() => { setCatItem(c.key); setCatManuelle(true); }} style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 999, padding: "6px 11px",
                  color: actif ? "#06171F" : c.color, background: actif ? c.color : `${c.color}14`, border: `1px solid ${c.color}${actif ? "" : "66"}`, boxShadow: actif ? `0 0 10px ${c.color}88` : "none" }}>
                  {c.emoji} {c.label.split(" ·")[0]}
                </button>
              );
            })}
          </div>
          <button onClick={ajouterItem} style={{ ...btnSecondaire, width: "100%", marginTop: 10, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Plus size={16} /> Ajouter à la liste</button>
        </div>

        {items.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 14 }}>
            {grouperItemsCourse(items).map((g) => (
              <div key={g.key}>
                <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 6 }}>
                  <span style={{ width: 4, height: 15, borderRadius: 4, background: g.color }} />
                  <span style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>{g.emoji} {g.label}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {g.items.map((it) => (
                    <div key={it.index} style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: "8px 10px" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, color: C.text, fontWeight: 700 }}>{it.nom}</div>
                        {formatQteCourse(it) && <div style={{ fontSize: 12, color: C.textMuted }}>{formatQteCourse(it)}</div>}
                      </div>
                      <select value={it.cat} onChange={(e) => setItems((prev) => prev.map((x, i) => (i === it.index ? { ...normaliserItemCourse(x), cat: e.target.value } : x)))}
                        style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, borderRadius: 10, padding: "5px 6px", fontSize: 12, maxWidth: 96 }}>
                        {COURSES_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label.split(" ·")[0]}</option>)}
                      </select>
                      <button onClick={() => setItems((prev) => prev.filter((_, i) => i !== it.index))} style={{ background: "transparent", border: "none", color: C.textDim, padding: 4, display: "flex" }}><X size={15} /></button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <button onClick={mettreDeCote} disabled={saving} style={{ ...btnSecondaire, width: "100%", marginTop: 16, opacity: saving ? 0.6 : 1 }}>
          {editId ? "Enregistrer les modifications" : "Mettre de côté"}
        </button>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <select style={{ ...selectStyle, flex: 1 }} value={cible} onChange={(e) => setCible(e.target.value)}>{optionsCible}</select>
          <button onClick={envoyerBuilder} disabled={saving} style={{ ...btnPrimaire, padding: "11px 16px", display: "flex", alignItems: "center", gap: 6, opacity: saving ? 0.6 : 1 }}><Send size={15} /> Envoyer</button>
        </div>
        {editId && <button onClick={reset} style={{ width: "100%", marginTop: 8, background: "transparent", border: "none", color: C.textMuted, fontSize: 13, padding: 6, textDecoration: "underline" }}>Annuler la modification</button>}
      </Card>

      <Card style={{ marginBottom: 18 }}>
        <SectionHead icon={Folder} title="Listes de côté" count={modeles.length} color="#F5B833" />
        {loading ? <SqueletteListe lignes={2} hauteur={52} /> : modeles.length === 0 ? (
          <div style={{ fontSize: 13.5, color: C.textMuted }}>Aucune liste de côté. Prépare une liste puis « Mettre de côté » pour la réutiliser avec plusieurs clients.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {modeles.map((m) => (
              <div key={m.id} style={{ borderRadius: 16, padding: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(245,184,51,0.35)" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{m.nom || "Liste sans nom"}</div>
                    <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 2 }}>{(m.items || []).length} article{(m.items || []).length > 1 ? "s" : ""}</div>
                  </div>
                  <button onClick={() => modifier(m)} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, borderRadius: 10, padding: 7, display: "flex" }}><Edit3 size={15} /></button>
                  <button onClick={() => supprimer(m)} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, borderRadius: 10, padding: 7, display: "flex" }}><Trash2 size={15} /></button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 8 }}>{resumeCategories(m.items)}</div>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <select style={{ ...selectStyle, flex: 1, padding: "9px 10px", fontSize: 14 }} value={cibleParModele[m.id] || "tous"} onChange={(e) => setCibleParModele((p) => ({ ...p, [m.id]: e.target.value }))}>{optionsCible}</select>
                  <button onClick={() => envoyerModele(m)} style={{ ...btnPrimaire, padding: "9px 14px", fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}><Send size={14} /> Envoyer</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <SectionHead icon={Send} title="Listes envoyées" count={envoyees.length} color={C.green} />
        {loading ? <SqueletteListe lignes={2} hauteur={52} /> : envoyees.length === 0 ? (
          <div style={{ fontSize: 13.5, color: C.textMuted }}>Aucune liste envoyée pour le moment.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {envoyees.map((l) => (
              <div key={l.id} style={{ ...ROW_STYLE, alignItems: "flex-start" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text }}>{l.nom || "Liste de courses"}</div>
                  <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: 2 }}>→ {nomCible(l.client_id)} · {(l.items || []).length} articles{l.updated_at ? ` · ${formatDateDisplay(String(l.updated_at).slice(0, 10))}` : ""}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6 }}>{resumeCategories(l.items)}</div>
                </div>
                <button onClick={() => supprimer(l)} style={{ background: "transparent", border: "none", color: C.textDim, padding: 6, display: "flex" }}><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
