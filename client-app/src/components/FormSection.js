import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../theme/theme";

/**
 * Collapsible form section for organizing related inputs.
 * @param {{ title: string, icon?: string, children: React.ReactNode, expanded?: boolean, onToggle?: () => void, dense?: boolean }}
 */
export default function FormSection({ title, icon, children, expanded = true, onToggle, dense = false }) {
  const isCollapsible = !!onToggle;

  return (
    <View style={[styles.section, dense && styles.sectionDense]}>
      {isCollapsible ? (
        <Pressable
          onPress={onToggle}
          style={({ pressed }) => [styles.headerTouchable, pressed && styles.headerPressed]}
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? "Collapse" : "Expand"} ${title}`}
          accessibilityState={{ expanded }}
        >
          <View style={styles.headerContent}>
            {icon && <Ionicons name={icon} size={20} color={colors.primaryDark} style={styles.headerIcon} />}
            <Text style={styles.headerTitle}>{title}</Text>
          </View>
          <Ionicons
            name={expanded ? "chevron-down" : "chevron-forward"}
            size={20}
            color={colors.textMuted}
            style={styles.headerChevron}
          />
        </Pressable>
      ) : (
        <View style={styles.headerContent}>
          {icon && <Ionicons name={icon} size={20} color={colors.primaryDark} style={styles.headerIcon} />}
          <Text style={styles.headerTitle}>{title}</Text>
        </View>
      )}

      {(!isCollapsible || expanded) && <View style={styles.content}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.lg },
  sectionDense: { marginBottom: spacing.md },
  headerTouchable: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
  },
  headerPressed: { opacity: 0.88 },
  headerContent: { flexDirection: "row", alignItems: "center", flex: 1 },
  headerIcon: { marginRight: spacing.md },
  headerTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  headerChevron: { marginLeft: spacing.md },
  content: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md },
});
