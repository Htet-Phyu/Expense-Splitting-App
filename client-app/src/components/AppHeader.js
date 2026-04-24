import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "../theme/theme";

export default function AppHeader({ title, rightAction, leftAction, subtitle }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={[styles.leftSlot, !leftAction && styles.slotCollapsed]}>{leftAction}</View>
        <View style={styles.textBlock}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={[styles.rightSlot, !rightAction && styles.slotCollapsed, !!rightAction && styles.rightSlotWide]}>
          {rightAction}
        </View>
      </View>
    </View>
  );
}

export function HeaderIconButton({ onPress, children, accessibilityLabel }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "flex-start", minHeight: 48 },
  leftSlot: { width: 44, alignItems: "flex-start", justifyContent: "center", minHeight: 44 },
  rightSlot: { minWidth: 44, alignItems: "flex-end", justifyContent: "center", minHeight: 44 },
  rightSlotWide: { minWidth: 100, maxWidth: 140 },
  slotCollapsed: { width: 0, minWidth: 0, overflow: "hidden", opacity: 0 },
  textBlock: { flex: 1, paddingHorizontal: spacing.sm },
  title: { ...typography.title, fontSize: 22, fontWeight: "700", color: colors.text },
  subtitle: { ...typography.small, fontSize: 13, color: colors.textMuted, marginTop: spacing.xs },
  iconBtn: { padding: spacing.sm },
});
