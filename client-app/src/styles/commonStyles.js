import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff", padding: 16 },
  title: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
  row: { marginBottom: 8, padding: 10, borderWidth: 1, borderColor: "#ddd", borderRadius: 8 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, marginBottom: 8 },
  button: { backgroundColor: "#0b5fff", padding: 10, borderRadius: 8, alignItems: "center", marginBottom: 12 },
  buttonText: { color: "#fff", fontWeight: "600" },
  muted: { color: "#666" },
  error: { color: "#b00020", marginBottom: 8 },
});
