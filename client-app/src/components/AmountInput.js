import { StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radius, spacing } from "../theme/theme";

/**
 * Specialized input for monetary amounts with currency symbol.
 * @param {{ label?: string, value: string, onChangeText: (text: string) => void, style?: any, ...textInputProps }}
 */
export default function AmountInput({ label, value, onChangeText, style, ...props }) {
  return (
    <View style={styles.wrap}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.container}>
        <Text style={styles.currencySymbol}>$</Text>
        <TextInput
          style={[styles.input, style]}
          value={value}
          onChangeText={onChangeText}
          placeholder="0.00"
          placeholderTextColor={colors.textMuted}
          keyboardType="decimal-pad"
          maxLength={12}
          {...props}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { fontSize: 12, fontWeight: "600", color: colors.textSecondary, paddingHorizontal: spacing.sm },
  container: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.primaryDark,
    marginRight: spacing.sm,
    fontVariant: ["tabular-nums"],
  },
  input: {
    flex: 1,
    fontSize: 32,
    fontWeight: "700",
    color: colors.text,
    paddingVertical: spacing.md,
    minHeight: 50,
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
});
