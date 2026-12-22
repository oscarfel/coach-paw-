import { Edit3, RotateCcw, X, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { playBeep } from "../lib/audio";
import { classerCamerasArriere, cleControleOk, obtenirDetecteur } from "../lib/codesBarres";
import { inputStyle } from "../lib/styles";
import { C } from "../lib/theme";

export function ScannerCodeBarres({ onClose, onScan }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const trackRef = useRef(null);
  const finiRef = useRef(false);
  const confirmRef = useRef({ code: null, n: 0 });
  const [erreur, setErreur] = useState(null);
  const [pret, setPret] = useState(false);
  const [cameras, setCameras] = useState([]);
  const [cameraIdx, setCameraIdx] = useState(0);
  const [torcheDispo, setTorcheDispo] = useState(false);
  const [torche, setTorche] = useState(false);
  const [aide, setAide] = useState(false);
  const [saisie, setSaisie] = useState(false);
  const [codeSaisi, setCodeSaisi] = useState("");

  const arreterFlux = () => {
    if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    trackRef.current = null;
  };

  const terminer = (code) => {
    if (finiRef.current) return;
    finiRef.current = true;
    try { if (navigator.vibrate) navigator.vibrate(60); playBeep(); } catch { /* ignoré */ }
    arreterFlux();
    onScan(code);
  };

  // Démarrage / changement de caméra
  useEffect(() => {
    let annule = false;
    finiRef.current = false;
    setPret(false);
    setErreur(null);
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("Caméra non disponible sur ce navigateur"), { name: "NotSupported" });
        let liste = cameras;
        const base = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
        let contraintes = { ...base, facingMode: { ideal: "environment" } };
        if (liste.length > 0 && liste[cameraIdx]) contraintes = { ...base, deviceId: { exact: liste[cameraIdx].deviceId } };
        let stream = await navigator.mediaDevices.getUserMedia({ video: contraintes, audio: false });
        if (annule) { stream.getTracks().forEach((t) => t.stop()); return; }

        // Première ouverture : les noms des caméras ne sont lisibles qu'après autorisation.
        // On bascule alors sur la meilleure caméra arrière pour la mise au point de près.
        if (liste.length === 0) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          liste = classerCamerasArriere(devices);
          if (!annule) setCameras(liste);
          const actuelle = stream.getVideoTracks()[0]?.getSettings?.().deviceId;
          if (liste[0] && liste[0].deviceId && liste[0].deviceId !== actuelle) {
            stream.getTracks().forEach((t) => t.stop());
            try {
              stream = await navigator.mediaDevices.getUserMedia({ video: { ...base, deviceId: { exact: liste[0].deviceId } }, audio: false });
            } catch {
              stream = await navigator.mediaDevices.getUserMedia({ video: { ...base, facingMode: { ideal: "environment" } }, audio: false });
            }
            if (annule) { stream.getTracks().forEach((t) => t.stop()); return; }
          }
        }

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        trackRef.current = track;
        const caps = track.getCapabilities ? track.getCapabilities() : {};
        const avance = {};
        if (Array.isArray(caps.focusMode) && caps.focusMode.includes("continuous")) avance.focusMode = "continuous";
        if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes("continuous")) avance.exposureMode = "continuous";
        if (Object.keys(avance).length) { try { await track.applyConstraints({ advanced: [avance] }); } catch { /* ignoré */ } }
        setTorcheDispo(!!caps.torch);
        setTorche(false);
        if (caps.zoom && caps.zoom.max > caps.zoom.min) {
          // Caméra virtuelle iPhone : zoom 1 = ultra grand-angle, 2 = objectif principal.
          const label = (track.label || "").toLowerCase();
          const virtuelle = /triple|dual|double/.test(label);
          const cible = Math.min(caps.zoom.max, Math.max(caps.zoom.min, virtuelle ? 2 : caps.zoom.min));
          try { await track.applyConstraints({ advanced: [{ zoom: cible }] }); } catch { /* ignoré */ }
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => {});
        if (!annule) setPret(true);
      } catch (err) {
        console.error("Erreur démarrage caméra:", err);
        if (annule) return;
        const nom = err?.name || "";
        setErreur(/NotAllowed|Permission|Security/i.test(nom)
          ? "Accès à la caméra refusé. Autorise-la dans Réglages > Safari (ou l'app) > Caméra, ou saisis le code à la main."
          : "Impossible de démarrer la caméra. Saisis le code à la main.");
      }
    })();
    return () => { annule = true; arreterFlux(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraIdx]);

  // Boucle de lecture : zone centrale agrandie (lecture plus fiable), et image entière une fois sur trois
  useEffect(() => {
    if (!pret) return;
    let actif = true;
    let tour = 0;
    const aideTimer = setTimeout(() => setAide(true), 7000);
    const boucle = async () => {
      if (!actif || finiRef.current) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2 && video.videoWidth) {
        try {
          const det = await obtenirDetecteur();
          const vw = video.videoWidth, vh = video.videoHeight;
          const pleine = tour % 3 === 2;
          const sw = pleine ? vw : Math.round(vw * 0.85);
          const sh = pleine ? vh : Math.round(vh * 0.5);
          const sx = Math.round((vw - sw) / 2), sy = Math.round((vh - sh) / 2);
          const echelle = Math.min(1, 1280 / sw);
          canvas.width = Math.round(sw * echelle);
          canvas.height = Math.round(sh * echelle);
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
          const resultats = await det.detect(canvas);
          const bon = (resultats || []).map((r) => String(r.rawValue || "").trim()).find((v) => v && cleControleOk(v));
          // Confirmation : le même code lu deux fois de suite (évite une fausse lecture)
          if (bon) {
            if (confirmRef.current.code === bon) confirmRef.current.n++;
            else confirmRef.current = { code: bon, n: 1 };
            if (confirmRef.current.n >= 2) { terminer(bon); return; }
            setTimeout(boucle, 30);
            return;
          }
        } catch (err) {
          console.error("Lecture code-barres :", err?.message || err);
        }
        tour++;
      }
      if (actif) setTimeout(boucle, 90);
    };
    boucle();
    return () => { actif = false; clearTimeout(aideTimer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret]);

  const basculerTorche = async () => {
    const track = trackRef.current;
    if (!track) return;
    try { await track.applyConstraints({ advanced: [{ torch: !torche }] }); setTorche(!torche); } catch { setTorcheDispo(false); }
  };

  // Mise au point au toucher (Android) — sur iPhone, la mise au point reste automatique
  const toucherVideo = async () => {
    const track = trackRef.current;
    if (!track?.getCapabilities) return;
    const caps = track.getCapabilities();
    if (Array.isArray(caps.focusMode) && caps.focusMode.includes("single-shot")) {
      try {
        await track.applyConstraints({ advanced: [{ focusMode: "single-shot" }] });
        setTimeout(() => track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {}), 1200);
      } catch { /* ignoré */ }
    }
  };

  const validerSaisie = () => {
    const code = codeSaisi.replace(/\D/g, "");
    if (code.length < 8) { setErreur("Le code-barres fait 8 à 14 chiffres."); return; }
    terminer(code);
  };

  const btnRond = { width: 46, height: 46, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.25)", color: "#FFFFFF", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" };

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000", zIndex: 200, display: "flex", flexDirection: "column" }}>
      <style>{`@keyframes scanLigne { 0% { top: 8%; } 50% { top: 88%; } 100% { top: 8%; } }`}</style>
      <div style={{ position: "relative", flex: 1, overflow: "hidden" }} onClick={toucherVideo}>
        <video ref={videoRef} playsInline muted autoPlay style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
        <canvas ref={canvasRef} style={{ display: "none" }} />

        {/* Cadre de visée */}
        {!erreur && (
          <div style={{ position: "absolute", left: "50%", top: "50%", width: "84%", maxWidth: 380, aspectRatio: "1.7 / 1", transform: "translate(-50%,-50%)", borderRadius: 22, boxShadow: "0 0 0 9999px rgba(0,0,0,0.5)", border: "2px solid rgba(140,190,255,0.95)", pointerEvents: "none" }}>
            <div style={{ position: "absolute", left: "6%", right: "6%", height: 2, background: "#FF5D6C", boxShadow: "0 0 12px #FF5D6C", animation: "scanLigne 2.2s ease-in-out infinite" }} />
          </div>
        )}

        {/* Haut : titre + fermer */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, padding: "max(18px, env(safe-area-inset-top)) 16px 10px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "linear-gradient(180deg, rgba(0,0,0,0.6), rgba(0,0,0,0))" }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: "#FFFFFF" }}>Scanner un code-barres</div>
          <button onClick={(e) => { e.stopPropagation(); arreterFlux(); onClose(); }} style={btnRond}><X size={22} /></button>
        </div>

        {/* Consignes */}
        {!erreur && (
          <div style={{ position: "absolute", left: 16, right: 16, top: "calc(50% + min(42vw, 115px))", textAlign: "center", color: "#FFFFFF", fontSize: 13.5, fontWeight: 600, textShadow: "0 1px 6px rgba(0,0,0,0.8)", pointerEvents: "none" }}>
            {!pret ? "Ouverture de la caméra…" : aide
              ? "Recule un peu le téléphone, mets le code à plat dans le cadre ou allume la lampe. Sinon, saisis le code à la main."
              : "Place le code-barres dans le cadre — la lecture est automatique"}
          </div>
        )}

        {erreur && (
          <div style={{ position: "absolute", left: 20, right: 20, top: "38%", textAlign: "center", color: "#FFB0B8", fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>{erreur}</div>
        )}

        {/* Bas : saisie manuelle + lampe / caméra */}
        {!saisie && (
          <div style={{ position: "absolute", left: 0, right: 0, bottom: "max(22px, env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }} onClick={(e) => e.stopPropagation()}>
            <button onClick={() => { setErreur(null); setSaisie(true); }} style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 22px", borderRadius: 999, background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.32)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", boxShadow: "0 8px 24px rgba(0,0,0,0.35)", color: "#FFFFFF", fontSize: 15, fontWeight: 700, letterSpacing: "0.01em" }}>
              <Edit3 size={17} /> Saisir le code à la main
            </button>
            {pret && !erreur && (torcheDispo || cameras.length > 1) && (
              <div style={{ display: "flex", gap: 14 }}>
                {torcheDispo && (
                  <button onClick={basculerTorche} style={{ ...btnRond, width: 54, height: 54, background: torche ? "#F5C542" : btnRond.background, color: torche ? "#1A1200" : "#FFFFFF", boxShadow: torche ? "0 0 18px rgba(245,197,66,0.7)" : "none" }}><Zap size={22} /></button>
                )}
                {cameras.length > 1 && (
                  <button onClick={() => setCameraIdx((i) => (i + 1) % cameras.length)} style={{ ...btnRond, width: 54, height: 54 }}><RotateCcw size={20} /></button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Saisie manuelle : panneau vitré */}
        {saisie && (
          <div onClick={(e) => e.stopPropagation()} style={{ position: "absolute", left: 14, right: 14, bottom: "max(18px, env(safe-area-inset-bottom))", padding: 18, borderRadius: 24, background: "rgba(12,18,44,0.82)", border: "1.5px solid rgba(140,190,255,0.75)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", boxShadow: "0 0 26px rgba(76,125,240,0.45), 0 12px 32px rgba(0,0,0,0.5)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: "#FFFFFF" }}>Saisir le code-barres</div>
              <button onClick={() => { setSaisie(false); setCodeSaisi(""); }} style={{ background: "transparent", border: "none", color: "#B9C4E0", padding: 4, display: "flex" }}><X size={20} /></button>
            </div>
            <div style={{ fontSize: 13, color: "#B9C4E0", marginBottom: 12 }}>Tape les chiffres écrits sous les barres.</div>
            <input autoFocus inputMode="numeric" value={codeSaisi} onChange={(e) => setCodeSaisi(e.target.value.replace(/\D/g, "").slice(0, 14))} onKeyDown={(e) => { if (e.key === "Enter") validerSaisie(); }} placeholder="3 017620 422003"
              style={{ ...inputStyle, fontSize: 22, fontWeight: 700, letterSpacing: "0.12em", textAlign: "center", padding: "14px", background: "rgba(255,255,255,0.08)" }} />
            <button onClick={validerSaisie} style={{ width: "100%", marginTop: 12, background: C.blue, backgroundImage: "linear-gradient(135deg,#5B8CFF,#2F5BD0)", boxShadow: "0 6px 20px rgba(59,111,224,0.5)", border: "none", color: "#FFF", borderRadius: 14, padding: "14px", fontSize: 15, fontWeight: 800 }}>Rechercher le produit</button>
          </div>
        )}
      </div>
    </div>
  );
}
