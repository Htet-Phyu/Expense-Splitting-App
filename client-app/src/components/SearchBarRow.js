import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../theme/theme";

export default function SearchBarRow({
  value,
  onChangeText,
  placeholder,
  onFilterPress,
  filterActive = false,
  filterAccessibilityLabel = "Open filters",
  style,
}) {
  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.field}>
        <Ionicons name="search-outline" size={20} color={colors.textMuted} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {!!value ? (
          <Pressable onPress={() => onChangeText?.("")} hitSlop={8} style={styles.clearBtn}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {onFilterPress ? (
        <Pressable
          onPress={onFilterPress}
          style={[styles.filterBtn, filterActive && styles.filterBtnActive]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={filterAccessibilityLabel}
        >
          <Ionicons
            name="options-outline"
            size={19}
            color={filterActive ? colors.primary : colors.textSecondary}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  field: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: "400",
    color: colors.text,
    paddingVertical: spacing.xs,
    minHeight: 44,
  },
  clearBtn: { paddingHorizontal: 4, paddingVertical: 4 },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  filterBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
  },
});
