import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";

function initials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

/**
 * @param {{ name: string, connectionStatus?: string, amountLabel?: string, amountValue?: string, amountTone?: 'positive'|'negative'|'neutral', onPress?: () => void }}
 */
export default function FriendListItem({
  name,
  connectionStatus,
  amountLabel,
  amountValue,
  amountTone = "neutral",
  onPress,
}) {
  const toneColor =
    amountTone === "positive" ? colors.positive : amountTone === "negative" ? colors.negative : colors.textSecondary;

  const content = (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials(name)}</Text>
      </View>
      <View style={styles.mid}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {connectionStatus && connectionStatus !== "On app" ? (
          <Text style={styles.status}>{connectionStatus}</Text>
        ) : null}
      </View>
      <View style={styles.right}>
        <View style={styles.amountBlock}>
          {amountLabel ? <Text style={[styles.smallLabel, { color: toneColor }]}>{amountLabel}</Text> : null}
          {amountValue ? <Text style={[styles.amount, { color: toneColor }]}>{amountValue}</Text> : null}
        </View>
        {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.wrap, pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }
  return <View style={styles.wrap}>{content}</View>;
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  pressed: { opacity: 0.92 },
  row: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { ...typography.caption, color: colors.primary, fontWeight: "700" },
  mid: { flex: 1, marginLeft: spacing.md },
  name: { ...typography.bodyMedium, color: colors.text },
  status: { ...typography.small, color: colors.textMuted, marginTop: spacing.xs },
  right: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minWidth: 100, gap: spacing.sm },
  amountBlock: { alignItems: "flex-end" },
  smallLabel: { ...typography.small, fontWeight: "500", marginBottom: spacing.xs },
  amount: { ...typography.money, marginTop: spacing.xs },
});