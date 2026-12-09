export const lightColors = {
  primary: "#2F6BFF",
  primaryDark: "#1B3FD6",
  accent: "#22D3EE",
  accentText: "#006A82",
  background: "#F5F7FB",
  surface: "#FFFFFF",
  text: "#0B1220",
  textSecondary: "#64748B",
  border: "#E2E8F0",
  infoBackground: "#EAF1FF",
  success: "#22C55E",
  successText: "#166534",
  warning: "#F59E0B",
  warningText: "#854D0E",
  danger: "#EF4444",
  dangerText: "#B42318",
  successBackground: "#DCFCE7",
  warningBackground: "#FEF3C7",
  dangerBackground: "#FEE2E2",
  neutralBackground: "#F1F5F9",
  primaryText: "#FFFFFF",
} as const;

export const darkColors = {
  primary: "#5B8CFF",
  primaryDark: "#9BB9FF",
  accent: "#22D3EE",
  accentText: "#22D3EE",
  background: "#071426",
  surface: "#102039",
  text: "#F3F7FF",
  textSecondary: "#A7B7CC",
  border: "#263B57",
  infoBackground: "#142D4A",
  success: "#4ADE80",
  successText: "#4ADE80",
  warning: "#FBBF24",
  warningText: "#FBBF24",
  danger: "#FB7185",
  dangerText: "#FB7185",
  successBackground: "#123A2A",
  warningBackground: "#3D3013",
  dangerBackground: "#431C2A",
  neutralBackground: "#192B43",
  primaryText: "#071426",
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
