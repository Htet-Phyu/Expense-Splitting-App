import { StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme/theme";

/**
 * Refined text input with label and optional icon.
 * @param {{ label?: string, icon?: React.ReactNode, style?: any, ...textInputProps }}
 */
export default function InputField({ label, icon, style, ...props }) {
  return (
    <View style={styles.wrap}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.inputContainer}>
        {icon && <View style={styles.iconSlot}>{icon}</View>}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[styles.input, icon && styles.inputWithIcon, style]}
          {...props}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { fontSize: 12, fontWeight: "600", color: colors.textSecondary, paddingHorizontal: spacing.sm },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  iconSlot: { marginRight: spacing.sm },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: "400",
    color: colors.text,
    paddingVertical: spacing.md,
    minHeight: 44,
  },
  inputWithIcon: {
    paddingVertical: spacing.md,
  },
});
