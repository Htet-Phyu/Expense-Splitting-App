import { StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";

export default function SectionCard({ title, action, children, style, dense }) {
  return (
    <View style={[styles.card, dense && styles.cardDense, style]}>
      {(title || action) && (
        <View style={[styles.header, dense && styles.headerDense]}>
          {title ? <Text style={styles.title}>{title}</Text> : <View />}
          {action}
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardDense: { padding: spacing.md, marginBottom: spacing.md },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  headerDense: { marginBottom: spacing.md },
  title: { fontSize: 18, fontWeight: "700", color: colors.text },
});
