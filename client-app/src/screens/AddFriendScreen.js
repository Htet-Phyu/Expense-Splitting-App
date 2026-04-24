import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import PrimaryButton from "../components/PrimaryButton";
import { screenStyles } from "../styles/screenStyles";
import { colors, spacing, typography } from "../theme/theme";

export default function AddFriendScreen({ navigation }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [contact, setContact] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    const trimmed = contact.trim();
    if (!trimmed) {
      setError("Enter an email or phone number.");
      return;
    }
    
    // Validate email format if it looks like an email
    if (trimmed.includes("@")) {
      const emailRegex = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}$/;
      if (!emailRegex.test(trimmed)) {
        setError("Enter a valid email address.");
        return;
      }
    } else {
      // For phone, just check if it has at least some digits
      const hasDigit = /\d/.test(trimmed);
      if (!hasDigit) {
        setError("Use an email (with @) or a phone number that includes digits.");
        return;
      }
    }
    
    setError("");
    setSending(true);
    try {
      await api.requestFriend({ emailOrPhone: trimmed });
      showToast("Invite sent. They can accept it from their Contacts tab.", "success");
      navigation.navigate("FriendsMain");
    } catch (e) {
      const msg = e.message || "Could not send invite.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setSending(false);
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
          {!!error && <Text style={screenStyles.error}>{error}</Text>}
          <Text style={styles.hint}>
            Enter the same email or phone they used to register. Phone matching ignores spaces and punctuation.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Email or phone number"
            placeholderTextColor={colors.textMuted}
            value={contact}
            onChangeText={setContact}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="default"
          />
          <PrimaryButton title="Send invite" onPress={submit} loading={sending} />
          <Text style={styles.muted}>Signed in as {user?.email}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.section },
  hint: { ...typography.small, color: colors.textSecondary, marginBottom: spacing.lg, lineHeight: 20 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    ...typography.body,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  muted: { ...typography.small, color: colors.textMuted, marginTop: spacing.lg, textAlign: "center" },
});
