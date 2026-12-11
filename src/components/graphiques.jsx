import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { C } from "../lib/theme";

// Infobulle au toucher : carte sombre avec la valeur en gros et la date en dessous
function InfobullePoids({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const v = Number(payload[0].value);
  return (
    <div style={{ background: "rgba(16,22,44,0.92)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", border: "1px solid rgba(150,175,255,0.2)", borderRadius: 12, padding: "8px 12px", boxShadow: "0 8px 24px rgba(0,0,0,0.45)" }}>
      <div style={{ fontSize: 16, fontWeight: 800, color: C.text, fontVariantNumeric: "tabular-nums" }}>
        {Number.isFinite(v) ? v.toFixed(1).replace(".", ",") : "–"} <span style={{ fontSize: 12, color: C.textMuted, fontWeight: 700 }}>kg</span>
      </div>
      <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 1 }}>{label}</div>
    </div>
  );
}

// Dernier point : un rond blanc cerclé d'or, avec un halo qui pulse doucement
function PointFinal({ cx, cy }) {
  if (cx == null || cy == null) return null;
  return (
    <g>
      <circle cx={cx} cy={cy} r={7} fill="#F5C542" opacity={0.35}>
        <animate attributeName="r" values="7;15;7" dur="2.4s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.35;0;0.35" dur="2.4s" repeatCount="indefinite" />
      </circle>
      <circle cx={cx} cy={cy} r={6} fill="#FFFFFF" stroke="#F5C542" strokeWidth={3.5} />
    </g>
  );
}

// Courbe de poids partagée (Bilans du client, fiche client du coach).
// data : [{ date: "05/12", poids: 73.4 }, ...] ; id : préfixe unique des dégradés SVG.
export function CourbePoids({ data, id = "courbe", hauteur = 190 }) {
  const dernier = data.length - 1;
  return (
    <div style={{ height: hauteur }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 14, right: 6, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`${id}-fond`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4C7DF0" stopOpacity={0.38} />
              <stop offset="60%" stopColor="#4C7DF0" stopOpacity={0.08} />
              <stop offset="100%" stopColor="#4C7DF0" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={`${id}-trait`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#7FA0FF" />
              <stop offset="100%" stopColor="#F5C542" />
            </linearGradient>
            <filter id={`${id}-lueur`} x="-10%" y="-30%" width="120%" height="160%">
              <feGaussianBlur stdDeviation="3" result="flou" />
              <feMerge><feMergeNode in="flou" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 6" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: C.textDim }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={28} tickMargin={8} />
          <YAxis orientation="right" domain={["dataMin - 1", "dataMax + 1"]} tick={{ fontSize: 11, fill: C.textDim }} axisLine={false} tickLine={false} width={30} tickFormatter={(v) => Math.round(v)} />
          <Tooltip content={<InfobullePoids />} cursor={{ stroke: "rgba(255,255,255,0.25)", strokeWidth: 1, strokeDasharray: "4 4" }} />
          <Area
            type="monotone" dataKey="poids" stroke={`url(#${id}-trait)`} strokeWidth={3} strokeLinecap="round"
            fill={`url(#${id}-fond)`} filter={`url(#${id}-lueur)`}
            animationDuration={900} animationEasing="ease-out"
            dot={(pr) => (pr.index === dernier ? <PointFinal key="fin" cx={pr.cx} cy={pr.cy} /> : <g key={pr.index} />)}
            activeDot={{ r: 6, fill: "#FFFFFF", stroke: "#4C7DF0", strokeWidth: 3 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
