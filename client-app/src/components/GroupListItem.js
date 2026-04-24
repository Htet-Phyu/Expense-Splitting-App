import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";

export default function GroupListItem({ title, subtitle, memberCount, balanceHint, onPress }) {
  const memberSuffix =
    memberCount != null ? `${memberCount} member${memberCount === 1 ? "" : "s"}` : null;
  const metaParts = [subtitle, memberSuffix].filter(Boolean);
  const metaLine = metaParts.length ? metaParts.join(" · ") : null;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.92 }]}>
      <View style={styles.icon}>
        <Text style={styles.iconText}>{title?.charAt(0)?.toUpperCase() || "G"}</Text>
      </View>
      <View style={styles.mid}>
        <Text style={styles.name} numberOfLines={1}>
          {title || "Group"}
        </Text>
        {metaLine ? (
          <Text style={styles.meta} numberOfLines={2}>
            {metaLine}
          </Text>
        ) : (
          <Text style={styles.meta} numberOfLines={1}>
            No members yet
          </Text>
        )}
      </View>
      {balanceHint ? (
        <Text style={styles.hint} numberOfLines={1}>
          {balanceHint}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: { ...typography.caption, color: colors.primary, fontWeight: "700" },
  mid: { flex: 1, marginLeft: spacing.md, minWidth: 0 },
  name: { ...typography.bodyMedium, color: colors.text },
  meta: { ...typography.small, color: colors.textMuted, marginTop: spacing.xs },
  hint: {
    ...typography.money,
    color: colors.textSecondary,
    textAlign: "right",
    marginLeft: spacing.md,
  },
});
