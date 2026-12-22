// Palette "séance" premium (fond bleu nuit profond, cartes ardoise, accents bleu/jaune) —
// alignée sur la charte des visuels marketing (fond sombre, gros titres très gras, badges
// arrondis, checks bleus, accent jaune pour les moments clés type "surcharge progressive").
export const C = {
  bg: "#080B1A",
  bgGradA: "#0C1330",
  bgGradB: "#050710",
  surface: "#131A33",
  card: "#161D3D",
  cardBorder: "rgba(90,130,255,0.22)",
  cardBorderLight: "rgba(120,150,255,0.4)",
  text: "#FFFFFF",
  textOnBg: "#FFFFFF",
  textOnBgMuted: "#9AA6C7",
  textMuted: "#B9C4E0",
  textDim: "#7C88AD",
  blue: "#3B6FE0",
  blueSoft: "rgba(59,111,224,0.18)",
  blueBorder: "rgba(59,111,224,0.5)",
  amber: "#F5B833",
  amberSoft: "rgba(245,184,51,0.18)",
  green: "#3AD6A0",
  greenSoft: "rgba(58,214,160,0.16)",
  red: "#FF5D6C",
  redSoft: "rgba(255,93,108,0.16)",
};

// Police du visuel de référence : Inter (formes, chiffres proportionnels, titres gras à
// approche serrée). Un seul jeu de police pour tout : titres, texte et chiffres.
export const FONT_SANS = "'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', system-ui, sans-serif";

export const FONT_DISPLAY = FONT_SANS;

export const FONT_BODY = FONT_SANS;

// Les chiffres (poids, reps, kcal) utilisent la même police que le reste, comme sur le visuel.
export const FONT_MONO = FONT_SANS;
