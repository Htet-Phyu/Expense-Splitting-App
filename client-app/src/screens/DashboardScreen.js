import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import SectionCard from "../components/SectionCard";
import SummaryCard from "../components/SummaryCard";
import EmptyState from "../components/EmptyState";
import PrimaryButton from "../components/PrimaryButton";
import ActivityItemCard from "../components/ActivityItemCard";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, spacing, typography, shadows } from "../theme/theme";
import { formatMoney } from "../utils/money";

function firstName(name) {
  return String(name || "").trim().split(/\s+/)[0] || "there";
}

function initials(name) {
  const cleaned = String(name || "").trim();
  if (!cleaned) return "?";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

function buildBalancePreview(balances, myUserId) {
  const people = new Map();

  for (const item of balances || []) {
    const iOwe = item.owedByUserId === myUserId;
    const theyOweMe = item.owedToUserId === myUserId;
    if (!iOwe && !theyOweMe) continue;

    const personId = iOwe ? item.owedToUserId : item.owedByUserId;
    const personName = iOwe
      ? item.owedToName || "Someone"
      : item.owedByName || "Someone";

    const key = String(personId || personName);
    const current = people.get(key) || {
      key,
      personId,
      personName,
      oweTotal: 0,
      owedTotal: 0,
    };

    const amount = Number(item.amount || 0);
    if (iOwe) current.oweTotal += amount;
    if (theyOweMe) current.owedTotal += amount;

    people.set(key, current);
  }

  return [...people.values()]
    .map((person) => {
      const net = person.owedTotal - person.oweTotal;
      return {
        ...person,
        net,
        tone: net > 0.005 ? "positive" : net < -0.005 ? "negative" : "neutral",
        label:
          net > 0.005
            ? "owes you"
            : net < -0.005
              ? "you owe"
              : "settled up",
        amount: Math.abs(net),
      };
    })
    .filter((person) => person.amount > 0.005)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 2);
}

