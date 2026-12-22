import React from "react";
import { C, FONT_BODY, FONT_DISPLAY } from "../lib/theme";
import { useDefilement } from "../lib/animations";

export const FontImports = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
    html, body {
      touch-action: pan-y;
      overscroll-behavior: none;
      -webkit-text-size-adjust: 100%;
      text-size-adjust: 100%;
      height: 100%;
      overflow-x: hidden;
      -webkit-user-select: none !important;
      user-select: none !important;
      -webkit-touch-callout: none !important;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      min-width: 0;
      touch-action: manipulation;
      -webkit-touch-callout: none !important;
      -webkit-user-select: none !important;
      user-select: none !important;
    }
    input, textarea {
      -webkit-user-select: text !important;
      user-select: text !important;
      -webkit-touch-callout: default !important;
    }
    ::-webkit-scrollbar { width: 0px; height: 0px; }
    input, select, textarea { font-family: ${FONT_BODY}; outline: none; }
    select {
      -webkit-appearance: none;
      -moz-appearance: none;
      appearance: none;
      background-color: ${C.surface};
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%235E7A85'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 12px center;
      padding-right: 30px !important;
    }
    input[type=number]::-webkit-outer-spin-button,
    input[type=number]::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    input[type=number] { -moz-appearance: textfield; }
    input[type=range] { -webkit-appearance: none; background: transparent; }
    input[type=range]::-webkit-slider-runnable-track { height: 8px; border-radius: 999px; background: linear-gradient(90deg, #4C7DF0 var(--fill, 50%), rgba(255,255,255,0.12) var(--fill, 50%)); }
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; margin-top: -6px; width: 20px; height: 20px; border-radius: 50%; background: #FFFFFF; border: 4px solid #4C7DF0; box-shadow: 0 2px 8px rgba(0,0,0,0.4); }
    /* Champs de saisie : même look partout (fond translucide, coins arrondis, halo bleu au focus) */
    input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select {
      border-radius: 14px !important;
      background-color: rgba(255,255,255,0.05) !important;
      border-color: rgba(255,255,255,0.12) !important;
      transition: border-color .15s ease, box-shadow .15s ease;
    }
    input:not([type=range]):focus, textarea:focus, select:focus {
      border-color: rgba(76,125,240,0.9) !important;
      box-shadow: 0 0 0 3px rgba(76,125,240,0.2);
    }
    input::placeholder, textarea::placeholder { color: rgba(185,196,224,0.55); }
    /* Boutons principaux bleus : texte blanc (comme le visuel) au lieu du texte sombre */
    button[style*="background: rgb(59, 111, 224)"] { box-shadow: 0 4px 14px rgba(59,111,224,0.3) !important; font-weight: 800; }
    button[style*="rgb(6, 23, 31)"][style*="background: rgb(59, 111, 224)"],
    button[style*="rgb(2, 7, 26)"][style*="background: rgb(59, 111, 224)"] { color: #FFFFFF !important; }
    button { font-family: ${FONT_BODY}; cursor: pointer; }
    html, body, #root { font-family: ${FONT_BODY}; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; font-feature-settings: 'cv11', 'ss03'; }
    /* Approche serrée typique du visuel (Inter, -0.01em partout) ; les libellés en capitales
       gardent leur espacement large défini au cas par cas (letterSpacing inline prioritaire). */
    *, *::before, *::after { letter-spacing: -0.011em; }
    /* Gros textes (titres, chiffres clés) : approche plus serrée, comme les titres du visuel */
    [style*="font-size: 18px"],[style*="font-size: 19px"],[style*="font-size: 20px"],[style*="font-size: 21px"],[style*="font-size: 22px"],[style*="font-size: 23px"],[style*="font-size: 24px"],[style*="font-size: 25px"],[style*="font-size: 26px"],[style*="font-size: 27px"],[style*="font-size: 28px"],[style*="font-size: 29px"],[style*="font-size: 30px"],[style*="font-size: 31px"],[style*="font-size: 32px"],[style*="font-size: 33px"],[style*="font-size: 34px"],[style*="font-size: 35px"],[style*="font-size: 36px"],[style*="font-size: 37px"],[style*="font-size: 38px"],[style*="font-size: 39px"],[style*="font-size: 40px"],[style*="font-size: 41px"],[style*="font-size: 42px"],[style*="font-size: 43px"],[style*="font-size: 44px"],[style*="font-size: 45px"],[style*="font-size: 46px"],[style*="font-size: 47px"],[style*="font-size: 48px"],[style*="font-size: 49px"],[style*="font-size: 50px"],[style*="font-size: 51px"],[style*="font-size: 52px"],[style*="font-size: 53px"],[style*="font-size: 54px"],[style*="font-size: 55px"],[style*="font-size: 56px"],[style*="font-size: 57px"],[style*="font-size: 58px"],[style*="font-size: 59px"],[style*="font-size: 60px"],[style*="font-size: 61px"],[style*="font-size: 62px"],[style*="font-size: 63px"],[style*="font-size: 64px"],[style*="font-size: 65px"],[style*="font-size: 66px"],[style*="font-size: 67px"],[style*="font-size: 68px"],[style*="font-size: 69px"],[style*="font-size: 70px"],[style*="font-size: 71px"],[style*="font-size: 72px"] { letter-spacing: -0.028em !important; }
    @keyframes pulseGlow { 0%,100% { opacity:.55; } 50% { opacity:1; } }
    @keyframes slideUp { from { transform: translateY(12px); opacity:0; } to { transform: translateY(0); opacity:1; } }
    @keyframes slideInLeft { from { transform: translateX(-100%); } to { transform: translateX(0); } }
    @keyframes fondIn { from { opacity:0; } to { opacity:1; } }
    @keyframes feuilleMonte { from { transform: translateY(100%); } to { transform: translateY(0); } }
    @keyframes supersetIn { 0% { transform: scale(.94); opacity:.4; box-shadow: 0 0 0 rgba(167,139,250,0); } 55% { transform: scale(1.02); opacity:1; box-shadow: 0 0 34px rgba(167,139,250,.65); } 100% { transform: scale(1); } }
    @keyframes supersetLueur { 0%,100% { box-shadow: 0 0 14px rgba(167,139,250,.28); } 50% { box-shadow: 0 0 24px rgba(167,139,250,.5); } }
    @keyframes boutonPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.03); } }
    @keyframes carteIn { from { opacity:0; transform: translateY(8px); } to { opacity:1; transform:none; } }
    /* ---------- Mouvements (effet premium) ---------- */
    @keyframes ongletIn { from { opacity:0; transform: translateY(10px); } }
    @keyframes modalPop { from { opacity:0; transform: translateY(16px) scale(.97); } }
    @keyframes barreIn { from { width: 0; } }
    /* Changement d'onglet / d'écran : le contenu arrive en fondu en remontant légèrement */
    .cw-onglet { animation: ongletIn .34s cubic-bezier(.2,.8,.2,1) backwards; }
    /* Contour des cartes : liseré en dégradé (plus clair en haut à gauche, comme une lumière
       qui accroche le bord, puis une pointe de bleu en bas à droite). Dessiné par-dessus la
       bordure, sans capter les clics. */
    [data-carte]::before {
      content: ""; position: absolute; inset: -1px; border-radius: inherit; padding: 1px; pointer-events: none;
      background: linear-gradient(160deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.07) 28%, rgba(255,255,255,0.025) 60%, rgba(130,160,255,0.2) 100%);
      -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
      -webkit-mask-composite: xor; mask-composite: exclude;
    }
    /* Cartes : apparition en cascade (les 6 premières d'un même bloc, décalées) */
    [data-carte] { animation: carteIn .45s cubic-bezier(.2,.8,.2,1) backwards; }
    [data-carte]:nth-child(2) { animation-delay: .04s; }
    [data-carte]:nth-child(3) { animation-delay: .08s; }
    [data-carte]:nth-child(4) { animation-delay: .12s; }
    [data-carte]:nth-child(5) { animation-delay: .16s; }
    [data-carte]:nth-child(n+6) { animation-delay: .2s; }
    /* Fenêtres (fond noir plein écran) : fond en fondu, fenêtre qui monte avec un petit rebond.
       Ne s'applique pas à celles qui ont déjà leur propre animation (style en ligne prioritaire). */
    div[style*="position: fixed"][style*="inset: 0px"][style*="rgba(0, 0, 0"] { animation: fondIn .2s ease backwards; }
    div[style*="position: fixed"][style*="inset: 0px"][style*="rgba(0, 0, 0"] > div { animation: modalPop .32s cubic-bezier(.2,.9,.3,1.06) backwards; }
    /* Fenêtres et listes qui défilent : seulement de haut en bas, jamais sur le côté, et sans
       effet élastique (iPhone). Les rangées qui défilent exprès sur le côté (overflow-x) ne
       sont pas concernées. */
    [style*="overflow-y: auto"], [style*="overflow: hidden auto"] {
      overflow-x: hidden !important; overscroll-behavior: none !important; touch-action: pan-y !important;
    }
    [style*="position: fixed"][style*="inset: 0px"] { overscroll-behavior: none; touch-action: pan-y; }
    /* Le liseré dépasse de 1px : dans une carte qui défile, il créait un défilement sur le côté
       (et restait collé au contenu). Ces cartes gardent leur bordure normale. */
    [data-carte][style*="overflow-y: auto"]::before, [data-carte][style*="overflow: hidden auto"]::before { content: none; }
    /* Glisser pour supprimer : la poubelle frétille quand on peut relâcher */
    @keyframes poubelleIn { 0% { transform: rotate(0) scale(.8); } 30% { transform: rotate(-16deg) scale(1.2); } 60% { transform: rotate(12deg) scale(1.1); } 80% { transform: rotate(-6deg); } 100% { transform: none; } }
    .cw-poubelle { animation: poubelleIn .42s ease-out; }
    /* Barres de progression : se remplissent à l'affichage */
    .cw-barre { animation: barreIn .9s cubic-bezier(.2,.8,.2,1) backwards; }
    /* Anneaux de progression : se remplissent à l'affichage (--circ = circonférence) */
    @keyframes anneauIn { from { stroke-dashoffset: var(--circ); } }
    .cw-anneau { animation: anneauIn 1s cubic-bezier(.2,.8,.2,1) .1s backwards; }
    /* Fin de séance : confettis qui tombent, icône qui surgit */
    @keyframes confettiTombe { 0% { transform: translate3d(0,0,0) rotate(0); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate3d(var(--derive),105vh,0) rotate(var(--tours)); opacity: 0; } }
    .cw-confetti { position: absolute; top: -20px; border-radius: 2px; animation: confettiTombe 2.2s cubic-bezier(.3,.2,.7,1) both; }
    @keyframes surgit { 0% { transform: scale(.4); opacity: 0; } 60% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); } }
    .cw-surgit { animation: surgit .55s cubic-bezier(.2,.8,.2,1) backwards; }
    @media (prefers-reduced-motion: reduce) { .cw-surgit { animation: none; } }
    /* Retour au toucher : le bouton ou la carte cliquable s'enfonce légèrement */
    button { transition: transform .14s ease; }
    button:not(:disabled):active { transform: scale(.96); }
    [data-carte][data-cliquable] { transition: transform .16s ease; }
    [data-carte][data-cliquable]:active { transform: scale(.98); }
    /* Chargement : formes grises qui scintillent à la place du contenu */
    @keyframes scintille { from { background-position: 200% 0; } to { background-position: -200% 0; } }
    .cw-squelette { background: linear-gradient(90deg, rgba(255,255,255,0.045) 25%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0.045) 75%); background-size: 200% 100%; animation: scintille 1.5s linear infinite; border-radius: 16px; }
    /* Réglage « Réduire les animations » du téléphone : on coupe tout */
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: .01ms !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
    }
  `}</style>
);

// Effet d'enfoncement seulement pour une carte qui fait vraiment quelque chose au clic.
// Les fenêtres (modales) ont un onClick qui sert juste à ne pas se fermer
// (e.stopPropagation()) : elles ne doivent pas bouger quand on touche une zone vide.
const estCarteCliquable = (onClick) => typeof onClick === "function" && !String(onClick).includes("stopPropagation");

export const Card = React.forwardRef(({ children, style, ...rest }, ref) => (
  <div
    ref={ref}
    data-carte=""
    data-cliquable={estCarteCliquable(rest.onClick) ? "" : undefined}
    style={{
      position: "relative",
      background: `linear-gradient(180deg, rgba(255,255,255,0.045) 0%, rgba(255,255,255,0) 55%), ${C.card}`,
      border: "1px solid rgba(150,175,255,0.08)",
      borderRadius: 20,
      padding: 16,
      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.07), 0 10px 28px rgba(0,0,0,0.35)",
      ...style,
    }}
    {...rest}
  >
    {children}
  </div>
));

export const IconBadge = ({ icon: Icon, color = "#9DB8FF", size = 36, iconSize = 18 }) => (
  <div style={{ width: size, height: size, borderRadius: Math.round(size * 0.34), flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: `${color}14`, border: `1px solid ${color}33` }}>
    <Icon size={iconSize} color={color} />
  </div>
);

export const SectionHead = ({ icon, title, count, color = "#9DB8FF", action }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
    <IconBadge icon={icon} color={color} size={34} iconSize={17} />
    <div style={{ flex: 1, fontSize: 16, fontWeight: 800, color: C.text, textAlign: "left" }}>{title}</div>
    {count != null && <span style={{ fontSize: 12.5, fontWeight: 800, color: color, background: `${color}22`, border: `1px solid ${color}55`, borderRadius: 999, padding: "3px 10px" }}>{count}</span>}
    {action}
  </div>
);

export const AvatarInitiales = ({ prenom, nom, photo, size = 40, ring = "#4C7DF0" }) => (
  <div style={{ width: size, height: size, borderRadius: "50%", flexShrink: 0, background: photo ? `url(${photo}) center/cover` : "linear-gradient(135deg, #4C7DF0, #2B3F8F)", border: `2px solid ${ring}`, display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF", fontWeight: 800, fontSize: Math.round(size * 0.38) }}>
    {!photo && `${(prenom || "?").charAt(0)}${(nom || "").charAt(0)}`.toUpperCase()}
  </div>
);

export const SectionLabel = ({ children, icon: Icon, onBg }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
    {Icon && <Icon size={14} color={C.blue} />}
    <span
      style={{
        fontFamily: FONT_DISPLAY,
        fontSize: 13,
        fontWeight: 600,
        letterSpacing: 0,
        textTransform: "none",
        color: onBg ? C.textOnBgMuted : C.textMuted,
      }}
    >
      {children}
    </span>
  </div>
);

export const ProgressBar = ({ value, max, color = C.blue, height = 8, bg = C.cardBorder }) => {
  const pct = Math.min(100, Math.max(0, (value / max) * 100 || 0));
  return (
    <div style={{ width: "100%", height, borderRadius: height, background: bg, overflow: "hidden" }}>
      <div
        className="cw-barre"
        style={{
          width: `${pct}%`,
          height: "100%",
          borderRadius: height,
          background: `linear-gradient(90deg, ${color}99, ${color})`,
          transition: "width .4s ease",
        }}
      />
    </div>
  );
};

export const PillButton = ({ children, onClick, active, color = C.blue, style, disabled, onBg }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    style={{
      padding: "8px 14px",
      borderRadius: 999,
      border: `2px solid ${active ? C.blue : C.cardBorderLight}`,
      background: active ? C.blue : "transparent",
      color: active ? "#FFFFFF" : (onBg ? C.textOnBgMuted : C.textMuted),
      fontSize: 13,
      fontWeight: 700,
      opacity: disabled ? 0.4 : 1,
      transition: "all .15s ease",
      boxShadow: active ? "0 4px 12px rgba(59,111,224,0.3)" : "none",
      ...style,
    }}
  >
    {children}
  </button>
);

export const Field = ({ label, children }) => (
  <div>
    <div style={{ fontFamily: FONT_DISPLAY, fontSize: 12.5, color: C.textMuted, marginBottom: 6, fontWeight: 700, letterSpacing: 0, textTransform: "none", textAlign: "left" }}>{label}</div>
    {children}
  </div>
);

// Chargement : un bloc gris qui scintille (à la place d'un texte « Chargement... »).
export const SqueletteBloc = ({ hauteur = 16, largeur = "100%", rayon = 16, style }) => (
  <div className="cw-squelette" style={{ height: hauteur, width: largeur, borderRadius: rayon, ...style }} />
);

// Chargement d'une liste : quelques cartes grises.
export const SqueletteListe = ({ lignes = 3, hauteur = 72 }) => (
  <div role="status" aria-label="Chargement" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    {Array.from({ length: lignes }, (_, i) => <SqueletteBloc key={i} hauteur={hauteur} rayon={20} style={{ opacity: 1 - i * 0.18 }} />)}
  </div>
);

// Chargement d'un écran entier (ouverture de l'app) : titre, grandes cartes, liste.
export const SqueletteEcran = () => (
  <div role="status" aria-label="Chargement" style={{ width: "100%", maxWidth: 440, padding: "24px 16px", display: "flex", flexDirection: "column", gap: 14 }}>
    <SqueletteBloc hauteur={44} largeur={44} rayon={14} />
    <SqueletteBloc hauteur={30} largeur="55%" rayon={10} style={{ alignSelf: "center" }} />
    <SqueletteBloc hauteur={110} rayon={20} />
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
      <SqueletteBloc hauteur={140} rayon={20} />
      <SqueletteBloc hauteur={140} rayon={20} />
    </div>
    <SqueletteBloc hauteur={120} rayon={20} />
  </div>
);

// Bandeau fin et flouté qui apparaît en haut quand on descend dans la page, avec le titre
// de l'écran. Ne capte pas les clics et reste sous les fenêtres et le menu.
export const EnTeteDefilement = ({ titre }) => {
  const visible = useDefilement(90);
  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 30, pointerEvents: "none",
        display: "flex", justifyContent: "center", paddingTop: "env(safe-area-inset-top, 0px)",
        background: "rgba(8,11,26,0.72)", backdropFilter: "blur(16px) saturate(140%)", WebkitBackdropFilter: "blur(16px) saturate(140%)",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
        transform: visible ? "none" : "translateY(-100%)", opacity: visible ? 1 : 0,
        transition: "transform .28s cubic-bezier(.2,.8,.2,1), opacity .2s ease",
      }}
    >
      <div style={{ height: 46, display: "flex", alignItems: "center", fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 800, color: C.text, maxWidth: 440, padding: "0 60px", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
        {titre}
      </div>
    </div>
  );
};

// Écran vide : icône dans un carré teinté + message (+ précision facultative).
export const EtatVide = ({ icone: Icone, texte, sousTexte, couleur = "#8CBEFF" }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 10, padding: "14px 8px" }}>
    {Icone && (
      <div style={{ width: 48, height: 48, borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", background: `${couleur}14`, border: `1px solid ${couleur}30` }}>
        <Icone size={22} color={couleur} />
      </div>
    )}
    <div style={{ fontSize: 14.5, fontWeight: 700, color: C.text, whiteSpace: "pre-line", lineHeight: 1.4 }}>{texte}</div>
    {sousTexte && <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.45 }}>{sousTexte}</div>}
  </div>
);
