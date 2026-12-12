import { ClipboardList, Folder, Pill, Plus, Send, ShoppingCart, Trash2, X, ChefHat } from "lucide-react";
import { useEffect, useState } from "react";
import { Card, IconBadge, SectionHead, SqueletteListe, EtatVide } from "../components/ui";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

export function AlimentationView({ coachId, clients, fireToast, section }) {
  const [targetClientId, setTargetClientId] = useState("tous");
  const [loading, setLoading] = useState(true);

  // --- Recettes ---
  const [recettes, setRecettes] = useState([]);
  const [nomRecette, setNomRecette] = useState("");
  const [descRecette, setDescRecette] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [instructions, setInstructions] = useState("");
  const [savingRecette, setSavingRecette] = useState(false);
  const [cibleEnvoiParRecette, setCibleEnvoiParRecette] = useState({}); // { [recetteId]: clientId | "tous" }
  const [envoyingRecetteId, setEnvoyingRecetteId] = useState(null);

  // --- Liste de courses ---
  const [listesCourses, setListesCourses] = useState([]);
  const [nouvelItem, setNouvelItem] = useState("");
  const [itemsCourse, setItemsCourse] = useState([]);

  // --- Suppléments ---
  const [supplements, setSupplements] = useState([]);
  const [nomSupplement, setNomSupplement] = useState("");
  const [lienSupplement, setLienSupplement] = useState("");
  const [noteSupplement, setNoteSupplement] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      if (section === "recettes") {
        const { data } = await supabase.from("recettes").select("*").eq("coach_id", coachId).order("created_at", { ascending: false });
        setRecettes(data || []);
      } else if (section === "courses") {
        const { data } = await supabase.from("listes_courses").select("*").eq("coach_id", coachId).order("updated_at", { ascending: false });
        setListesCourses(data || []);
      } else if (section === "supplements") {
        const { data } = await supabase.from("listes_supplements").select("*").eq("coach_id", coachId).order("created_at", { ascending: false });
        setSupplements(data || []);
      }
    } catch (err) {
      console.error(err);
      fireToast("Erreur chargement");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [coachId, section]);

  const cibleActuelle = targetClientId === "tous" ? null : targetClientId;

  // envoyerMaintenant=false : la recette est enregistrée comme brouillon (pas encore
  // visible par un client), pour la préparer à l'avance et l'envoyer plus tard.
  const creerRecette = async (envoyerMaintenant) => {
    if (!nomRecette.trim()) { fireToast("Donne un nom à la recette"); return; }
    setSavingRecette(true);
    try {
      const { error } = await supabase.from("recettes").insert({
        coach_id: coachId,
        client_id: envoyerMaintenant ? cibleActuelle : null,
        nom: nomRecette,
        description: descRecette, ingredients, instructions,
        envoyee: envoyerMaintenant,
      });
      if (error) throw error;
      fireToast(envoyerMaintenant ? "Recette créée et envoyée" : "Recette enregistrée en brouillon", "green");
      setNomRecette(""); setDescRecette(""); setIngredients(""); setInstructions("");
      load();
    } catch (err) {
      console.error(err);
      fireToast("Erreur création recette");
    } finally {
      setSavingRecette(false);
    }
  };

  const envoyerRecette = async (recette) => {
    const cible = cibleEnvoiParRecette[recette.id];
    const clientIdCible = !cible || cible === "tous" ? null : cible;
    setEnvoyingRecetteId(recette.id);
    try {
      let { error } = await supabase.from("recettes").update({ client_id: clientIdCible, envoyee: true, envoyee_le: new Date().toISOString() }).eq("id", recette.id);
      if (error && /envoyee_le|column|schema cache/i.test(error.message || "")) ({ error } = await supabase.from("recettes").update({ client_id: clientIdCible, envoyee: true }).eq("id", recette.id));
      if (error) throw error;
      fireToast("Recette envoyée", "green");
      setRecettes((prev) => prev.map((r) => (r.id === recette.id ? { ...r, client_id: clientIdCible, envoyee: true } : r)));
    } catch (err) {
      console.error(err);
      fireToast("Erreur envoi recette");
    } finally {
      setEnvoyingRecetteId(null);
    }
  };

  const supprimerRecette = async (id) => {
    if (!(await demanderConfirmation("Supprimer cette recette ?"))) return;
    await supabase.from("recettes").delete().eq("id", id);
    setRecettes((prev) => prev.filter((r) => r.id !== id));
  };

  const ajouterItemCourse = () => {
    if (!nouvelItem.trim()) return;
    setItemsCourse((prev) => [...prev, nouvelItem.trim()]);
    setNouvelItem("");
  };

  const retirerItemCourse = (idx) => {
    setItemsCourse((prev) => prev.filter((_, i) => i !== idx));
  };

  const enregistrerListeCourses = async () => {
    if (itemsCourse.length === 0) { fireToast("Ajoute au moins un article"); return; }
    try {
      const { error } = await supabase.from("listes_courses").insert({
        coach_id: coachId, client_id: cibleActuelle, items: itemsCourse,
      });
      if (error) throw error;
      fireToast("Liste de courses envoyée", "green");
      setItemsCourse([]);
      load();
    } catch (err) {
      console.error(err);
      fireToast("Erreur envoi liste");
    }
  };

  const supprimerListeCourses = async (id) => {
    if (!(await demanderConfirmation("Supprimer cette liste ?"))) return;
    await supabase.from("listes_courses").delete().eq("id", id);
    setListesCourses((prev) => prev.filter((l) => l.id !== id));
  };

  const ajouterSupplement = async () => {
    if (!nomSupplement.trim()) { fireToast("Donne un nom au supplément"); return; }
    try {
      const { error } = await supabase.from("listes_supplements").insert({
        coach_id: coachId, client_id: cibleActuelle, nom: nomSupplement, lien: lienSupplement, note: noteSupplement,
      });
      if (error) throw error;
      fireToast("Supplément ajouté", "green");
      setNomSupplement(""); setLienSupplement(""); setNoteSupplement("");
      load();
    } catch (err) {
      console.error(err);
      fireToast("Erreur ajout supplément");
    }
  };

  const supprimerSupplement = async (id) => {
    if (!(await demanderConfirmation("Supprimer ce supplément ?"))) return;
    await supabase.from("listes_supplements").delete().eq("id", id);
    setSupplements((prev) => prev.filter((s) => s.id !== id));
  };

  const nomClient = (clientId) => {
    if (!clientId) return "Tous les clients";
    const c = clients.find((cl) => cl.id === clientId);
    return c ? `${c.prenom} ${c.nom}` : "Client";
  };

  // Les recettes créées avant cette fonctionnalité n'ont pas de champ "envoyee" : on les
  // considère comme déjà envoyées (comportement d'avant), seul un brouillon explicite
  // (envoyee === false) va dans le petit dossier "Brouillons".
  const recettesBrouillons = recettes.filter((r) => r.envoyee === false);
  const recettesEnvoyees = recettes.filter((r) => r.envoyee !== false);

  const selecteurClient = (
    <select
      value={targetClientId}
      onChange={(e) => setTargetClientId(e.target.value)}
      style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 10 }}
    >
      <option value="tous">Tous mes clients</option>
      {clients.map((c) => (
        <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>
      ))}
    </select>
  );

  if (section === "recettes") {
    return (
      <>
        <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 14 }}>
          Crée des recettes à envoyer à un client précis ou à tous.
        </div>
        <Card style={{ marginBottom: 20 }}>
          <SectionHead icon={ClipboardList} title="Nouvelle recette" />
          {selecteurClient}
          <input type="text" value={nomRecette} onChange={(e) => setNomRecette(e.target.value)} placeholder="Nom de la recette" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 8 }} />
          <textarea value={descRecette} onChange={(e) => setDescRecette(e.target.value)} placeholder="Description (optionnel)" rows={2} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 8, resize: "none" }} />
          <textarea value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder="Ingrédients (un par ligne)" rows={3} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 8, resize: "none" }} />
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Instructions de préparation" rows={3} style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 10, resize: "none" }} />
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => creerRecette(false)}
              disabled={savingRecette || !nomRecette.trim()}
              style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.text, borderRadius: 12, padding: "12px", fontWeight: 800, fontSize: 14.5, opacity: savingRecette || !nomRecette.trim() ? 0.6 : 1 }}
            >
              <Folder size={14} style={{ verticalAlign: -2, marginRight: 5 }} /> Enregistrer en brouillon
            </button>
            <button
              onClick={() => creerRecette(true)}
              disabled={savingRecette || !nomRecette.trim()}
              style={{ flex: 1, background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)", opacity: savingRecette || !nomRecette.trim() ? 0.6 : 1 }}
            >
              Créer et envoyer
            </button>
          </div>
        </Card>

        {loading ? (
          <SqueletteListe />
        ) : (
          <>
            <SectionHead icon={Folder} title="Brouillons — à préparer et envoyer plus tard" />
            {recettesBrouillons.length === 0 ? (
              <Card style={{ marginBottom: 20 }}><EtatVide icone={Folder} texte={"Aucun brouillon pour le moment"} /></Card>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
                {recettesBrouillons.map((r) => (
                  <Card key={r.id} style={{ padding: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{r.nom}</div>
                      <button onClick={() => supprimerRecette(r.id)} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={15} /></button>
                    </div>
                    {r.description && <div style={{ fontSize: 13.5, color: C.textMuted, marginTop: 6, marginBottom: 8 }}>{r.description}</div>}
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <select
                        value={cibleEnvoiParRecette[r.id] || "tous"}
                        onChange={(e) => setCibleEnvoiParRecette((prev) => ({ ...prev, [r.id]: e.target.value }))}
                        style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "8px 10px", color: C.text, fontSize: 14 }}
                      >
                        <option value="tous">Tous mes clients</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => envoyerRecette(r)}
                        disabled={envoyingRecetteId === r.id}
                        style={{ background: C.blue, border: "none", color: "#FFFFFF", borderRadius: 10, padding: "8px 14px", fontWeight: 700, fontSize: 14, opacity: envoyingRecetteId === r.id ? 0.6 : 1 }}
                      >
                        {envoyingRecetteId === r.id ? "Envoi..." : "Envoyer"}
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            <SectionHead icon={Send} title="Envoyées" />
            {recettesEnvoyees.length === 0 ? (
              <Card><EtatVide icone={ChefHat} texte={"Aucune recette envoyée pour le moment"} /></Card>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {recettesEnvoyees.map((r) => (
                  <Card key={r.id} style={{ padding: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{r.nom}</div>
                        <div style={{ fontSize: 12.5, color: C.textDim, marginTop: 2 }}>{nomClient(r.client_id)}</div>
                      </div>
                      <button onClick={() => supprimerRecette(r.id)} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={15} /></button>
                    </div>
                    {r.description && <div style={{ fontSize: 13.5, color: C.textMuted, marginTop: 6 }}>{r.description}</div>}
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </>
    );
  }

  if (section === "courses") {
    return (
      <>
        <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 14 }}>
          Envoie une liste de courses à un client précis ou à tous. Il la retrouve dans son onglet Nutrition.
        </div>
        <Card style={{ marginBottom: 20 }}>
          <SectionHead icon={ShoppingCart} title="Nouvelle liste de courses" />
          {selecteurClient}
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <input
              type="text" value={nouvelItem} onChange={(e) => setNouvelItem(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") ajouterItemCourse(); }}
              placeholder="Ajouter un article (ex : yaourts nature)"
              style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5 }}
            />
            <button onClick={ajouterItemCourse} style={{ background: C.surface, border: `1px solid ${C.cardBorderLight}`, color: C.blue, borderRadius: 10, padding: "8px 12px" }}><Plus size={14} /></button>
          </div>
          {itemsCourse.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 10 }}>
              {itemsCourse.map((item, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: C.surface, borderRadius: 8, padding: "7px 10px" }}>
                  <span style={{ fontSize: 14.5, color: C.text }}>{item}</span>
                  <button onClick={() => retirerItemCourse(i)} style={{ background: "transparent", border: "none", color: C.textMuted }}><X size={14} /></button>
                </div>
              ))}
            </div>
          )}
          <button onClick={enregistrerListeCourses} style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)" }}>Envoyer la liste</button>
        </Card>

        {loading ? (
          <SqueletteListe />
        ) : listesCourses.length === 0 ? (
          <Card><EtatVide icone={ShoppingCart} texte={"Aucune liste envoyée pour le moment"} /></Card>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {listesCourses.map((l) => (
              <Card key={l.id} style={{ padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: C.text }}>{nomClient(l.client_id)}</div>
                  <button onClick={() => supprimerListeCourses(l.id)} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={15} /></button>
                </div>
                <div style={{ fontSize: 13.5, color: C.textMuted }}>{(l.items || []).join(" · ")}</div>
              </Card>
            ))}
          </div>
        )}
      </>
    );
  }

  // section === "supplements"
  return (
    <>
      <div style={{ fontSize: 14, color: C.textOnBgMuted, marginBottom: 14 }}>
        Ajoute des suppléments recommandés avec un lien direct (ex : lien Amazon), visibles par le client dans son onglet Nutrition.
      </div>
      <Card style={{ marginBottom: 20 }}>
        <SectionHead icon={Pill} title="Nouveau supplément" />
        {selecteurClient}
        <input type="text" value={nomSupplement} onChange={(e) => setNomSupplement(e.target.value)} placeholder="Nom du supplément (ex : Whey protéine)" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 8 }} />
        <input type="text" value={lienSupplement} onChange={(e) => setLienSupplement(e.target.value)} placeholder="Lien (ex : https://amazon.fr/...)" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 8 }} />
        <input type="text" value={noteSupplement} onChange={(e) => setNoteSupplement(e.target.value)} placeholder="Note (ex : 1 dose après l'entraînement)" style={{ width: "100%", background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 10, padding: "9px 10px", color: C.text, fontSize: 14.5, marginBottom: 10 }} />
        <button onClick={ajouterSupplement} style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, boxShadow: "0 6px 20px rgba(76,125,240,0.5)" }}>Ajouter le supplément</button>
      </Card>

      {loading ? (
        <SqueletteListe />
      ) : supplements.length === 0 ? (
        <Card><EtatVide icone={Pill} texte={"Aucun supplément pour le moment"} /></Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {supplements.map((s) => (
            <Card key={s.id} style={{ padding: 12, display: "flex", alignItems: "center", gap: 10 }}>
              <IconBadge icon={Pill} color="#3AD6A0" size={42} iconSize={20} />
              <div style={{ flex: 1, textAlign: "left" }}>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: C.text }}>{s.nom}</div>
                <div style={{ fontSize: 12.5, color: C.textDim }}>{nomClient(s.client_id)}{s.note ? ` · ${s.note}` : ""}</div>
              </div>
              <button onClick={() => supprimerSupplement(s.id)} style={{ background: "transparent", border: "none", color: C.red }}><Trash2 size={15} /></button>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
