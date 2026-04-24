import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "../theme/theme";

export default function SplashScreen() {
  return (
    <View style={styles.wrap}>
      <Text style={styles.mark}>ESA</Text>
      <Text style={styles.sub}>Expense Split App</Text>
      <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  mark: {
    fontSize: 40,
    fontWeight: "800",
    color: colors.primary,
    letterSpacing: 2,
  },
  sub: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm },
  spinner: { marginTop: spacing.xxl },
});
