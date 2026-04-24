/**
 * Splitwise-inspired theme: teal primary, soft surfaces, clear money colors.
 */
export const colors = {
  primary: "#2BB191",
  primaryDark: "#229A7A",
  primaryMuted: "#E8F7F3",
  background: "#F7F8FA",
  surface: "#FFFFFF",
  text: "#1C1C1E",
  textSecondary: "#6B7280",
  textMuted: "#9CA3AF",
  border: "#E5E7EB",
  shadow: "rgba(0,0,0,0.06)",
  positive: "#2BB191",
  negative: "#E85D4C",
  warning: "#F59E0B",
  error: "#DC2626",
  overlay: "rgba(0,0,0,0.4)",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  section: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
};

export const typography = {
  hero: { fontSize: 28, fontWeight: "700", letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: "700", letterSpacing: -0.3 },
  sectionTitle: { fontSize: 20, fontWeight: "700", letterSpacing: -0.2 },
  subtitle: { fontSize: 17, fontWeight: "600" },
  body: { fontSize: 16, fontWeight: "400" },
  bodyMedium: { fontSize: 16, fontWeight: "500" },
  caption: { fontSize: 13, fontWeight: "500" },
  small: { fontSize: 12, fontWeight: "400" },
  money: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
};

export const shadows = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  fab: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 8,
  },
};
