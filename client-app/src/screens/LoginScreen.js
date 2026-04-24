import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import LabelInput from "../components/LabelInput";
import PrimaryButton from "../components/PrimaryButton";
import { screenStyles } from "../styles/screenStyles";
import { colors, spacing, typography } from "../theme/theme";

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    if (!email.trim() || !password.trim()) return setError("Email and password are required.");
    setError("");
    setBusy(true);
    try {
      await login(email.trim(), password);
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
          <View style={styles.brand}>
            <Text style={styles.logoMark}>ESA</Text>
            <Text style={styles.tagline}>Split expenses without the spreadsheet stress.</Text>
          </View>
          <Text style={styles.title}>Welcome back</Text>
          {!!error && <Text style={screenStyles.error}>{error}</Text>}
          <LabelInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <LabelInput label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
          <PrimaryButton title="Log in" onPress={onSubmit} loading={busy} style={styles.cta} />
          <Pressable onPress={() => navigation.navigate("Register")} style={styles.linkWrap}>
            <Text style={styles.link}>Create an account</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xxl },
  brand: { alignItems: "center", marginBottom: spacing.lg },
  logoMark: {
    fontSize: 36,
    fontWeight: "800",
    color: colors.primary,
    letterSpacing: 1.5,
  },
  tagline: { ...typography.small, color: colors.textSecondary, textAlign: "center", marginTop: spacing.sm, maxWidth: 280, fontSize: 13, lineHeight: 18 },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.md, fontSize: 24, fontWeight: "700", marginTop: spacing.lg },
  cta: { marginTop: spacing.lg },
  linkWrap: { alignItems: "center", marginTop: spacing.xl, paddingVertical: spacing.sm },
  link: { ...typography.bodyMedium, color: colors.primary, fontSize: 13, fontWeight: "500" },
});
