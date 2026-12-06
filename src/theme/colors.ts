export const lightColors = {
  background: "#F6F1E7",
  surface: "#FBF8F1",
  surfaceAlt: "#EDE6D8",
  border: "#DDD4C2",
  text: "#231F1A",
  textMuted: "#7A7164",
  primary: "#6D3BC9",
  onPrimary: "#FBF8F1",
  accent: "#E8B84A",
  danger: "#C8453B",
  glass: "rgba(251, 248, 241, 0.45)",
  glassBorder: "rgba(35, 31, 26, 0.10)",
  glassActive: "rgba(109, 59, 201, 0.14)",
  menuScrim: "rgba(246, 241, 231, 0.84)",
  menuScrimGradient:
    "linear-gradient(to bottom, rgba(246, 241, 231, 0.78) 0%, rgba(246, 241, 231, 0.90) 56%, rgba(196, 170, 248, 0.84) 78%, rgba(145, 100, 236, 0.92) 91%, rgba(109, 59, 201, 0.98) 100%)",
};

export type ThemeColors = typeof lightColors;

export const darkColors: ThemeColors = {
  background: "#151215",
  surface: "#1E1A1E",
  surfaceAlt: "#2A252B",
  border: "#3A343B",
  text: "#F2EDE3",
  textMuted: "#A59D90",
  primary: "#A074F5",
  onPrimary: "#1A0F33",
  accent: "#F0C660",
  danger: "#EE7066",
  glass: "rgba(30, 26, 30, 0.45)",
  glassBorder: "rgba(255, 255, 255, 0.14)",
  glassActive: "rgba(160, 116, 245, 0.22)",
  menuScrim: "rgba(14, 11, 16, 0.82)",
  menuScrimGradient:
    "linear-gradient(to bottom, rgba(16, 13, 18, 0.76) 0%, rgba(21, 18, 21, 0.86) 58%, rgba(76, 46, 132, 0.72) 84%, rgba(109, 59, 201, 0.88) 100%)",
};