export default function DashboardScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expenseCache, setExpenseCache] = useState({});
  const [stats, setStats] = useState({
    groups: 0,
    expenses: 0,
    owed: 0,
    toReceive: 0,
    topBalances: [],
    recentActivity: [],
  });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [groups, expenses, activity, balances] = await Promise.all([
        api.getGroups(),
        api.getExpenses(),
        api.getActivity(),
        api.getBalances(),
      ]);

      const groupList = groups || [];
      const expenseList = expenses || [];
      const activityList = activity || [];
      const balanceList = balances || [];

      const owed = balanceList
        .filter((b) => b.owedByUserId === user.id)
        .reduce((s, b) => s + Number(b.amount || 0), 0);

      const toReceive = balanceList
        .filter((b) => b.owedToUserId === user.id)
        .reduce((s, b) => s + Number(b.amount || 0), 0);

      setStats({
        groups: groupList.length,
        expenses: expenseList.length,
        owed,
        toReceive,
        topBalances: buildBalancePreview(balanceList, user.id),
        recentActivity: activityList.slice(0, 2),
      });
    } catch (e) {
      setError(e.message || "Failed to load");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.id]);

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

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          onPress={() => navigation.navigate("AddExpenseWho")}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Add expense"
        >
          <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "600" }}>Add</Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  const net = useMemo(() => stats.toReceive - stats.owed, [stats.toReceive, stats.owed]);

  const netValue =
    net > 0.005
      ? formatMoney(net)
      : net < -0.005
        ? formatMoney(Math.abs(net))
        : formatMoney(0);

  const netDirection =
    net > 0.005
      ? "You are owed"
      : net < -0.005
        ? "You owe"
        : "All settled";

  const greetingName = firstName(user?.name || "");

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading your summary…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      <ScrollView
        contentContainerStyle={screenStyles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.greeting}>Hi, {greetingName} 👋</Text>
        {!!error && <Text style={screenStyles.error}>{error}</Text>}

        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Overall balance</Text>
          <Text
            style={[
              styles.heroAmount,
              {
                color:
                  net > 0.005
                    ? colors.positive
                    : net < -0.005
                      ? colors.negative
                      : colors.text,
              },
            ]}
          >
            {netValue}
          </Text>
          <Text style={styles.heroDirection}>{netDirection}</Text>

          <View style={styles.summaryRow}>
            <SummaryCard
              label="You owe"
              value={formatMoney(stats.owed)}
              valueColor={colors.negative}
            />
            <View style={styles.gap} />
            <SummaryCard
              label="You are owed"
              value={formatMoney(stats.toReceive)}
              valueColor={colors.positive}
            />
          </View>

          <Text style={styles.metaLine}>
            {stats.groups} group{stats.groups === 1 ? "" : "s"} · {stats.expenses} expense{stats.expenses === 1 ? "" : "s"} tracked
          </Text>
        </View>

        <View style={styles.quickActions}>
          <PrimaryButton
            title="Add expense"
            onPress={() => navigation.navigate("AddExpenseWho")}
            style={styles.quickActionBtn}
          />
          <PrimaryButton
            title="View friends"
            variant="outline"
            onPress={() => navigation.navigate("Friends")}
            style={styles.quickActionBtn}
          />
        </View>

        <SectionCard
          title="Top balances"
          action={
            <Pressable onPress={() => navigation.navigate("Friends")} hitSlop={10}>
              <Text style={styles.sectionAction}>See all</Text>
            </Pressable>
          }
          style={styles.homeSectionCard}
        >
          {stats.topBalances.length === 0 ? (
            <EmptyState
              title="No open balances"
              subtitle="Your friend balances will appear here."
              compact
            />
          ) : (
            stats.topBalances.map((item, index) => {
              const last = index === stats.topBalances.length - 1;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => navigation.navigate("Friends")}
                  style={({ pressed }) => [
                    styles.balancePreviewRow,
                    last && styles.balancePreviewRowLast,
                    pressed && styles.pressedRow,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open balances for ${item.personName}`}
                >
                  <View style={styles.balancePreviewLeft}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{initials(item.personName)}</Text>
                    </View>
                    <View style={styles.balancePreviewText}>
                      <Text style={styles.balanceName} numberOfLines={1}>
                        {item.personName}
                      </Text>
                      <Text
                        style={[
                          styles.balanceMeta,
                          item.tone === "positive" && styles.balanceMetaPositive,
                          item.tone === "negative" && styles.balanceMetaNegative,
                        ]}
                        numberOfLines={1}
                      >
                        {item.tone === "positive"
                          ? `${item.personName} owes you`
                          : item.tone === "negative"
                            ? `You owe ${item.personName}`
                            : "Settled up"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.balancePreviewRight}>
                    <Text
                      style={[
                        styles.balanceAmount,
                        item.tone === "positive" && styles.balanceAmountPositive,
                        item.tone === "negative" && styles.balanceAmountNegative,
                      ]}
                    >
                      {formatMoney(item.amount)}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </View>
                </Pressable>
              );
            })
          )}
        </SectionCard>

        <SectionCard
          title="Latest activity"
          action={
            <Pressable onPress={() => navigation.navigate("Activity")} hitSlop={10}>
              <Text style={styles.sectionAction}>See all</Text>
            </Pressable>
          }
          style={styles.homeSectionCard}
        >
          {stats.recentActivity.length === 0 ? (
            <EmptyState
              title="No activity yet"
              subtitle="Recent updates will appear here."
              compact
            />
          ) : (
            stats.recentActivity.map((item) => (
              <ActivityItemCard
                key={String(item.id)}
                item={item}
                expenseCache={expenseCache}
                onCacheUpdate={(expenseId, data) =>
                  setExpenseCache(prev => ({ ...prev, [expenseId]: data }))
                }
                onPress={() =>
                  navigation.navigate("ExpenseDetail", {
                    expenseId: item.expenseId,
                    activity: item,
                  })
                }
              />
            ))
          )}
        </SectionCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  greeting: {
    fontSize: 15,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },

  loadingText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },

  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },

  heroLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },

  heroAmount: {
    fontSize: 36,
    fontWeight: "700",
    letterSpacing: -0.8,
    marginTop: spacing.xs,
  },

  heroDirection: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },

  summaryRow: {
    flexDirection: "row",
  },

  gap: {
    width: spacing.md,
  },

  metaLine: {
    ...typography.small,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },

  quickActions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },

  quickActionBtn: {
    flex: 1,
  },

  homeSectionCard: {
    marginBottom: spacing.md,
  },

  sectionAction: {
    ...typography.bodyMedium,
    color: colors.primary,
  },

  balancePreviewRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    marginHorizontal: -spacing.md,
  },

  balancePreviewRowLast: {
    borderTopWidth: 0,
    paddingTop: spacing.sm,
  },

  balancePreviewLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
  },

  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },

  avatarText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: "700",
  },

  balancePreviewText: {
    flex: 1,
    minWidth: 0,
  },

  balanceName: {
    ...typography.bodyMedium,
    color: colors.text,
    fontWeight: "600",
  },

  balanceMeta: {
    ...typography.small,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },

  balanceMetaPositive: {
    color: colors.positive,
  },

  balanceMetaNegative: {
    color: colors.negative,
  },

  balancePreviewRight: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: spacing.md,
    gap: spacing.sm,
  },

  balanceAmount: {
    ...typography.money,
    fontWeight: "700",
  },

  balanceAmountPositive: {
    color: colors.positive,
  },

  balanceAmountNegative: {
    color: colors.negative,
  },
});