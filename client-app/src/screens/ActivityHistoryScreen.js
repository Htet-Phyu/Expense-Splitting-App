import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import EmptyState from "../components/EmptyState";
import ActivityItemCard from "../components/ActivityItemCard";
import { screenStyles } from "../styles/screenStyles";
import { colors, spacing } from "../theme/theme";

export default function ActivityHistoryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expenseCache, setExpenseCache] = useState({});

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await api.getActivity();
      setItems(Array.isArray(data) ? data : []);
      setExpenseCache({}); // Clear cache on refresh
    } catch (e) {
      setError(e.message || "Failed to load activity");
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const handleCacheUpdate = useCallback((expenseId, data) => {
    setExpenseCache(prev => ({ ...prev, [expenseId]: data }));
  }, []);

  return (
    <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      {!!error && (
        <Text style={[screenStyles.error, styles.errorPad]}>{error}</Text>
      )}
      {loading && items.length === 0 ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : null}
      <ScrollView
        contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.section }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {!loading && items.length === 0 ? (
          <EmptyState
            title="No activity yet"
            subtitle="When you add expenses or settle balances, it will show up here."
          />
        ) : (
          items.map((item) => (
            <ActivityItemCard
              key={String(item.id)}
              item={item}
              expenseCache={expenseCache}
              onCacheUpdate={handleCacheUpdate}
              onPress={() =>
                navigation.navigate("ExpenseDetail", {
                  expenseId: item.expenseId,
                  activity: item,
                })
              }
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  errorPad: { marginHorizontal: spacing.lg, marginBottom: spacing.sm },
  loadingRow: { paddingVertical: spacing.xl, alignItems: "center" },
  listContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, flexGrow: 1 },
});
