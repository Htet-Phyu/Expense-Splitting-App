import { StyleSheet } from "react-native";
import { colors, radius, spacing } from "../theme/theme";

export const screenStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.section },
  error: {
    color: colors.error,
    backgroundColor: "#FEF2F2",
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
    fontSize: 13,
    lineHeight: 18,
  },
});
