import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, ClipboardList, Dumbbell, Flame, Folder, Plus, Search, TrendingDown, TrendingUp, User } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AddClientForm, GestionSuiviClients } from "../components/coachClient";
import { SideMenu } from "../components/navigation";
import { AvatarInitiales, Card, FontImports, IconBadge, PillButton, SectionHead, SqueletteListe, EnTeteDefilement } from "../components/ui";
import { rattraperSeancesOubliees } from "../lib/api";
import { formatDateDisplay, formatDerniereConnexion, formatDureeSuivi, parseDateFlexible, todayIso } from "../lib/dates";
import { appShellStyle } from "../lib/layout";
import { LIBELLES_NOUVEAUTE, NOUVEAUTE_STYLE, compterNouveautesClients } from "../lib/nouveautes";
import { dedoublonnerSeances } from "../lib/seances";
import { ROW_STYLE } from "../lib/styles";
import { C, FONT_BODY, FONT_DISPLAY } from "../lib/theme";
import { supabase } from "../supabaseClient";
import { ATraiterCoach } from "./ATraiterCoach";
import { AlimentationView } from "./AlimentationView";
import { ClientDetailView } from "./ClientDetailView";
import { CoursesCoachView } from "./CoursesCoachView";
import { MesAlimentsView } from "./MesAlimentsView";
import { NotificationsView } from "./NotificationsView";
import { OutilsView } from "./OutilsView";
import { ProgrammesCourseView } from "./ProgrammesCourseView";
import { ProgrammesModelesView } from "./ProgrammesModelesView";
import { RecettesCoachView } from "./RecettesCoachView";
import { TaSemaineCoach } from "./TaSemaineCoach";
import { TachesView } from "./TachesView";
import { VODView } from "./VODView";
import { ChiffreAnime } from "../components/ChiffreAnime";

