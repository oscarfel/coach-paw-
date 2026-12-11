import { C, FONT_BODY } from "./theme";

export const appShellStyle = {
  minHeight: "100vh",
  width: "100%",
  background: `radial-gradient(circle at 50% 0%, ${C.bgGradA} 0%, ${C.bgGradB} 60%)`,
  fontFamily: FONT_BODY,
  color: C.text,
  display: "flex",
  justifyContent: "center",
};

export const loadingScreenStyle = {
  minHeight: "100vh",
  background: C.bg,
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  color: C.textMuted,
  fontFamily: FONT_BODY,
};
