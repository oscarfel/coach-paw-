import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { FontImports } from "../components/ui";
import { appShellStyle } from "../lib/layout";
import { FONT_DISPLAY } from "../lib/theme";
import { supabase } from "../supabaseClient";

export function LoginWaveArt() {
  const base = { position: "fixed", "--w": "min(170vw, 920px)", width: "var(--w)", aspectRatio: "900 / 684", left: "calc(50vw - var(--w) * 0.49)", bottom: "7dvh", zIndex: 0, pointerEvents: "none" };
  const fade = "linear-gradient(to bottom, #000 84%, transparent 100%)";
  return (
    <>
      {/* halo de remplissage derrière la vague */}
      <div aria-hidden style={{ ...base, background: "radial-gradient(ellipse 30% 40% at 49% 55%, rgba(25,70,190,0.7) 0%, rgba(40,95,215,0.4) 55%, rgba(60,120,230,0) 100%)" }} />
      {/* vague principale (image retravaillée : plus de volume, plus haute) */}
      <div aria-hidden style={{ ...base, backgroundImage: "url(/cowave-wave-vol.png)", backgroundSize: "100% 100%", backgroundRepeat: "no-repeat", WebkitMaskImage: fade, maskImage: fade, filter: "saturate(1.12) drop-shadow(0 10px 18px rgba(10,30,110,0.45))" }} />
    </>
  );
}

export function LoginDrops() {
  // Quelques gouttes statiques autour de la vague (l en vw, t en dvh, s en px, r rotation en degrés)
  const drops = [
    // autour du titre
    { l: 20, t: 5, s: 10, r: 30 }, { l: 26, t: 9.5, s: 6, r: 10 }, { l: 12, t: 12, s: 14, r: 50 },
    { l: 74, t: 5.5, s: 11, r: -30 }, { l: 80, t: 10, s: 7, r: -10 }, { l: 88, t: 13, s: 13, r: -50 },
    { l: 8, t: 19, s: 8, r: 40 }, { l: 93, t: 21, s: 9, r: -40 },
    // flancs
    { l: 3, t: 34, s: 10, r: 70 }, { l: 95, t: 37, s: 15, r: -60 }, { l: 6, t: 50, s: 16, r: 30 },
    { l: 96, t: 55, s: 9, r: -30 }, { l: 2.5, t: 66, s: 9, r: 60 }, { l: 91, t: 68, s: 12, r: -50 },
    // sous la vague
    { l: 14, t: 78, s: 12, r: 50 }, { l: 22, t: 83, s: 7, r: 20 }, { l: 32, t: 87, s: 10, r: 10 },
    { l: 45, t: 90, s: 6, r: 0 }, { l: 58, t: 88, s: 11, r: -15 }, { l: 69, t: 84, s: 8, r: -30 },
    { l: 80, t: 80, s: 13, r: -50 }, { l: 88, t: 86, s: 8, r: -60 }, { l: 8, t: 91, s: 9, r: 40 },
    { l: 38, t: 94, s: 8, r: 5 }, { l: 76, t: 93, s: 10, r: -20 },
  ];
  return (
    <div aria-hidden style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}>
      {drops.map((d, k) => (
        <div key={k} style={{
          position: "absolute", left: `${d.l}vw`, top: `${d.t}dvh`, width: d.s, height: d.s,
          borderRadius: "50% 0 50% 50%", transform: `rotate(${d.r + 45}deg)`,
          background: "radial-gradient(circle at 35% 32%, #FFFFFF 0%, #FFFFFF 14%, #CFE4FF 42%, #6FA5FF 100%)",
          border: "1px solid rgba(255,255,255,0.75)", boxShadow: "0 2px 6px rgba(15,40,120,0.3)",
        }} />
      ))}
    </div>
  );
}

