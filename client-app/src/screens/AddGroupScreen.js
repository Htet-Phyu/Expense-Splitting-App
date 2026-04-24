import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import LabelInput from "../components/LabelInput";
import PrimaryButton from "../components/PrimaryButton";
import { screenStyles } from "../styles/screenStyles";
import { colors, spacing, typography } from "../theme/theme";

export default function AddGroupScreen({ navigation }) {
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!name.trim()) {
      setError("Enter a group name.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const g = await api.createGroup({ name: name.trim() });
      showToast(`Group "${name.trim()}" created.`, "success");
      navigation.replace("GroupDetails", { group: g });
    } catch (e) {
      const msg = e.message || "Could not create group.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={64}
      >
        <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled" automaticallyAdjustContentInsets={false}>
          <Text style={styles.sub}>You are added as owner automatically.</Text>
          {!!error && <Text style={screenStyles.error}>{error}</Text>}
          <LabelInput label="Group name" value={name} onChangeText={setName} placeholder="e.g. Apartment, Trip 2026" />
          <PrimaryButton title="Create group" onPress={create} loading={busy} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.section },
  sub: { ...typography.small, color: colors.textSecondary, marginBottom: spacing.lg, lineHeight: 20 },
});
