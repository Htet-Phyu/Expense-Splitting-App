import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import LabelInput from "../components/LabelInput";
import PrimaryButton from "../components/PrimaryButton";
import SectionCard from "../components/SectionCard";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, spacing, typography } from "../theme/theme";

export default function ProfileScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user, logout, refreshMe } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const originalName = user?.name || "";
  const originalPhone = user?.phone || "";
  const hasChanges = useMemo(
    () => name.trim() !== originalName.trim() || (phone || "").trim() !== (originalPhone || "").trim(),
    [name, phone, originalName, originalPhone]
  );

  useEffect(() => {
    if (editing) return;
    setName(originalName);
    setPhone(originalPhone);
  }, [originalName, originalPhone, editing]);

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    setError("");
    try {
      await api.updateUser(user.id, { name: name.trim(), phone: phone.trim() || null });
      await refreshMe();
      setEditing(false);
      showToast("Profile updated.", "success");
    } catch (e) {
      const msg = e.message || "Could not save profile.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setSaving(false);
    }
  };

  const cancelEditing = () => {
    setName(originalName);
    setPhone(originalPhone);
    setEditing(false);
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          onPress={() => {
            if (editing) {
              setName(originalName);
              setPhone(originalPhone);
              setEditing(false);
            } else {
              setEditing(true);
            }
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={editing ? "Cancel editing" : "Edit profile"}
        >
          <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "600" }}>
            {editing ? "Cancel" : "Edit"}
          </Text>
        </Pressable>
      ),
    });
  }, [navigation, editing, originalName, originalPhone]);

  const initial = (user?.name || "?").slice(0, 1).toUpperCase();

  return (
    <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.section, flexGrow: 1 }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        {!!error && <Text style={screenStyles.error}>{error}</Text>}
        <View style={styles.heroCard}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <Text style={styles.name}>{user?.name}</Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
        </View>
        <SectionCard title="Edit profile" style={styles.profileCard}>
          <LabelInput
            label="Display name"
            value={name}
            onChangeText={setName}
            editable={editing}
            style={!editing ? styles.readOnlyInput : undefined}
          />
          <LabelInput
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            editable={editing}
            style={!editing ? styles.readOnlyInput : undefined}
          />
          {editing ? (
            <PrimaryButton
              title="Save changes"
              onPress={save}
              loading={saving}
              disabled={!hasChanges || saving}
            />
          ) : null}
        </SectionCard>
        <SectionCard title="Session" style={styles.sessionCard}>
          <Pressable style={styles.logoutRow} onPress={logout} accessibilityRole="button" accessibilityLabel="Log out">
            <Text style={styles.logoutLabel}>Log out</Text>
            <Ionicons name="log-out-outline" size={22} color={colors.negative} />
          </Pressable>
          <Text style={styles.logoutHint}>Signs you out on this device. Your account stays on the server.</Text>
        </SectionCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.section },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  avatarWrap: { alignItems: "center" },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  avatarText: { fontSize: 26, fontWeight: "700", color: colors.primaryDark },
  name: { ...typography.title, color: colors.text, textAlign: "center", fontSize: 18, fontWeight: "700", marginBottom: spacing.xs },
  email: { ...typography.small, color: colors.textSecondary, textAlign: "center", fontSize: 13 },
  profileCard: { marginBottom: spacing.lg },
  readOnlyInput: { backgroundColor: colors.background },
  sessionCard: { marginBottom: spacing.lg },
  logoutRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
  },
  logoutLabel: { ...typography.bodyMedium, color: colors.negative, fontWeight: "600", fontSize: 14 },
  logoutHint: { ...typography.small, color: colors.textMuted, lineHeight: 18, marginTop: spacing.sm, fontSize: 12 },
});
