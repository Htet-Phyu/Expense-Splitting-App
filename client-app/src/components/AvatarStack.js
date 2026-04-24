import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../theme/theme";

/**
 * Stack of avatar circles, commonly used to show multiple people.
 * @param {{ items: Array<{id: string, initials: string, color?: string}>, max?: number, size?: number }}
 */
export default function AvatarStack({ items = [], max = 4, size = 32 }) {
  const displayed = items.slice(0, max);
  const hidden = Math.max(0, items.length - max);
  const overlapSize = Math.floor(size * 0.35);

  return (
    <View style={styles.container}>
      <View style={styles.stackRow}>
        {displayed.map((item, idx) => (
          <View
            key={item.id}
            style={[
              styles.avatar,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                marginLeft: idx === 0 ? 0 : -overlapSize,
                backgroundColor: item.color || colors.primaryMuted,
              },
            ]}
          >
            <Text style={[styles.initials, { fontSize: Math.floor(size * 0.4) }]}>{item.initials}</Text>
          </View>
        ))}
        {hidden > 0 && (
          <View
            style={[
              styles.avatar,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                marginLeft: -overlapSize,
                backgroundColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.initials, { fontSize: Math.floor(size * 0.4), color: colors.textSecondary }]}>
              +{hidden}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "flex-start" },
  stackRow: { flexDirection: "row", alignItems: "center" },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.surface,
  },
  initials: {
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
});
