import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme/theme";

export default function SummaryCard({ label, value, valueColor, sublabel }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, valueColor && { color: valueColor }]}>{value}</Text>
      {sublabel ? <Text style={styles.sublabel}>{sublabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: "30%",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#D1D5DB",
  },
  label: { fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: spacing.sm },
  value: { fontSize: 18, fontWeight: "700", color: colors.text },
  sublabel: { fontSize: 12, fontWeight: "400", color: colors.textMuted, marginTop: spacing.sm },
});
