import { ClipboardList, Folder, MoreVertical, Plus, Search, Send, SlidersHorizontal, Trash2, X, Salad, Users, ChefHat, ScanLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ScannerCodeBarres } from "../components/ScannerCodeBarres";
import { ChoixMesAliments, SaisieAliment } from "../components/ajoutAliments";
import { FeuilleBas, OptionFeuille, TuileChoix } from "../components/feuilles";
import { Card, Field, SectionHead, SqueletteListe, EtatVide } from "../components/ui";
import { supprimerLignes } from "../lib/api";
import { nouvelIdBloc } from "../lib/ids";
import { nettoyerCode, produitParCodeBarres, rechercherProduits } from "../lib/produits";
import { alimentDepuisProduit, baseDepuisItem, ingredientDepuisBase, rechercherAlimentsRecette, retrouverItemsRecette, totauxRecette, TYPES_RECETTE, typeRecette, kcalTotaleRecette } from "../lib/recettes";
import { TRANCHES_KCAL } from "../lib/nutrition";
import { inputStyle, ICONE_LIGNE } from "../lib/styles";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { demanderConfirmation } from "../lib/confirmation";

export function RecetteEditeur({ recette, coachId, clients, onClose, onSaved, fireToast, envoiDirect = false }) {
  const r0 = recette || {};
  const itemsInit = (Array.isArray(r0.items) ? r0.items : []).map((it) => ({
    ...it, uid: nouvelIdBloc(), base: baseDepuisItem(it),
  }));
  const [nom, setNom] = useState(r0.nom || "");
  const [description, setDescription] = useState(r0.description || "");
  const [instructions, setInstructions] = useState(r0.instructions || "");
  const [typeRepas, setTypeRepas] = useState(typeRecette(r0));
  const [items, setItems] = useState(itemsInit);
  const [texteLibre, setTexteLibre] = useState(itemsInit.length ? "" : (r0.ingredients || ""));
  const [q, setQ] = useState("");
  const [resultats, setResultats] = useState([]);
  const [cherche, setCherche] = useState(false);
  const [choisi, setChoisi] = useState(null); // aliment trouvé, en attente des grammes
  const [grammes, setGrammes] = useState("");
  const [envoiOuvert, setEnvoiOuvert] = useState(envoiDirect); // envoiDirect : ouvert depuis « Envoyer à… » dans la liste
  const [saving, setSaving] = useState(false);
  const minuteur = useRef(null);
  const [scanOuvert, setScanOuvert] = useState(false);
  const [listeOuverte, setListeOuverte] = useState(false);
  const [saisie, setSaisie] = useState(null); // { code } : aliment à saisir à la main
  const [conversion, setConversion] = useState(false);

  // Ancienne recette en texte seulement : on retrouve les aliments pour calculer les macros
  useEffect(() => {
    if (itemsInit.length || !r0.ingredients) return;
    let annule = false;
    setConversion(true);
    retrouverItemsRecette(r0, coachId).then(({ items: trouves, restant }) => {
      if (annule) return;
      if (trouves.length) {
        setItems(trouves.map((it) => ({ ...it, uid: nouvelIdBloc() })));
        setTexteLibre(restant);
        if (restant) fireToast("Certains aliments n'ont pas été retrouvés : ajoute-les à la main");
      }
    }).catch(() => {}).finally(() => { if (!annule) setConversion(false); });
    return () => { annule = true; };
  }, []);

  useEffect(() => {
    if (q.trim().length < 2 || choisi) { setResultats([]); setCherche(false); return; }
    let annule = false;
    setCherche(true);
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(async () => {
      // Nos aliments d'abord (rapide), puis les produits du commerce (Open Food Facts, plus lent)
      const produits = rechercherProduits(q.trim());
      let base = [];
      try { base = await rechercherAlimentsRecette(q.trim(), coachId); } catch { /* on garde les produits */ }
      if (annule) return;
      setResultats(base);
      const commerce = (await produits).map(alimentDepuisProduit);
      if (annule) return;
      setResultats([...base, ...commerce]);
      setCherche(false);
    }, 300);
    return () => { annule = true; clearTimeout(minuteur.current); };
  }, [q, choisi]);

  const choisir = (a) => { setChoisi(a); setResultats([]); setCherche(false); setGrammes(a.portion ? String(a.portion) : ""); };
  const surScan = async (codeBarre) => {
    setScanOuvert(false);
    setCherche(true);
    let produit = null;
    try { produit = await produitParCodeBarres(codeBarre, coachId); } catch (err) { console.error("Scan recette :", err); }
    setCherche(false);
    if (produit) choisir(alimentDepuisProduit(produit));
    else setSaisie({ code: nettoyerCode(codeBarre) });
  };
  // Cochés dans « Mes aliments » : portion connue, sinon 100 g, à ajuster dans la liste
  const ajouterPlusieurs = (liste) => {
    setItems((prev) => [...prev, ...liste.map((a) => ({ ...ingredientDepuisBase(a.base, a.portion || 100, a.nom), uid: nouvelIdBloc() }))]);
    setListeOuverte(false);
  };

  const ajouter = () => {
    const g = parseFloat(String(grammes).replace(",", "."));
    if (!choisi || !(g > 0)) { fireToast("Indique la quantité en grammes"); return; }
    setItems((prev) => [...prev, { ...ingredientDepuisBase(choisi.base, g, choisi.nom), uid: nouvelIdBloc() }]);
    setChoisi(null); setQ(""); setGrammes("");
  };
  const changerGrammes = (uid, g) => setItems((prev) => prev.map((it) => (it.uid === uid ? { ...ingredientDepuisBase(it.base, g, it.nom), uid } : it)));
  const tot = totauxRecette(items);

  const enregistrer = async (cible) => { // cible : undefined = garder l'état ; "brouillon" ; "tous" | clientId = envoyer
    if (!nom.trim()) { fireToast("Donne un nom à la recette"); return; }
    const itemsPropres = items.map(({ uid, ...it }) => it);
    const texte = itemsPropres.length ? [...itemsPropres.map((it) => `${it.nom} — ${it.grams} g`), texteLibre].filter(Boolean).join("\n") : texteLibre;
    const row = {
      coach_id: coachId, nom: nom.trim(), description: description || (itemsPropres.length ? `${Math.round(tot.kcal)} kcal · P ${Math.round(tot.prot)} g · G ${Math.round(tot.gluc)} g · L ${Math.round(tot.lip)} g` : ""),
      ingredients: texte, instructions, items: itemsPropres.length ? itemsPropres : null, type_repas: typeRepas, // petit-déj, repas ou collation (null = n'importe quel repas)
    };
    if (cible === "brouillon") { row.envoyee = false; row.client_id = null; }
    else if (cible) { row.envoyee = true; row.client_id = cible === "tous" ? null : cible; row.envoyee_le = new Date().toISOString(); }
    else if (!r0.id) { row.envoyee = false; row.client_id = null; }
    setSaving(true);
    const ecrire = (l) => (r0.id ? supabase.from("recettes").update(l).eq("id", r0.id) : supabase.from("recettes").insert(l));
    let { error } = await ecrire(row);
    if (error && /envoyee_le/i.test(error.message || "")) {
      delete row.envoyee_le; // script SQL « nouveautés client » pas encore lancé
      ({ error } = await ecrire(row));
    }
    if (error && /items|type_repas|column|schema cache/i.test(error.message || "")) {
      const { items: _i, type_repas: _t, envoyee_le: _e, ...simple } = row;
      ({ error } = await ecrire(simple));
      if (!error) fireToast("Enregistrée sans le détail des aliments : lance le script SQL « recettes »");
    }
    setSaving(false);
    if (error) { console.error(error); fireToast("Erreur enregistrement recette"); return; }
    fireToast(cible && cible !== "brouillon" ? "Recette envoyée ✅" : r0.id ? "Recette modifiée" : "Recette enregistrée en brouillon", "green");
    onSaved && onSaved();
    onClose();
  };

  const champ = { ...inputStyle, padding: "10px 12px", fontSize: 15 };
  const etiquette = { fontSize: 12, color: C.textMuted, fontWeight: 700, marginBottom: 5 };
  const couleurSource = (s) => (s === "Mes aliments" ? C.amber : s === "CIQUAL" ? C.green : "#8CBEFF");
  return (
    <>
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 160, padding: 16 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 460, maxHeight: "92vh", overflowY: "auto", textAlign: "left" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1 }}><SectionHead icon={ClipboardList} title={r0.id ? "Modifier la recette" : "Nouvelle recette"} /></div>
          <button onClick={onClose} style={{ width: 34, height: 34, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, padding: 0 }}><X size={16} /></button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Field label="Nom"><input style={champ} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="ex : Porridge spéculos" /></Field>

          <div>
            <div style={etiquette}>Type</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
              {TYPES_RECETTE.map((t) => {
                const actif = typeRepas === t.key;
                return (
                  <button key={t.key} type="button" onClick={() => setTypeRepas(actif ? null : t.key)} style={{ borderRadius: 12, padding: "9px 4px", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13.5, fontWeight: 800,
                    background: actif ? `${t.color}22` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? t.color : "rgba(255,255,255,0.1)"}`, color: actif ? t.color : C.text }}>
                    <span>{t.emoji}</span>{t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Totaux */}
          <div style={{ borderRadius: 16, padding: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, textAlign: "center" }}>
            {[["kcal", Math.round(tot.kcal), C.text], ["Prot.", `${Math.round(tot.prot)} g`, "#7FA0FF"], ["Gluc.", `${Math.round(tot.gluc)} g`, "#F5C542"], ["Lip.", `${Math.round(tot.lip)} g`, "#F28C38"]].map(([l, v, col]) => (
              <div key={l}><div style={{ fontSize: 17, fontWeight: 900, color: col }}>{v}</div><div style={{ fontSize: 11, color: C.textDim, fontWeight: 700 }}>{l}</div></div>
            ))}
          </div>

          {/* Ingrédients */}
          <div>
            <div style={etiquette}><Salad size={13} color="#3AD6A0" style={ICONE_LIGNE} />Ingrédients</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
              {items.map((it) => (
                <div key={it.uid} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 8px 8px 12px", borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", animation: "carteIn .2s ease" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.nom}</div>
                    <div style={{ fontSize: 11.5, color: C.textDim, fontWeight: 700 }}>{it.kcal} kcal · <span style={{ color: "#7FA0FF" }}>P {it.prot}</span> · <span style={{ color: "#F5C542" }}>G {it.gluc}</span> · <span style={{ color: "#F28C38" }}>L {it.lip}</span></div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
                    <input type="number" inputMode="decimal" value={it.grams} onChange={(e) => changerGrammes(it.uid, e.target.value)} style={{ ...inputStyle, width: 64, padding: "7px 6px", textAlign: "center", fontWeight: 800, fontSize: 14 }} />
                    <span style={{ fontSize: 12, color: C.textDim, fontWeight: 700 }}>g</span>
                  </div>
                  <button type="button" onClick={() => setItems((p) => p.filter((x) => x.uid !== it.uid))} aria-label="Retirer" style={{ background: "transparent", border: "none", color: C.textDim, padding: 4, display: "flex" }}><X size={16} /></button>
                </div>
              ))}
            </div>
            {choisi ? (
              <div style={{ borderRadius: 14, padding: 10, background: "rgba(245,184,51,0.08)", border: "1.5px solid rgba(245,184,51,0.5)", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{choisi.nom} <span style={{ fontSize: 12, color: C.textDim, fontWeight: 600 }}>· {Math.round(choisi.base.kcal)} kcal / 100 g</span></div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input autoFocus type="number" inputMode="decimal" value={grammes} onChange={(e) => setGrammes(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ajouter()} placeholder="Quantité (g)" style={{ ...champ, flex: 1 }} />
                  {choisi.portion && <button type="button" onClick={() => setGrammes(String(choisi.portion))} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, borderRadius: 12, padding: "0 10px", fontSize: 12.5, fontWeight: 700 }}>1 portion</button>}
                  <button type="button" onClick={ajouter} style={{ background: C.amber, border: "none", color: "#3D2600", borderRadius: 12, padding: "0 16px", fontWeight: 900 }}><Plus size={16} /></button>
                </div>
                <button type="button" onClick={() => { setChoisi(null); setGrammes(""); }} style={{ alignSelf: "flex-start", background: "transparent", border: "none", color: C.textDim, fontSize: 12.5, padding: 0 }}>Changer d'aliment</button>
              </div>
            ) : (
              <div style={{ position: "relative" }}>
                <div style={{ display: "flex", gap: 6 }}>
                  <div style={{ position: "relative", flex: 1 }}>
                    <Search size={16} color={C.textDim} style={{ position: "absolute", left: 13, top: 14 }} />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un aliment" style={{ ...champ, paddingLeft: 38 }} />
                  </div>
                  <button type="button" onClick={() => setScanOuvert(true)} aria-label="Scanner un code-barres" style={{ background: C.blue, border: "none", borderRadius: 14, width: 48, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 0 }}><ScanLine size={20} /></button>
                </div>
                <button type="button" onClick={() => setListeOuverte(true)} style={{ width: "100%", marginTop: 6, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: "rgba(245,184,51,0.1)", border: "1px dashed rgba(245,184,51,0.6)", color: C.amber, fontSize: 14, fontWeight: 800, padding: "10px 0", borderRadius: 14 }}><Plus size={16} /> Choisir dans mes aliments</button>
                {cherche && <div style={{ fontSize: 11.5, color: C.textDim, marginTop: 4 }}>Recherche...</div>}
                {resultats.length > 0 && (
                  <div style={{ marginTop: 6, maxHeight: 220, overflowY: "auto", borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.04)" }}>
                    {resultats.map((r, i) => (
                      <button key={i} type="button" onClick={() => choisir(r)}
                        style={{ display: "block", width: "100%", textAlign: "left", background: "transparent", border: "none", borderBottom: i < resultats.length - 1 ? `1px solid ${C.cardBorderLight}` : "none", padding: "10px 12px" }}>
                        <div style={{ fontSize: 14, color: C.text, fontWeight: 700 }}>{r.nom}</div>
                        <div style={{ fontSize: 12, color: C.textDim }}>{Math.round(r.base.kcal)} kcal / 100 g · <span style={{ color: couleurSource(r.source) }}>{r.source}</span></div>
                      </button>
                    ))}
                  </div>
                )}
                {q.trim().length >= 2 && !cherche && (
                  <button type="button" onClick={() => setSaisie({ code: null })} style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12.5, textDecoration: "underline", padding: "8px 0 0" }}>Aliment non trouvé ? Ajouter à la main</button>
                )}
              </div>
            )}
            {conversion && <div style={{ fontSize: 12, color: C.textDim, marginTop: 6 }}>Calcul des macros des ingrédients…</div>}
            {texteLibre && (
              <div style={{ marginTop: 8 }}>
                <div style={{ ...etiquette, color: C.textDim }}>{items.length ? "Ingrédients non retrouvés" : "Anciens ingrédients (texte)"}</div>
                <textarea value={texteLibre} onChange={(e) => setTexteLibre(e.target.value)} rows={3} style={{ ...champ, fontSize: 14, resize: "vertical" }} />
              </div>
            )}
          </div>

          <Field label="Préparation"><textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={4} placeholder={"1. Faire chauffer le lait\n2. Ajouter les flocons…"} style={{ ...champ, fontSize: 14, resize: "vertical" }} /></Field>
          <Field label="Note (optionnel)"><input style={champ} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="ex : idéal avant l'entraînement" /></Field>

          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => enregistrer(r0.id ? undefined : "brouillon")} disabled={saving} style={{ flex: 1, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", color: C.text, borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              {r0.id ? "Enregistrer" : <><Folder size={15} /> Brouillon</>}
            </button>
            <button onClick={() => setEnvoiOuvert(true)} disabled={saving} style={{ flex: 1.3, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFF", borderRadius: 14, padding: "13px", fontWeight: 800, fontSize: 14.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, opacity: saving ? 0.6 : 1 }}>
              <Send size={15} /> {saving ? "..." : r0.envoyee !== false && r0.id ? "Renvoyer à…" : "Envoyer à…"}
            </button>
          </div>
        </div>
      </Card>
      {envoiOuvert && !conversion && (
        <FeuilleBas titre="Envoyer la recette à…" couleur="#8CBEFF" onClose={() => setEnvoiOuvert(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            <OptionFeuille actif={false} couleur="#8CBEFF" onClick={() => { setEnvoiOuvert(false); enregistrer("tous"); }} gauche={<span style={{ width: 34, display: "flex", justifyContent: "center" }}><Users size={20} color="#8CBEFF" /></span>} titre="Tous mes clients" />
            {clients.map((c) => (
              <OptionFeuille key={c.id} actif={r0.client_id === c.id} couleur="#8CBEFF" onClick={() => { setEnvoiOuvert(false); enregistrer(c.id); }}
                gauche={<span style={{ width: 34, height: 34, borderRadius: "50%", background: "rgba(140,190,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#8CBEFF" }}>{(c.prenom || "?").charAt(0)}</span>}
                titre={`${c.prenom || ""} ${c.nom || ""}`} />
            ))}
          </div>
        </FeuilleBas>
      )}
    </div>
    {listeOuverte && <ChoixMesAliments coachId={coachId} onClose={() => setListeOuverte(false)} onAjouter={ajouterPlusieurs} />}
    {saisie && <SaisieAliment coachId={coachId} code={saisie.code} fireToast={fireToast} onClose={() => setSaisie(null)} onAjouter={(a) => { setSaisie(null); choisir(a); }} />}
    {scanOuvert && <ScannerCodeBarres onClose={() => setScanOuvert(false)} onScan={surScan} />}
    </>
  );
}

const STATUTS = [
  { key: "toutes", label: "Toutes", test: () => true },
  { key: "envoyees", label: "Envoyées", test: (r) => r.envoyee !== false },
  { key: "brouillons", label: "Brouillons", test: (r) => r.envoyee === false },
];
const SANS_TYPE = { key: "sans", label: "À classer", emoji: "📁", color: "#B9C4E0" };
const DOSSIERS = [...TYPES_RECETTE, SANS_TYPE];
const dossierDe = (r) => DOSSIERS.find((d) => d.key === typeRecette(r)) || SANS_TYPE;

export function RecettesCoachView({ coachId, clients, fireToast }) {
  const [recettes, setRecettes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [edition, setEdition] = useState(null); // {} = nouvelle
  const [envoiDirect, setEnvoiDirect] = useState(false);
  const [actions, setActions] = useState(null); // recette dont le menu ⋮ est ouvert
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [typeFiltre, setTypeFiltre] = useState("tous");
  const [statut, setStatut] = useState("toutes");
  const [tranche, setTranche] = useState("tous");
  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("recettes").select("*").eq("coach_id", coachId).order("created_at", { ascending: false });
    if (error) console.error(error);
    setRecettes(data || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, [coachId]);
  const ouvrir = (r, envoyer = false) => { setActions(null); setEnvoiDirect(envoyer); setEdition(r); };
  const supprimer = async (r) => {
    setActions(null);
    if (!(await demanderConfirmation(`Supprimer la recette « ${r.nom} » ?${r.envoyee !== false ? " Le client ne la verra plus." : ""}`))) return;
    const res = await supprimerLignes("recettes", r.id);
    if (!res.ok) { fireToast(res.message); return; }
    setRecettes((p) => p.filter((x) => x.id !== r.id));
  };
  const classer = async (r, type) => {
    setActions(null);
    const { error } = await supabase.from("recettes").update({ type_repas: type }).eq("id", r.id);
    if (error) { console.error(error); fireToast("Erreur : recette non classée"); return; }
    setRecettes((p) => p.map((x) => (x.id === r.id ? { ...x, type_repas: type } : x)));
  };
  const nomCible = (r) => { if (!r.client_id) return "Tous les clients"; const c = clients.find((x) => x.id === r.client_id); return c ? `${c.prenom || ""} ${c.nom || ""}`.trim() : "Client"; };

  const testStatut = (r, k = statut) => STATUTS.find((x) => x.key === k).test(r);
  const testTranche = (r, k = tranche) => TRANCHES_KCAL.find((t) => t.key === k).test(kcalTotaleRecette(r));
  const trouvees = recettes.filter((r) => r.nom.toLowerCase().includes(recherche.trim().toLowerCase()));
  const filtrees = trouvees.filter((r) => testStatut(r) && testTranche(r));
  const groupes = DOSSIERS.filter((d) => typeFiltre === "tous" || d.key === typeFiltre)
    .map((d) => ({ ...d, recettes: filtrees.filter((r) => dossierDe(r).key === d.key) })).filter((d) => d.recettes.length);
  const nbFiltres = (statut !== "toutes" ? 1 : 0) + (tranche !== "tous" ? 1 : 0);
  const retirerFiltres = () => { setStatut("toutes"); setTranche("tous"); };
  const titreFiltre = { fontSize: 12.5, color: C.textMuted, fontWeight: 700, margin: "0 0 8px" };

  const ligne = (r) => {
    const t = totauxRecette(Array.isArray(r.items) ? r.items : []);
    const detaillee = Array.isArray(r.items) && r.items.length > 0;
    const kcal = Math.round(kcalTotaleRecette(r));
    return (
      <div key={r.id} onClick={() => ouvrir(r)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 4px 11px 14px", cursor: "pointer", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15.5, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.nom}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 9px", marginTop: 3, fontSize: 12.5, fontWeight: 700 }}>
            {kcal > 0 && <span style={{ color: C.text }}>{kcal} kcal</span>}
            {detaillee && <><span style={{ color: "#7FA0FF" }}>P {Math.round(t.prot)}</span><span style={{ color: "#F5C542" }}>G {Math.round(t.gluc)}</span><span style={{ color: "#F28C38" }}>L {Math.round(t.lip)}</span></>}
          </div>
          {r.envoyee !== false && <div style={{ fontSize: 12, fontWeight: 700, color: "#8CBEFF", marginTop: 3 }}><Send size={12} style={ICONE_LIGNE} />{nomCible(r)}</div>}
        </div>
        <button type="button" onClick={(e) => { e.stopPropagation(); setActions(r); }} aria-label="Actions" style={{ width: 42, height: 42, flexShrink: 0, background: "transparent", border: "none", color: C.textMuted, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><MoreVertical size={19} /></button>
      </div>
    );
  };

  return (
    <div style={{ textAlign: "left" }}>
      {edition && <RecetteEditeur recette={edition.id ? edition : null} envoiDirect={envoiDirect} coachId={coachId} clients={clients} onClose={() => setEdition(null)} onSaved={load} fireToast={fireToast} />}
      <button onClick={() => ouvrir({})} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 4px 18px rgba(59,111,224,0.45)", border: "none", color: "#FFF", borderRadius: 16, padding: 14, fontWeight: 800, fontSize: 15.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 12 }}>
        <Plus size={18} /> Nouvelle recette
      </button>

      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <div style={{ position: "relative", flex: 1 }}>
          <Search size={16} color={C.textDim} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
          <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher une recette" style={{ ...inputStyle, paddingLeft: 40 }} />
        </div>
        <button type="button" onClick={() => setFiltresOuverts(true)} aria-label="Filtrer" style={{ position: "relative", width: 48, flexShrink: 0, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
          background: nbFiltres ? "rgba(140,190,255,0.16)" : "rgba(255,255,255,0.05)", border: `1.5px solid ${nbFiltres ? "#8CBEFF" : "rgba(255,255,255,0.12)"}`, color: nbFiltres ? "#8CBEFF" : C.textMuted }}>
          <SlidersHorizontal size={19} />
          {nbFiltres > 0 && <span style={{ position: "absolute", top: -6, right: -5, minWidth: 18, height: 18, borderRadius: 999, background: "#8CBEFF", color: "#06171F", fontSize: 11.5, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>{nbFiltres}</span>}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: nbFiltres ? 10 : 16 }}>
        {[{ key: "tous", label: "Toutes", emoji: null, color: "#8CBEFF" }, ...TYPES_RECETTE].map((t) => {
          const actif = typeFiltre === t.key;
          return (
            <button key={t.key} type="button" onClick={() => setTypeFiltre(t.key)} style={{ borderRadius: 12, padding: "9px 2px", fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap",
              background: actif ? `${t.color}22` : "rgba(255,255,255,0.04)", border: `1.5px solid ${actif ? t.color : "rgba(255,255,255,0.1)"}`, color: actif ? t.color : C.text }}>
              {t.emoji && <span style={{ marginRight: 3 }}>{t.emoji}</span>}{t.label}
            </button>
          );
        })}
      </div>

      {nbFiltres > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, fontSize: 12.5, fontWeight: 700, color: "#8CBEFF" }}>
          <span style={{ flex: 1 }}>{[statut !== "toutes" && STATUTS.find((x) => x.key === statut).label, tranche !== "tous" && `${TRANCHES_KCAL.find((x) => x.key === tranche).label} kcal`].filter(Boolean).join(" · ")}</span>
          <button type="button" onClick={retirerFiltres} style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12.5, fontWeight: 700, textDecoration: "underline", padding: "4px 0" }}>Retirer les filtres</button>
        </div>
      )}

      {loading ? (
        <SqueletteListe />
      ) : groupes.length === 0 ? (
        <Card><EtatVide icone={ChefHat} texte={recettes.length ? "Aucune recette ici" : "Aucune recette pour le moment"} /></Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {groupes.map((g) => (
            <Card key={g.key} style={{ padding: 0, overflow: "hidden" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", background: `${g.color}12` }}>
                <span style={{ fontSize: 17 }}>{g.emoji}</span>
                <span style={{ flex: 1, fontSize: 15, fontWeight: 900, color: g.color }}>{g.label}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: C.textMuted }}>{g.recettes.length}</span>
              </div>
              {g.recettes.map(ligne)}
            </Card>
          ))}
        </div>
      )}

      {filtresOuverts && (
        <FeuilleBas titre="Filtrer" onClose={() => setFiltresOuverts(false)}>
          <div style={titreFiltre}>Statut</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 18 }}>
            {STATUTS.map((x) => (
              <TuileChoix key={x.key} actif={statut === x.key} couleur="#8CBEFF" onClick={() => setStatut(x.key)}>
                <span style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>{x.label}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: C.textDim }}>{recettes.filter(x.test).length}</span>
              </TuileChoix>
            ))}
          </div>
          <div style={titreFiltre}>Calories</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            {TRANCHES_KCAL.map((t) => (
              <TuileChoix key={t.key} actif={tranche === t.key} couleur={t.color} onClick={() => setTranche(t.key)}>
                <span style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>{t.label}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: C.textDim }}>{recettes.filter((r) => testTranche(r, t.key)).length}</span>
              </TuileChoix>
            ))}
          </div>
          <button type="button" onClick={() => setFiltresOuverts(false)} style={{ width: "100%", marginTop: 18, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFF", borderRadius: 14, padding: 13, fontWeight: 800, fontSize: 15 }}>Voir les recettes</button>
        </FeuilleBas>
      )}

      {actions && (
        <FeuilleBas titre={actions.nom} onClose={() => setActions(null)}>
          <button type="button" onClick={() => ouvrir(actions, true)} style={{ width: "100%", background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", border: "none", color: "#FFF", borderRadius: 14, padding: 13, fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 18 }}>
            <Send size={16} /> {actions.envoyee !== false ? "Renvoyer à…" : "Envoyer à…"}
          </button>
          <div style={titreFiltre}>Ranger dans</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 18 }}>
            {TYPES_RECETTE.map((t) => (
              <TuileChoix key={t.key} actif={typeRecette(actions) === t.key} couleur={t.color} onClick={() => classer(actions, t.key)}>
                <span style={{ fontSize: 20 }}>{t.emoji}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: C.text }}>{t.label}</span>
              </TuileChoix>
            ))}
          </div>
          <button type="button" onClick={() => supprimer(actions)} style={{ width: "100%", background: "rgba(255,93,108,0.1)", border: "1px solid rgba(255,93,108,0.45)", color: C.red, borderRadius: 14, padding: 12, fontWeight: 800, fontSize: 14.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Trash2 size={16} /> Supprimer
          </button>
        </FeuilleBas>
      )}
    </div>
  );
}
