export const colors = {
  primary: "#0f766e",
  primary60: "#0b5f59",
  accent: "#f59e0b",
  bg: "#f4f7fb",
  text: "#0f172a",
  muted: "#4b5563",
  border: "#e2e8f0",
  surface: "#ffffff",
  surfaceSoft: "#f8fafc",
  surfaceStrong: "#f1f5f9",
  success: "#10b981",
  danger: "#ef4444",
  warning: "#f59e0b",
  info: "#0e7490"
} as const;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 28
} as const;

export const typography = {
  body: "Manrope_400Regular",
  bodyMedium: "Manrope_500Medium",
  bodySemiBold: "Manrope_600SemiBold",
  display: "SpaceGrotesk_600SemiBold",
  displayBold: "SpaceGrotesk_700Bold"
} as const;

export const shadow = {
  sm: {
    shadowColor: "#0f172a",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3
  },
  md: {
    shadowColor: "#0f172a",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6
  }
} as const;

export const theme = {
  colors,
  spacing,
  radius,
  typography,
  shadow
};
