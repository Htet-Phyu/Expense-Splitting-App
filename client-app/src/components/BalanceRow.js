import { StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";

export default function BalanceRow({ leftTitle, leftSubtitle, amount, tone = "neutral", nested = false, style }) {
  const color = tone === "positive" ? colors.positive : tone === "negative" ? colors.negative : colors.text;
  return (
    <View style={[styles.row, nested && styles.rowNested, style]}>
      <View style={styles.left}>
        <Text style={styles.title} numberOfLines={2}>
          {leftTitle}
        </Text>
        {leftSubtitle ? (
          <Text style={styles.sub} numberOfLines={1}>
            {leftSubtitle}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.amount, { color }]}>{amount}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  rowNested: {
    backgroundColor: colors.background,
    marginBottom: spacing.sm,
    shadowOpacity: 0,
    elevation: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
  },
  left: { flex: 1, paddingRight: spacing.md },
  title: { ...typography.bodyMedium, color: colors.text },
  sub: { ...typography.small, color: colors.textMuted, marginTop: spacing.xs },
  amount: { ...typography.money, color: colors.text, minWidth: 80, textAlign: "right" },
});