export function CoachDashboard({ coachProfil, onLogout, fireToast, viewMode, setViewMode }) {
  const [coachTab, setCoachTab] = useState("dashboard");
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [recentSeances, setRecentSeances] = useState([]);
  const [recentBilans, setRecentBilans] = useState([]);
  const [dernierBilanParClient, setDernierBilanParClient] = useState({});
  const [seancesEnAttente, setSeancesEnAttente] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroupe, setSelectedGroupe] = useState("Tous");
  const [editingGroupeId, setEditingGroupeId] = useState(null);
  const [groupeInput, setGroupeInput] = useState("");
  const [tachesEnAttenteCount, setTachesEnAttenteCount] = useState(0);
  const [tachesApercu, setTachesApercu] = useState([]);
  const [tachesTotal, setTachesTotal] = useState(0);
  const [dernierSeanceParClient, setDernierSeanceParClient] = useState({});
  const [premiereSeanceParClient, setPremiereSeanceParClient] = useState({});
  const [derniereConnexionParClient, setDerniereConnexionParClient] = useState({});
  const [tendancePoidsParClient, setTendancePoidsParClient] = useState({});
  const [gestionSuivi, setGestionSuivi] = useState(false);
  const [voirAutonomes, setVoirAutonomes] = useState(false);

  useEffect(() => {
    supabase
      .from("taches")
      .select("id", { count: "exact", head: true })
      .eq("coach_id", coachProfil.id)
      .eq("statut", "a_faire")
      .then(({ count }) => setTachesEnAttenteCount(count || 0));
  }, [coachProfil.id, coachTab]);

  const loadClients = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("profils")
        .select("*")
        .eq("coach_id", coachProfil.id)
        .eq("role", "client")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const clientsData = data || [];
      setClients(clientsData);

      if (clientsData.length > 0) {
        const ids = clientsData.map((c) => c.id);
        const today = todayIso();
        const [seancesRes, bilansRes, programmesRes, seancesAujourdhuiRes, allSeancesRes, poidsRes, tachesRes, connexionsRes] = await Promise.all([
          supabase.from("seances").select("*").in("profil_id", ids).order("date", { ascending: false }).limit(8),
          supabase.from("bilans_semaine").select("id, profil_id, date").in("profil_id", ids).limit(150),
          supabase.from("programmes").select("id, profil_id, nom").in("profil_id", ids).order("created_at", { ascending: true }),
          supabase.from("seances").select("profil_id").in("profil_id", ids).eq("date", today),
          supabase.from("seances").select("profil_id, date").in("profil_id", ids).order("date", { ascending: false }).limit(500),
          supabase.from("poids_historique").select("profil_id, poids, date").in("profil_id", ids).order("date", { ascending: false }).limit(300),
          supabase.from("taches").select("*", { count: "exact" }).eq("coach_id", coachProfil.id).eq("statut", "a_faire").order("date_echeance", { ascending: true }).limit(2),
          supabase.from("connexions_log").select("profil_id, connected_at").in("profil_id", ids).order("connected_at", { ascending: false }).limit(500),
        ]);
        setRecentSeances(dedoublonnerSeances(seancesRes.data || [], () => 0));
        setTachesApercu(tachesRes.data || []);
        setTachesTotal(tachesRes.count ?? (tachesRes.data || []).length);

        const derniereConnexion = {};
        for (const c of connexionsRes.data || []) {
          if (!derniereConnexion[c.profil_id]) derniereConnexion[c.profil_id] = c.connected_at;
        }
        setDerniereConnexionParClient(derniereConnexion);

        const dernierSeance = {};
        const premiereSeance = {};
        for (const s of allSeancesRes.data || []) {
          if (!dernierSeance[s.profil_id]) dernierSeance[s.profil_id] = s.date;
          if (!premiereSeance[s.profil_id] || s.date < premiereSeance[s.profil_id]) premiereSeance[s.profil_id] = s.date;
        }
        setDernierSeanceParClient(dernierSeance);
        setPremiereSeanceParClient(premiereSeance);

        const poidsParClient = {};
        for (const p of poidsRes.data || []) {
          if (!poidsParClient[p.profil_id]) poidsParClient[p.profil_id] = [];
          if (poidsParClient[p.profil_id].length < 2) poidsParClient[p.profil_id].push(p);
        }
        const tendance = {};
        for (const [cid, arr] of Object.entries(poidsParClient)) {
          if (arr.length < 2) continue;
          tendance[cid] = { delta: Number(arr[0].poids) - Number(arr[1].poids), actuel: Number(arr[0].poids) };
        }
        setTendancePoidsParClient(tendance);

        const bilansAvecDate = (bilansRes.data || [])
          .map((b) => ({ ...b, dateParsed: parseDateFlexible(b.date) }))
          .filter((b) => b.dateParsed)
          .sort((a, b) => b.dateParsed - a.dateParsed);
        setRecentBilans(bilansAvecDate.slice(0, 6));

        const latestByClient = {};
        for (const b of bilansAvecDate) {
          if (!latestByClient[b.profil_id]) latestByClient[b.profil_id] = b.dateParsed;
        }
        setDernierBilanParClient(latestByClient);

        const profilsAvecSeanceAujourdhui = new Set((seancesAujourdhuiRes.data || []).map((s) => s.profil_id));
        const premierProgrammeParClient = {};
        for (const p of programmesRes.data || []) {
          if (!premierProgrammeParClient[p.profil_id]) premierProgrammeParClient[p.profil_id] = p.nom;
        }
        const enAttente = clientsData
          .filter((c) => premierProgrammeParClient[c.id] && !profilsAvecSeanceAujourdhui.has(c.id))
          .map((c) => ({ client: c, programme: premierProgrammeParClient[c.id] }));
        setSeancesEnAttente(enAttente);
      } else {
        setRecentSeances([]);
        setRecentBilans([]);
        setDernierBilanParClient({});
        setSeancesEnAttente([]);
        setTachesApercu([]);
        setTachesTotal(0);
        setDernierSeanceParClient({});
        setPremiereSeanceParClient({});
        setTendancePoidsParClient({});
      }
    } catch (err) {
      console.error(err);
      fireToast("Erreur chargement clients");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
    // Rattrape les séances oubliées des clients, puis recharge si de nouvelles ont été créées.
    rattraperSeancesOubliees().then((r) => { if (r && r.enregistrees > 0) loadClients(); });
  }, [coachProfil.id]);

  const saveGroupe = async (clientId, groupe) => {
    try {
      const { error } = await supabase.from("profils").update({ groupe: groupe || null }).eq("id", clientId);
      if (error) throw error;
      setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, groupe: groupe || null } : c)));
      setEditingGroupeId(null);
    } catch (err) {
      console.error(err);
      fireToast("Erreur enregistrement dossier");
    }
  };

  const clientsActifs = useMemo(() => clients.filter((c) => !c.masque), [clients]); // hors clients archivés
  const clientsSuivis = useMemo(() => clientsActifs.filter((c) => c.suivi !== "autonome"), [clientsActifs]);
  const clientsAutonomes = useMemo(() => clientsActifs.filter((c) => c.suivi === "autonome"), [clientsActifs]);
  const bilansEnAttente = useMemo(() => {
    const today = new Date();
    return clientsSuivis
      .map((c) => {
        const derniere = dernierBilanParClient[c.id];
        const joursSince = derniere ? Math.floor((today - derniere) / 86400000) : null;
        return { client: c, joursSince };
      })
      .filter((x) => x.joursSince === null || x.joursSince > 7)
      .sort((a, b) => (b.joursSince ?? 9999) - (a.joursSince ?? 9999));
  }, [clientsSuivis, dernierBilanParClient]);

  const clientsInactifs = useMemo(() => {
    const today = todayIso();
    return clients
      .map((c) => {
        const derniereDate = dernierSeanceParClient[c.id];
        if (!derniereDate) return { client: c, joursSince: null };
        const joursSince = Math.floor((new Date(today) - new Date(derniereDate)) / 86400000);
        return { client: c, joursSince };
      })
      .filter((x) => x.joursSince === null || x.joursSince > 7)
      .sort((a, b) => (b.joursSince ?? 9999) - (a.joursSince ?? 9999));
  }, [clients, dernierSeanceParClient]);

  const groupesDisponibles = useMemo(() => {
    const set = new Set(clients.map((c) => c.groupe).filter(Boolean));
    return Array.from(set);
  }, [clients]);

  // Nouveautés par client (+N) : recalculées au chargement et à chaque retour de fiche
  const [nouveautesParClient, setNouveautesParClient] = useState({});
  useEffect(() => {
    if (selectedClient || clients.length === 0) return;
    let actif = true;
    compterNouveautesClients(clients.map((c) => c.id))
      .then((r) => { if (actif) setNouveautesParClient(r); })
      .catch((e) => console.error("Compteur nouveautés :", e));
    // Revenir sur l'appli (ex : après avoir coché « Lu » sur un autre appareil) recalcule les +N
    const auRetour = () => {
      if (document.visibilityState !== "visible") return;
      compterNouveautesClients(clients.map((c) => c.id)).then((r) => { if (actif) setNouveautesParClient(r); }).catch(() => {});
    };
    document.addEventListener("visibilitychange", auRetour);
    window.addEventListener("focus", auRetour);
    return () => { actif = false; document.removeEventListener("visibilitychange", auRetour); window.removeEventListener("focus", auRetour); };
  }, [clients, selectedClient]);

  const clientsFiltres = useMemo(() => {
    return clients
      .filter((c) => {
        const matchSearch = `${c.prenom} ${c.nom}`.toLowerCase().includes(searchQuery.toLowerCase());
        if (selectedGroupe === "Archivés") return matchSearch && c.masque;
        if (c.masque) return false; // les clients masqués n'apparaissent que dans "Archivés"
        const matchGroupe = selectedGroupe === "Tous" || (selectedGroupe === "Sans dossier" ? !c.groupe : c.groupe === selectedGroupe);
        return matchSearch && matchGroupe;
      })
      .sort((a, b) => trierClients(a, b));
  }, [clients, searchQuery, selectedGroupe, nouveautesParClient, dernierSeanceParClient, derniereConnexionParClient]);

  // Ordre des clients : avec du nouveau d'abord, puis par activité
  function trierClients(a, b) {
        const na = nouveautesParClient[a.id], nb = nouveautesParClient[b.id];
        if (na?.n && nb?.n) return nb.dernier - na.dernier;
        if (na?.n) return -1;
        if (nb?.n) return 1;
        // Puis par activité : dernière séance la plus récente d'abord, puis dernière connexion,
        // les clients jamais actifs en bas.
        const sa = dernierSeanceParClient[a.id] || "", sb = dernierSeanceParClient[b.id] || "";
        if (sa !== sb) return sa < sb ? 1 : -1;
        const ca = derniereConnexionParClient[a.id] || "", cb = derniereConnexionParClient[b.id] || "";
        if (ca !== cb) return ca < cb ? 1 : -1;
        return `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`, "fr");
  }

  // Tableau de bord : clients les plus récemment actifs d'abord (séance ou connexion)
  const activiteDe = (c) => { const sd = dernierSeanceParClient[c.id] || "", cn = String(derniereConnexionParClient[c.id] || "").slice(0, 10); return sd > cn ? sd : cn; };
  const parActiviteRecente = (a, b) => { const x = activiteDe(a), y = activiteDe(b); return x === y ? trierClients(a, b) : x < y ? 1 : -1; };
  // Ligne compacte d'un client (tableau de bord)
  const ligneClient = (c) => {
    const derniereDate = dernierSeanceParClient[c.id];
    const joursSince = derniereDate ? Math.floor((new Date(todayIso()) - new Date(derniereDate)) / 86400000) : null;
    const actif = joursSince !== null && joursSince <= 2;
    const nv = nouveautesParClient[c.id]?.n || 0;
    return (
      <div key={c.id} onClick={() => setSelectedClient(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 14, cursor: "pointer", background: "rgba(255,255,255,0.04)", border: `1px solid ${nv ? "rgba(245,184,51,0.4)" : "rgba(255,255,255,0.07)"}` }}>
        <div style={{ position: "relative", flexShrink: 0 }}>
          <AvatarInitiales prenom={c.prenom} nom={c.nom} photo={c.photo_url} size={36} ring={nv ? "#F5B833" : undefined} />
          {nv > 0 && <span style={{ position: "absolute", top: -5, right: -7, minWidth: 20, height: 18, padding: "0 4px", borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#FFD25A,#F59A20)", color: "#2A1600", fontSize: 10.5, fontWeight: 900, border: "2px solid #0B1029" }}>+{nv}</span>}
        </div>
        <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.prenom} {c.nom}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, fontWeight: 600, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 4, color: actif ? C.green : joursSince === null ? C.textDim : C.red }}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: "currentColor" }} />
              {joursSince === null ? "Jamais actif" : joursSince === 0 ? "Actif aujourd'hui" : `Actif il y a ${joursSince} j`}
            </span>
            {derniereConnexionParClient[c.id] && <span style={{ color: C.textDim, overflow: "hidden", textOverflow: "ellipsis" }}>· Connecté {formatDerniereConnexion(derniereConnexionParClient[c.id])}</span>}
          </div>
        </div>
        <ChevronRight size={16} color={C.textDim} />
      </div>
    );
  };

  // Carte d'un client (liste Clients + tableau de bord)
  const carteClient = (c) => (
                  <Card key={c.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div onClick={() => setSelectedClient(c)} style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                        <div style={{ position: "relative", flexShrink: 0 }}>
                          <AvatarInitiales prenom={c.prenom} nom={c.nom} photo={c.photo_url} size={52} ring={nouveautesParClient[c.id]?.n ? "#F5B833" : undefined} />
                          {nouveautesParClient[c.id]?.n > 0 && (
                            <span style={{ position: "absolute", top: -6, right: -8, minWidth: 26, height: 22, padding: "0 6px", borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center",
                              background: "linear-gradient(135deg,#FFD25A,#F59A20)", color: "#2A1600", fontSize: 12.5, fontWeight: 900, border: "2px solid #0B1029", boxShadow: "0 0 12px rgba(255,170,50,0.75)" }}>
                              +{nouveautesParClient[c.id].n}
                            </span>
                          )}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18, color: C.text }}>{c.prenom} {c.nom}</div>
                            {premiereSeanceParClient[c.id] && (
                              <span style={{ fontSize: 10, color: C.blue, background: C.blueSoft, border: `1px solid ${C.blueBorder}`, borderRadius: 999, padding: "2px 7px", fontWeight: 700, whiteSpace: "nowrap" }}>
                                {formatDureeSuivi(premiereSeanceParClient[c.id])}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 13.5, color: C.textMuted, marginTop: 2, textAlign: "left" }}>{c.objectif_principal}</div>
                          {nouveautesParClient[c.id]?.n > 0 && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6 }}>
                              {Object.entries(nouveautesParClient[c.id].types).map(([t, n]) => {
                                const col = (NOUVEAUTE_STYLE[t] || NOUVEAUTE_STYLE.bilan).color;
                                return (
                                  <span key={t} style={{ fontSize: 11.5, fontWeight: 800, color: col, background: `${col}1A`, border: `1px solid ${col}66`, borderRadius: 999, padding: "2px 8px", whiteSpace: "nowrap" }}>
                                    +{n} {LIBELLES_NOUVEAUTE[t] || t}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 4, marginTop: 6 }}>
                            {(() => {
                              const derniereDate = dernierSeanceParClient[c.id];
                              const joursSince = derniereDate ? Math.floor((new Date(todayIso()) - new Date(derniereDate)) / 86400000) : null;
                              const actif = joursSince !== null && joursSince <= 2;
                              return (
                                <span style={{ display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", fontSize: 12.5, color: actif ? C.green : joursSince === null ? C.textDim : C.red, fontWeight: 600 }}>
                                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: actif ? C.green : joursSince === null ? C.textDim : C.red, display: "inline-block" }} />
                                  {joursSince === null ? "Jamais actif" : joursSince === 0 ? "Actif aujourd'hui" : `Actif il y a ${joursSince} j`}
                                </span>
                              );
                            })()}
                            {(() => {
                              const tendance = tendancePoidsParClient[c.id];
                              if (!tendance || tendance.delta === 0) return null;
                              const versObjectif = c.poids_objectif < tendance.actuel ? tendance.delta < 0 : tendance.delta > 0;
                              const Arrow = tendance.delta < 0 ? TrendingDown : TrendingUp;
                              return (
                                <span style={{ display: "flex", alignItems: "center", gap: 3, whiteSpace: "nowrap", fontSize: 12.5, color: versObjectif ? C.green : C.red, fontWeight: 600 }}>
                                  <Arrow size={11} /> {Math.abs(tendance.delta).toFixed(1)}kg
                                </span>
                              );
                            })()}
                            {derniereConnexionParClient[c.id] && (
                              <span style={{ fontSize: 12.5, color: C.textDim, fontWeight: 600, whiteSpace: "nowrap" }}>
                                Connecté {formatDerniereConnexion(derniereConnexionParClient[c.id])}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ChevronRight size={18} color="#9DB8FF" /></div>
                    </div>
                    {editingGroupeId === c.id ? (
                      <div style={{ display: "flex", gap: 6 }} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          autoFocus
                          value={groupeInput}
                          onChange={(e) => setGroupeInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") saveGroupe(c.id, groupeInput); }}
                          placeholder="Nom du dossier"
                          style={{ flex: 1, background: C.surface, border: `1px solid ${C.cardBorderLight}`, borderRadius: 8, padding: "6px 10px", color: C.text, fontSize: 12 }}
                        />
                        <button onClick={() => saveGroupe(c.id, groupeInput)} style={{ background: C.blue, border: "none", borderRadius: 8, padding: "0 10px", color: "#06171F", fontSize: 12, fontWeight: 700 }}>OK</button>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditingGroupeId(c.id); setGroupeInput(c.groupe || ""); }}
                        style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 5, background: "transparent", border: "none", color: c.groupe ? C.blue : C.textDim, fontSize: 11.5, padding: 0 }}
                      >
                        <Folder size={12} /> {c.groupe || "Ajouter à un dossier"}
                      </button>
                    )}
                  </Card>
  );

  if (selectedClient) {
    return (
      <ClientDetailView
        client={selectedClient}
        onBack={() => setSelectedClient(null)}
        onLogout={onLogout}
        fireToast={fireToast}
        onDeleted={() => { setSelectedClient(null); loadClients(); }}
      />
    );
  }

  return (
    <div style={appShellStyle}>
      <FontImports />
      <div style={{ width: "100%", maxWidth: 440, padding: "24px 16px 40px", textAlign: "left" }}>
        <EnTeteDefilement titre={coachTab === "dashboard" ? "Tableau de bord" : coachTab === "clients" ? "Mes clients" : coachTab === "taches" ? "Mes tâches" : coachTab === "programmes" ? "Programmes muscu" : coachTab === "programmes-course" ? "Programmes course" : coachTab === "alimentation-aliments" ? "Mes aliments" : coachTab === "alimentation-recettes" ? "Recettes" : coachTab === "alimentation-courses" ? "Liste de courses" : coachTab === "alimentation-supplements" ? "Suppléments" : coachTab === "outils-drive" ? "Drive" : coachTab === "outils-automatisation" ? "Automatisation" : coachTab === "vod" ? "VOD" : "Notifications"} />
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 20 }}>
          <SideMenu viewMode={viewMode} setViewMode={setViewMode} onLogout={onLogout} showViewToggle={true} coachTab={coachTab} setCoachTab={setCoachTab} tachesEnAttenteCount={tachesEnAttenteCount} />
          <div>
            <div style={{ fontFamily: FONT_BODY, fontSize: 13.5, color: C.textOnBgMuted, fontWeight: 600 }}>Espace coach</div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 28, lineHeight: 1.15, color: C.textOnBg }}>
              {coachTab === "dashboard" ? "Tableau de bord" : coachTab === "clients" ? "Mes clients" : coachTab === "taches" ? "Mes tâches" : coachTab === "programmes" ? "Programmes muscu" : coachTab === "programmes-course" ? "Programmes course" : coachTab === "alimentation-aliments" ? "Mes aliments" : coachTab === "alimentation-recettes" ? "Recettes" : coachTab === "alimentation-courses" ? "Liste de courses" : coachTab === "alimentation-supplements" ? "Suppléments" : coachTab === "outils-drive" ? "Drive" : coachTab === "outils-automatisation" ? "Automatisation" : coachTab === "vod" ? "VOD" : "Notifications"}
            </div>
          </div>
        </div>

        <div key={loading ? "chargement" : coachTab} className="cw-onglet">
        {loading ? (
          <SqueletteListe />
        ) : coachTab === "taches" ? (
          <TachesView coachId={coachProfil.id} fireToast={fireToast} />
        ) : coachTab === "programmes" ? (
          <ProgrammesModelesView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "programmes-course" ? (
          <ProgrammesCourseView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "alimentation-aliments" ? (
          <MesAlimentsView coachId={coachProfil.id} fireToast={fireToast} />        ) : coachTab === "alimentation-recettes" ? (
          <RecettesCoachView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "alimentation-courses" ? (
          <CoursesCoachView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "alimentation-supplements" ? (
          <AlimentationView coachId={coachProfil.id} clients={clients} fireToast={fireToast} section="supplements" />
        ) : coachTab === "outils-drive" ? (
          <OutilsView coachId={coachProfil.id} clients={clients} fireToast={fireToast} section="drive" />
        ) : coachTab === "outils-automatisation" ? (
          <OutilsView coachId={coachProfil.id} clients={clients} fireToast={fireToast} section="automatisation" />
        ) : coachTab === "vod" ? (
          <VODView coachId={coachProfil.id} fireToast={fireToast} />
        ) : coachTab === "notifications" ? (
          <NotificationsView coachId={coachProfil.id} clients={clients} fireToast={fireToast} />
        ) : coachTab === "dashboard" ? (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 10, marginBottom: 14, alignItems: "stretch" }}>
              <Card style={{ padding: 12, cursor: "pointer" }} onClick={() => setGestionSuivi(true)}>
                <IconBadge icon={User} color="#7FA0FF" size={30} iconSize={15} />
                <div style={{ fontSize: 28, color: C.text, fontWeight: 800, lineHeight: 1, marginTop: 10 }}><ChiffreAnime cle="coach-clients" valeur={clientsActifs.length} /></div>
                <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700, marginTop: 4 }}>Clients <span style={{ color: "#7FA0FF" }}>· Gérer</span></div>
              </Card>
              <Card style={{ padding: 12, border: bilansEnAttente.length > 0 ? "1px solid rgba(240,84,110,0.5)" : "1px solid rgba(58,214,160,0.4)" }}>
                <IconBadge icon={bilansEnAttente.length > 0 ? AlertCircle : CheckCircle2} color={bilansEnAttente.length > 0 ? "#FF6B84" : "#3AD6A0"} size={30} iconSize={15} />
                <div style={{ fontSize: 28, color: bilansEnAttente.length > 0 ? "#FF6B84" : C.green, fontWeight: 800, lineHeight: 1, marginTop: 10 }}><ChiffreAnime cle="coach-bilans" valeur={bilansEnAttente.length} /></div>
                <div style={{ fontSize: 12, color: C.textMuted, fontWeight: 700, marginTop: 4 }}>Bilans en attente</div>
              </Card>
              <TaSemaineCoach clients={clientsSuivis} onOuvrirClient={setSelectedClient} />
            </div>

            <ATraiterCoach clients={clientsSuivis} onOuvrir={setSelectedClient} nbAutonomes={clientsAutonomes.length} />
            {gestionSuivi && (
              <GestionSuiviClients clients={clientsActifs} fireToast={fireToast} onClose={() => setGestionSuivi(false)}
                onChange={(id, v) => setClients((prev) => prev.map((c) => (c.id === id ? { ...c, suivi: v } : c)))} />
            )}

            {tachesApercu.length > 0 && (
              <Card style={{ marginBottom: 16 }}>
                <SectionHead icon={ClipboardList} title="Tes prochaines tâches" count={tachesTotal} action={
                  <button onClick={() => setCoachTab("taches")} style={{ background: "transparent", border: "none", color: "#7FA0FF", fontSize: 13.5, fontWeight: 700, padding: 0 }}>Voir tout</button>
                } />
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {tachesApercu.map((t) => (
                    <div key={t.id} style={ROW_STYLE}>
                      <span style={{ fontSize: 14.5, color: C.text, fontWeight: 600, textAlign: "left" }}>{t.titre}</span>
                      {t.date_echeance && <span style={{ fontSize: 12.5, color: "#F5C542", fontWeight: 700, background: "rgba(245,197,66,0.14)", borderRadius: 999, padding: "3px 10px", flexShrink: 0 }}>{formatDateDisplay(t.date_echeance)}</span>}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <Card style={{ marginBottom: 16, padding: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Clients en suivi <span style={{ color: C.textMuted, fontWeight: 700 }}>· {clientsSuivis.length}</span></div>
                <button onClick={() => setGestionSuivi(true)} style={{ background: "transparent", border: "none", color: "#7FA0FF", fontSize: 13, fontWeight: 700, padding: 0 }}>Gérer</button>
              </div>
              {clientsSuivis.length === 0 ? (
                <div style={{ color: C.textMuted, fontSize: 13.5 }}>Aucun client en suivi</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {[...clientsSuivis].sort(parActiviteRecente).slice(0, 5).map((c) => ligneClient(c))}
                </div>
              )}
              <button onClick={() => setCoachTab("clients")} style={{ width: "100%", marginTop: 10, background: "rgba(127,160,255,0.08)", border: "1px solid rgba(127,160,255,0.3)", color: "#7FA0FF", borderRadius: 12, padding: "10px", fontSize: 13.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                <Search size={14} /> Voir et rechercher tous mes clients ({clientsActifs.length})
              </button>
            </Card>

            {clientsAutonomes.length > 0 && (
              <Card style={{ marginBottom: 16, padding: 14 }}>
                <div onClick={() => setVoirAutonomes(!voirAutonomes)} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                  <div style={{ flex: 1, textAlign: "left" }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Clients en autonomie <span style={{ color: C.textMuted, fontWeight: 700 }}>· {clientsAutonomes.length}</span></div>
                    <div style={{ fontSize: 12, color: C.textDim, fontWeight: 600 }}>Pas d'alertes pour eux</div>
                  </div>
                  <ChevronDown size={18} color={C.textDim} style={{ transform: voirAutonomes ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
                </div>
                {voirAutonomes && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10, animation: "carteIn .2s ease" }}>
                    {[...clientsAutonomes].sort(parActiviteRecente).map((c) => ligneClient(c))}
                  </div>
                )}
              </Card>
            )}

            {(recentSeances.length > 0 || recentBilans.length > 0) && (
              <Card>
                <SectionHead icon={Flame} title="Activité récente" color="#F5C542" />
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {[
                    ...recentSeances.map((s) => ({ type: "seance", date: s.date, data: s })),
                    ...recentBilans.map((b) => ({ type: "bilan", date: b.date, data: b })),
                  ]
                    // parseDateFlexible gère aussi l'ancien format "JJ/MM/AAAA" des bilans —
                    // une simple comparaison de chaînes triait mal ce format face aux dates ISO.
                    .sort((a, b) => (parseDateFlexible(b.date) || 0) - (parseDateFlexible(a.date) || 0))
                    .slice(0, 6)
                    .map((item) => {
                      const c = clients.find((cl) => cl.id === item.data.profil_id);
                      const estSeance = item.type === "seance";
                      return (
                        <div key={`${item.type}-${item.data.id}`} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <IconBadge icon={estSeance ? Dumbbell : ClipboardList} color={estSeance ? "#7FA0FF" : "#3AD6A0"} size={36} iconSize={17} />
                          <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                            <div style={{ fontSize: 14, color: C.textMuted, lineHeight: 1.35 }}>
                              <span style={{ color: C.text, fontWeight: 800 }}>{c ? c.prenom : "Un client"}</span>{estSeance ? (item.data.enregistree_auto ? ` n'a pas validé « ${item.data.nom_programme} » (enregistrée auto)` : ` a terminé « ${item.data.nom_programme} »`) : " a rempli son bilan de semaine"}
                            </div>
                            <div style={{ fontSize: 12, color: C.textDim, marginTop: 1 }}>{formatDateDisplay(item.data.date)}</div>
                          </div>
                        </div>
                      );
                    })}
                  {recentSeances.length === 0 && recentBilans.length === 0 && (
                    <div style={{ fontSize: 13, color: C.textDim }}>Aucune activité récente</div>
                  )}
                </div>
              </Card>
            )}
          </>
        ) : (
          <>
            <button
              onClick={() => setShowAddForm(true)}
              style={{ width: "100%", background: "linear-gradient(90deg, #4C7DF0, #3B6FE0)", border: "none", color: "#FFFFFF", borderRadius: 18, padding: "15px", fontWeight: 800, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 14, boxShadow: "0 6px 20px rgba(76,125,240,0.5)" }}
            >
              <Plus size={20} strokeWidth={3} /> Ajouter un client
            </button>

            {showAddForm && (
              <AddClientForm
                coachProfilId={coachProfil.id}
                onClose={() => setShowAddForm(false)}
                onCreated={loadClients}
                fireToast={fireToast}
                groupesDisponibles={groupesDisponibles}
              />
            )}

            <div style={{ position: "relative", marginBottom: 10 }}>
              <Search size={18} color="#9DB8FF" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un client..."
                style={{ width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(110,150,255,0.4)", borderRadius: 18, padding: "14px 14px 14px 42px", color: C.text, fontSize: 15 }}
              />
            </div>

            <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 14, paddingBottom: 2 }}>
              {["Tous", ...groupesDisponibles, "Sans dossier", "Archivés"].map((g) => (
                <PillButton key={g} active={selectedGroupe === g} onClick={() => setSelectedGroupe(g)} onBg style={{ whiteSpace: "nowrap" }}>
                  {g}
                </PillButton>
              ))}
            </div>

            {clientsFiltres.length === 0 ? (
              <Card><div style={{ color: C.textMuted, fontSize: 13, textAlign: "center" }}>Aucun client trouvé</div></Card>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {clientsFiltres.map((c) => carteClient(c))}
              </div>
            )}
          </>
        )}
        </div>
      </div>
    </div>
  );
}
