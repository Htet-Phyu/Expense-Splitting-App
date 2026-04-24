import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import LabelInput from "../components/LabelInput";
import PrimaryButton from "../components/PrimaryButton";
import { screenStyles } from "../styles/screenStyles";
import { colors, spacing, typography } from "../theme/theme";

export default function RegisterScreen() {
  const navigation = useNavigation();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) return setError("Name, email, and password are required.");
    setError("");
    setBusy(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, phone: phone.trim() || null });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={screenStyles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 48 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Create account</Text>
          <Text style={styles.sub}>Join a group and start splitting in minutes.</Text>
          {!!error && <Text style={screenStyles.error}>{error}</Text>}
          <LabelInput label="Name" value={name} onChangeText={setName} autoComplete="name" />
          <LabelInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <LabelInput label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
          <LabelInput label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <PrimaryButton title="Sign up" onPress={onSubmit} loading={busy} style={styles.cta} />
          <Pressable onPress={() => navigation.navigate("Login")} style={styles.linkWrap}>
            <Text style={styles.link}>Already have an account? Log in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.xs, fontSize: 24, fontWeight: "700" },
  sub: { ...typography.small, color: colors.textSecondary, marginBottom: spacing.lg, fontSize: 13, lineHeight: 18 },
  cta: { marginTop: spacing.lg },
  linkWrap: { alignItems: "center", marginTop: spacing.xl, paddingVertical: spacing.sm },
  link: { ...typography.bodyMedium, color: colors.primary, fontSize: 13, fontWeight: "500" },
});
