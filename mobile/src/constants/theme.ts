export const lightColors = {
  primary: "#4D2BDB",
  primaryDark: "#32189E",
  accent: "#006A82",
  background: "#F8F7FF",
  surface: "#FFFFFF",
  text: "#17142B",
  textSecondary: "#5F6074",
  border: "#DDD9EB",
  infoBackground: "#EEE9FF",
  success: "#176B42",
  warning: "#825400",
  danger: "#B42343",
  successBackground: "#E4F7EC",
  warningBackground: "#FFF3D8",
  dangerBackground: "#FFE9ED",
  neutralBackground: "#F0EFF6",
  primaryText: "#FFFFFF",
} as const;

export const darkColors = {
  primary: "#A997FF",
  primaryDark: "#C2B6FF",
  accent: "#4CEBFF",
  background: "#090B14",
  surface: "#141827",
  text: "#F4F2FF",
  textSecondary: "#B2B7CB",
  border: "#30364B",
  infoBackground: "#272141",
  success: "#76EBA7",
  warning: "#FFD166",
  danger: "#FF7C98",
  successBackground: "#143526",
  warningBackground: "#403219",
  dangerBackground: "#421F2C",
  neutralBackground: "#23283A",
  primaryText: "#10101A",
} as const;

export type ThemeColors = {
  [Color in keyof typeof lightColors]: string;
};

export const radii = {
  field: 16,
  card: 24,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const fontFamily = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semiBold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;
