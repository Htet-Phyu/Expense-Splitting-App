import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../theme/theme";

/**
 * Splitwise-style action sheet for list filters.
 * @param {{ visible: boolean, onClose: () => void, title?: string, options: { id: string, label: string }[], selectedId: string, onSelect: (id: string) => void }}
 */
export default function FilterBottomSheet({ visible, onClose, title = "Set filter", options, selectedId, onSelect }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md }]} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.sheetHint}>{title}</Text>
          {options.map((opt) => (
            <Pressable
              key={opt.id}
              style={styles.option}
              onPress={() => {
                onSelect(opt.id);
                onClose();
              }}
            >
              <View style={styles.optionSide} />
              <Text style={styles.optionLabel}>{opt.label}</Text>
              <View style={styles.optionCheck}>
                {selectedId === opt.id ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
              </View>
            </Pressable>
          ))}
          <Pressable style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: colors.overlay,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  sheetHint: {
    ...typography.small,
    color: colors.textMuted,
    textAlign: "center",
    marginBottom: spacing.md,
    fontSize: 12,
    fontWeight: "500",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionSide: { width: 28 },
  optionLabel: {
    ...typography.body,
    color: colors.primary,
    flex: 1,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "500",
  },
  optionCheck: { width: 28, alignItems: "flex-end" },
  cancelBtn: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  cancelText: { ...typography.bodyMedium, color: colors.textMuted, fontWeight: "600", fontSize: 14 },
});