export function LoginScreen({ fireToast }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSubmitting(false);
    if (error) fireToast(error.message);
  };

  const loginInput = { width: "100%", background: "rgba(255,255,255,0.88)", border: "1.5px solid rgba(40,100,230,0.85)", borderRadius: 14, padding: "14px 16px", color: "#08122E", fontSize: 15, fontWeight: 600, boxShadow: "0 0 10px rgba(60,120,255,0.35)" };
  const loginLabel = { fontFamily: FONT_DISPLAY, fontSize: 12.5, color: "#08122E", marginBottom: 6, fontWeight: 800, textAlign: "left" };
  const bgImg = "url(/cowave-wave-clean.png)";

  return (
    <div style={{ ...appShellStyle, background: "#4F80DC", position: "relative", overflow: "hidden", minHeight: "100dvh" }}>
      <FontImports />
      <style>{`
        #login-root input::placeholder { color: rgba(8,18,46,0.5); }
      `}</style>

      {/* Fond plein écran : dégradé, vague + biceps, reflets */}
      <div aria-hidden style={{ position: "fixed", inset: 0, zIndex: 0, background: "linear-gradient(180deg, #86A9EE 0%, #4F80DC 45%, #2A55B8 100%)" }} />
      <LoginWaveArt />
      <LoginDrops />
      <div id="login-root" style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 420, padding: "56px 20px 40px", margin: "0 auto" }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 40, textAlign: "center", color: "#08122E", letterSpacing: "-0.02em" }}>
          CoWave
        </div>
        <div style={{ fontSize: 14, color: "#1B2C5E", fontWeight: 600, marginTop: 4, marginBottom: 30, textAlign: "center" }}>Ton coaching, au même endroit</div>

        <div style={{ position: "relative", padding: 24, borderRadius: 28, textAlign: "left", overflow: "hidden",
          background: "linear-gradient(150deg, rgba(255,255,255,0.62) 0%, rgba(235,244,255,0.42) 55%, rgba(220,235,255,0.5) 100%)",
          backdropFilter: "blur(2px) saturate(1.2)", WebkitBackdropFilter: "blur(2px) saturate(1.2)",
          border: "2px solid rgba(40,110,255,0.95)",
          boxShadow: "inset 0 2px 0 rgba(255,255,255,0.8), 0 0 8px rgba(70,130,255,0.9), 0 0 28px rgba(50,110,255,0.55), 0 18px 40px rgba(20,50,120,0.3)" }}>
          <div aria-hidden style={{ position: "absolute", top: -60, left: -40, width: "70%", height: 150, transform: "rotate(-18deg)", background: "linear-gradient(180deg, rgba(255,255,255,0.32), rgba(255,255,255,0))", borderRadius: 999, pointerEvents: "none" }} />
          <div style={{ position: "relative" }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: "#08122E", marginBottom: 4 }}>Connexion</div>
            <div style={{ fontSize: 13.5, color: "#1B2C5E", fontWeight: 600, marginBottom: 20 }}>Connecte-toi pour continuer</div>
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <div style={loginLabel}>Email</div>
                <input type="email" required autoComplete="email" placeholder="toi@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} style={loginInput} />
              </div>
              <div>
                <div style={loginLabel}>Mot de passe</div>
                <div style={{ position: "relative" }}>
                  <input type={showPwd ? "text" : "password"} required autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} style={{ ...loginInput, paddingRight: 46 }} />
                  <button type="button" onClick={() => setShowPwd(!showPwd)} style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", color: "#1B2C5E", padding: 6, display: "flex" }}>
                    {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                style={{ marginTop: 6, background: "rgba(255,255,255,0.12)", backgroundImage: "none", border: "2px solid rgba(30,100,255,1)", color: "#0A1F66", borderRadius: 16, padding: "15px", fontWeight: 800, fontSize: 16, letterSpacing: "0.01em",
                  boxShadow: "0 0 10px rgba(70,130,255,0.9), 0 0 24px rgba(50,110,255,0.6), inset 0 0 14px rgba(70,130,255,0.25)", opacity: submitting ? 0.6 : 1 }}
              >
                {submitting ? "Connexion..." : "Se connecter"}
              </button>
            </form>
          </div>
        </div>

        <div style={{ fontSize: 13, color: "#FFFFFF", fontWeight: 600, fontStyle: "italic", textAlign: "center", marginTop: 30, textShadow: "0 1px 8px rgba(8,18,60,0.6)", padding: "0 16px" }}>
          « Chaque séance te rapproche de la meilleure version de toi-même. »
        </div>
      </div>
    </div>
  );
}
