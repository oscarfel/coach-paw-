import { AlertCircle, Check, CheckCircle2, ChevronRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { AvatarInitiales, Card, IconBadge, SectionHead } from "../components/ui";
import { parseDateFlexible, todayIso } from "../lib/dates";
import { JOURS_SEMAINE } from "../lib/jours";
import { isoJour, joursEntre, semaineDuPlanAu } from "../lib/semaineCoach";
import { ROW_STYLE, ICONE_LIGNE } from "../lib/styles";
import { C } from "../lib/theme";
import { supabase } from "../supabaseClient";

export function ATraiterCoach({ clients, onOuvrir, onGerer = null, nbAutonomes = 0 }) {
  const [alertes, setAlertes] = useState(null); // [{ client, raisons: [{ texte, couleur, poids }], score }]
  const [toutVoir, setToutVoir] = useState(true);
  const [ouvert, setOuvert] = useState(false);
  const cleIgnore = `a_traiter_ignore_${todayIso()}`;
  const [ignores, setIgnores] = useState(() => { try { return JSON.parse(localStorage.getItem(cleIgnore) || "[]"); } catch { return []; } });

  useEffect(() => {
    if (!clients.length) { setAlertes([]); return; }
    let actif = true;
    (async () => {
      const ids = clients.map((c) => c.id);
      const depuis = isoJour(Date.now() - 35 * 86400000);
      const [progR, seR, biR, poR, reR, coR] = await Promise.all([
        supabase.from("programmes").select("*").in("profil_id", ids).limit(1000),
        supabase.from("seances").select("profil_id, date, programme_id, nom_programme").in("profil_id", ids).gte("date", depuis).limit(3000),
        supabase.from("bilans_semaine").select("profil_id, date").in("profil_id", ids).limit(1000),
        supabase.from("poids_historique").select("profil_id, poids, date").in("profil_id", ids).gte("date", depuis).limit(3000),
        supabase.from("repas").select("profil_id, date").in("profil_id", ids).gte("date", depuis).limit(5000),
        supabase.from("connexions_log").select("profil_id, connected_at").in("profil_id", ids).gte("connected_at", `${depuis}T00:00:00`).order("connected_at", { ascending: false }).limit(3000),
      ]);
      const par = (rows) => { const m = {}; for (const r of rows || []) (m[r.profil_id] = m[r.profil_id] || []).push(r); return m; };
      const progs = par(progR.data), seances = par(seR.data), bilans = par(biR.data), poids = par(poR.data), repas = par(reR.data), connexions = par(coR.data);
      const auj = todayIso();
      const res = [];
      for (const c of clients) {
        const raisons = [];
        const ancien = !c.created_at || joursEntre(c.created_at, auj) >= 7; // pas d'alerte pour un client tout neuf
        const sesSeances = seances[c.id] || [];
        const dates = new Set(sesSeances.map((s) => String(s.date).slice(0, 10)));
        const derniere = [...dates].sort().pop() || null;

        // 1. Séances prévues (jour fixe) non faites sur les 3 derniers jours
        const manquees = [];
        for (let k = 1; k <= 3; k++) {
          const d = isoJour(Date.now() - k * 86400000);
          if (c.created_at && d < String(c.created_at).slice(0, 10)) continue;
          const jour = JOURS_SEMAINE[(new Date(`${d}T12:00:00`).getDay() + 6) % 7];
          const prevues = (progs[c.id] || []).filter((p) => p.jour_fixe === jour && (!p.plan_semaine || !p.plan_debut || semaineDuPlanAu(p.plan_debut, d) === Number(p.plan_semaine)));
          if (prevues.length && !dates.has(d)) for (const p of prevues) manquees.push({ nom: p.nom, jour });
        }
        if (manquees.length) raisons.push({ texte: manquees.length === 1 ? `A manqué « ${manquees[0].nom} » (${manquees[0].jour.charAt(0).toUpperCase() + manquees[0].jour.slice(1)})` : `${manquees.length} séances manquées (3 derniers jours)`, couleur: "#FF5D6C", poids: 3 });

        // 2. Plus de séance depuis 4 jours
        if (ancien && (progs[c.id] || []).length && !manquees.length) {
          const j = derniere ? joursEntre(derniere, auj) : null;
          if (j === null) raisons.push({ texte: "Aucune séance depuis 1 mois", couleur: "#FF5D6C", poids: 3 });
          else if (j >= 4) raisons.push({ texte: `Pas de séance depuis ${j} j`, couleur: j >= 7 ? "#FF5D6C" : "#F5B833", poids: j >= 7 ? 3 : 2 });
        }

        // 3. Bilan de la semaine en retard
        if (ancien) {
          const dl = (bilans[c.id] || []).map((b) => parseDateFlexible(b.date)).filter(Boolean).sort((a, b) => b - a)[0];
          const j = dl ? joursEntre(dl, auj) : null;
          if (j === null || j > 8) raisons.push({ texte: j === null ? "Aucun bilan envoyé" : `Bilan en retard (${j} j)`, couleur: "#F5B833", poids: 2 });
        }

        // 4. Poids qui stagne (ou s'éloigne) alors qu'il y a un objectif
        const obj = Number(c.poids_objectif);
        const pts = (poids[c.id] || []).map((p) => ({ d: String(p.date).slice(0, 10), v: Number(p.poids) })).filter((p) => p.v >= 25 && p.v <= 300);
        if (obj && pts.length >= 3) {
          const recents = pts.filter((p) => joursEntre(p.d, auj) <= 7);
          const avant = pts.filter((p) => { const j = joursEntre(p.d, auj); return j >= 14 && j <= 24; });
          if (recents.length && avant.length) {
            const moy = (a) => a.reduce((s, p) => s + p.v, 0) / a.length;
            const mR = moy(recents), mA = moy(avant);
            const sens = Math.sign(obj - mA);
            const stable = Math.abs(mR - mA) < 0.3;
            if (Math.abs(mR - obj) > 1 && (stable || Math.sign(mR - mA) === -sens))
              raisons.push({ texte: stable ? `Poids stable depuis 2 sem. (obj. ${obj} kg)` : `Poids s'éloigne de l'objectif (${(mR - mA > 0 ? "+" : "") + (mR - mA).toFixed(1).replace(".", ",")} kg en 2 sem.)`, couleur: "#8CBEFF", poids: 1 });
          }
        }

        // 5. Repas plus notés depuis 3 jours (seulement s'il en note d'habitude)
        const datesRepas = [...new Set((repas[c.id] || []).map((r) => String(r.date).slice(0, 10)))].sort();
        if (datesRepas.length >= 5) {
          const j = joursEntre(datesRepas[datesRepas.length - 1], auj);
          if (j >= 3) raisons.push({ texte: `Plus de repas notés depuis ${j} j`, couleur: "#3AD6A0", poids: 1 });
        }

        // 6. N'ouvre plus l'appli
        if (ancien && (coR.data || []).length) {
          const dc = (connexions[c.id] || [])[0]?.connected_at;
          const j = dc ? joursEntre(dc, auj) : null;
          if (j === null || j >= 5) raisons.push({ texte: j === null ? "N'a pas ouvert l'appli depuis 1 mois" : `N'a pas ouvert l'appli depuis ${j} j`, couleur: "#FF5D6C", poids: 2 });
        }

        if (raisons.length) res.push({ client: c, raisons: raisons.sort((a, b) => b.poids - a.poids), score: raisons.reduce((s, r) => s + r.poids, 0) });
      }
      res.sort((a, b) => b.score - a.score);
      if (actif) setAlertes(res);
    })().catch((e) => { console.error("À traiter :", e); if (actif) setAlertes([]); });
    return () => { actif = false; };
  }, [clients.map((c) => c.id).join(",")]);

  const ignorer = (id) => {
    const n = [...ignores, id];
    setIgnores(n);
    try { localStorage.setItem(cleIgnore, JSON.stringify(n)); } catch { /* ignoré */ }
  };
  const visibles = (alertes || []).filter((a) => !ignores.includes(a.client.id));
  const affiches = toutVoir ? visibles : visibles.slice(0, 5);
  const traites = (alertes || []).length - visibles.length;

  const n = alertes ? visibles.length : null;
  const couleur = n ? "#FF6B84" : "#3AD6A0";
  return (
    <>
    <Card onClick={() => setOuvert(true)} style={{ marginBottom: 16, padding: "14px 16px", cursor: "pointer", display: "flex", alignItems: "center", gap: 12, border: `1px solid ${n ? "rgba(255,93,108,0.5)" : "rgba(58,214,160,0.4)"}` }}>
      <IconBadge icon={n ? AlertCircle : CheckCircle2} color={couleur} size={40} iconSize={19} />
      <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
        <div style={{ fontSize: 16.5, fontWeight: 800, color: C.text }}>À traiter aujourd'hui</div>
        <div style={{ fontSize: 12.5, color: C.textMuted, fontWeight: 600 }}>{n === null ? "Analyse en cours…" : n ? `${n} client${n > 1 ? "s" : ""} à relancer` : "Rien à traiter"}</div>
      </div>
      {n > 0 && <span style={{ minWidth: 30, height: 30, padding: "0 8px", borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 900, color: "#FFF", background: "#FF5D6C", boxShadow: "0 0 12px rgba(255,93,108,0.5)" }}>{n}</span>}
      <ChevronRight size={18} color={C.textDim} />
    </Card>
    {ouvert && (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 150, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={() => setOuvert(false)}>
    <Card onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 440, maxHeight: "85vh", overflowY: "auto", textAlign: "left", border: visibles.length ? "1.5px solid rgba(255,93,108,0.55)" : "1.5px solid rgba(58,214,160,0.55)" }}>
      <SectionHead icon={visibles.length ? AlertCircle : CheckCircle2} title="À traiter aujourd'hui" count={alertes && visibles.length ? visibles.length : null} color={visibles.length ? "#FF6B84" : "#3AD6A0"}
        action={<button onClick={() => setOuvert(false)} style={{ width: 32, height: 32, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, padding: 0 }}><X size={16} /></button>} />
      {nbAutonomes > 0 && <div style={{ fontSize: 12, color: C.textDim, margin: "-6px 0 10px" }}>{nbAutonomes} client{nbAutonomes > 1 ? "s" : ""} en autonomie non suivi{nbAutonomes > 1 ? "s" : ""} ici</div>}
      {alertes === null ? (
        <div style={{ fontSize: 13.5, color: C.textMuted }}>Analyse de tes clients…</div>
      ) : visibles.length === 0 ? (
        <div style={{ fontSize: 14, color: C.textMuted }}><CheckCircle2 size={15} color="#3AD6A0" style={ICONE_LIGNE} />Rien à traiter, tout le monde est sur les rails.{traites ? ` (${traites} marqué${traites > 1 ? "s" : ""} comme traité${traites > 1 ? "s" : ""} aujourd'hui)` : ""}</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {affiches.map(({ client, raisons }) => (
            <div key={client.id} style={{ ...ROW_STYLE, alignItems: "flex-start", justifyContent: "flex-start", cursor: "pointer", gap: 10, animation: "carteIn .25s ease" }} onClick={() => { setOuvert(false); onOuvrir(client); }}>
              <AvatarInitiales prenom={client.prenom} nom={client.nom} photo={client.photo_url} size={38} ring={raisons[0].couleur} />
              <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                <div style={{ fontSize: 15, color: C.text, fontWeight: 800 }}>{client.prenom} {client.nom}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 5 }}>
                  {raisons.map((r, i) => (
                    <span key={i} style={{ fontSize: 11.5, fontWeight: 800, color: r.couleur, background: `${r.couleur}1F`, border: `1px solid ${r.couleur}55`, borderRadius: 999, padding: "3px 9px" }}>{r.texte}</span>
                  ))}
                </div>
              </div>
              <button type="button" onClick={(e) => { e.stopPropagation(); ignorer(client.id); }} aria-label="Marquer comme traité aujourd'hui" title="Traité pour aujourd'hui"
                style={{ width: 32, height: 32, borderRadius: 999, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(58,214,160,0.1)", border: "1.5px solid rgba(58,214,160,0.5)", color: C.green, padding: 0 }}>
                <Check size={15} strokeWidth={3} />
              </button>
            </div>
          ))}
          {visibles.length > 5 && (
            <button type="button" onClick={() => setToutVoir(!toutVoir)} style={{ background: "transparent", border: "none", color: "#7FA0FF", fontSize: 13.5, fontWeight: 700, padding: "4px 0 0" }}>
              {toutVoir ? "Voir moins" : `Voir les ${visibles.length - 5} autres`}
            </button>
          )}
          <div style={{ fontSize: 11.5, color: C.textDim }}>✓ = traité pour aujourd'hui · il revient demain si rien n'a changé</div>
        </div>
      )}
    </Card>
    </div>
    )}
    </>
  );
}
