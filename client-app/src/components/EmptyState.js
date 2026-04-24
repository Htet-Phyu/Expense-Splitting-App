import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "../theme/theme";

export default function EmptyState({ icon, title, subtitle, compact }) {
  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
    minHeight: 200,
  },
  wrapCompact: { minHeight: 0, paddingVertical: spacing.xl },
  iconSlot: { marginBottom: spacing.md },
  title: { fontSize: 18, fontWeight: "700", color: colors.text, textAlign: "center" },
  subtitle: {
    fontSize: 14,
    fontWeight: "400",
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.md,
    lineHeight: 21,
    maxWidth: 300,
  },
});
