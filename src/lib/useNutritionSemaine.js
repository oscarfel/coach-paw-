import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient";
import { lundiIso } from "./course";
import { todayIso } from "./dates";
import { objectifsNutritionClientPourDate } from "./nutrition";

// Données nutrition de la semaine en cours (lundi → dimanche) : totaux par jour + objectifs du jour
export function useNutritionSemaine(profilId, totalsAujourdhui, objectifs) {
  const [parJour, setParJour] = useState({});
  const [profil, setProfil] = useState(null);
  const lundi = lundiIso();
  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(`${lundi}T12:00:00`); d.setDate(d.getDate() + i); return d.toISOString().slice(0, 10); }), [lundi]);
  const aujourdhui = todayIso();
  useEffect(() => {
    if (!profilId) return;
    supabase.from("repas").select("date, kcal, prot, gluc, lip").eq("profil_id", profilId).gte("date", dates[0]).lte("date", dates[6]).limit(2000).then(({ data }) => {
      const acc = {};
      for (const r of data || []) {
        const j = String(r.date).slice(0, 10);
        const a = (acc[j] = acc[j] || { kcal: 0, prot: 0, gluc: 0, lip: 0 });
        a.kcal += Number(r.kcal) || 0; a.prot += Number(r.prot) || 0; a.gluc += Number(r.gluc) || 0; a.lip += Number(r.lip) || 0;
      }
      setParJour(acc);
    });
    supabase.from("profils").select("*").eq("id", profilId).maybeSingle().then(({ data }) => setProfil(data || null));
  }, [profilId, dates[0]]);
  const objectifDu = (d) => (d === aujourdhui || !profil ? objectifs : objectifsNutritionClientPourDate(profil, d));
  const valeurDu = (d) => (d === aujourdhui ? totalsAujourdhui : parJour[d] || { kcal: 0, prot: 0, gluc: 0, lip: 0 });
  return { dates, aujourdhui, objectifDu, valeurDu };
}
