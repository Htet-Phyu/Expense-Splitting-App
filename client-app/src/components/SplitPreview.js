import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";

/**
 * Visual preview of expense split showing split method and participants.
 * @param {{ title: string, subtitle: string, onPress?: () => void, interactive?: boolean }}
 */
export default function SplitPreview({ title, subtitle, onPress, interactive = true }) {
  const content = (
    <View style={styles.inner}>
      <View style={styles.textBlock}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      {interactive && <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />}
    </View>
  );

  if (!interactive || !onPress) {
    return <View style={styles.card}>{content}</View>;
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.card, styles.cardTouchable, pressed && styles.cardPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open split options"
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardTouchable: {
    active: {
      opacity: 0.88,
    },
  },
  cardPressed: { opacity: 0.88 },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  textBlock: { flex: 1, paddingRight: spacing.md },
  title: { fontSize: 15, fontWeight: "600", color: colors.text, marginBottom: spacing.xs },
  subtitle: { fontSize: 13, fontWeight: "400", color: colors.textSecondary, lineHeight: 18 },
});
