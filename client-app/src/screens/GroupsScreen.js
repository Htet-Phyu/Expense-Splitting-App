import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import GroupListItem from "../components/GroupListItem";
import EmptyState from "../components/EmptyState";
import FilterBottomSheet from "../components/FilterBottomSheet";
import SearchBarRow from "../components/SearchBarRow";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";
import { formatMoney } from "../utils/money";

const GROUP_FILTER = {
  NONE: "NONE",
  OUTSTANDING: "OUTSTANDING",
  YOU_OWE: "YOU_OWE",
  YOU_ARE_OWED: "YOU_ARE_OWED",
};

const GROUP_FILTER_OPTIONS = [
  { id: GROUP_FILTER.NONE, label: "None" },
  { id: GROUP_FILTER.OUTSTANDING, label: "Groups with outstanding balances" },
  { id: GROUP_FILTER.YOU_OWE, label: "Groups where you owe" },
  { id: GROUP_FILTER.YOU_ARE_OWED, label: "Groups where you are owed" },
];

export default function GroupsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [groupFilter, setGroupFilter] = useState(GROUP_FILTER.NONE);
  const [searchQuery, setSearchQuery] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const list = await api.getGroups();
      const enriched = await Promise.all(
        (list || []).map(async (g) => {
          try {
            const members = await api.getGroupMembers(g.id);
            const memberNames = (members || [])
              .map((m) => (m.userName || m.userEmail || "").trim())
              .filter(Boolean)
              .sort((a, b) => a.localeCompare(b));
            const memberNamesPreview = g.membersPreview || (memberNames.length ? memberNames.join(", ") : null);
            let groupBalanceTotal = 0;
            let myNet = 0;
            try {
              const bals = await api.getBalancesByGroup(g.id);
              for (const b of bals || []) {
                const amt = Number(b.amount);
                groupBalanceTotal += amt;
                if (b.owedByUserId === user.id) myNet -= amt;
                if (b.owedToUserId === user.id) myNet += amt;
              }
            } catch {
              groupBalanceTotal = 0;
              myNet = 0;
            }
            return {
              ...g,
              memberCount: g.memberCount ?? members.length,
              memberNamesPreview,
              groupBalanceTotal,
              myNet,
              balanceHint: groupBalanceTotal > 0.005 ? `${formatMoney(groupBalanceTotal)} total` : null,
            };
          } catch {
            return {
              ...g,
              memberCount: undefined,
              memberNamesPreview: null,
              groupBalanceTotal: 0,
              myNet: 0,
              balanceHint: null,
            };
          }
        })
      );
      setGroups(enriched);
    } catch (e) {
      setError(e.message || "Failed to load groups");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const groupsOverallNet = useMemo(() => groups.reduce((s, g) => s + (g.myNet ?? 0), 0), [groups]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groups.filter((g) => {
      const total = g.groupBalanceTotal ?? 0;
      const my = g.myNet ?? 0;
      let pass = true;
      switch (groupFilter) {
        case GROUP_FILTER.OUTSTANDING:
          pass = total > 0.005;
          break;
        case GROUP_FILTER.YOU_OWE:
          pass = my < -0.005;
          break;
        case GROUP_FILTER.YOU_ARE_OWED:
          pass = my > 0.005;
          break;
        default:
          pass = true;
      }
      if (!pass) return false;
      if (!q) return true;
      const hay = [g.name, g.memberNamesPreview].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [groups, groupFilter, searchQuery]);

  const headline = useMemo(() => {
    switch (groupFilter) {
      case GROUP_FILTER.YOU_ARE_OWED: {
        const sum = groups.reduce((s, g) => s + (g.myNet > 0.005 ? g.myNet : 0), 0);
        return { text: `You are owed ${formatMoney(sum)} in these groups`, color: colors.positive };
      }
      case GROUP_FILTER.YOU_OWE: {
        const sum = groups.reduce((s, g) => s + (g.myNet < -0.005 ? Math.abs(g.myNet) : 0), 0);
        return { text: `You owe ${formatMoney(sum)} in these groups`, color: colors.negative };
      }
      case GROUP_FILTER.OUTSTANDING: {
        const n = groups.filter((g) => (g.groupBalanceTotal ?? 0) > 0.005).length;
        return { text: `${n} group${n === 1 ? "" : "s"} with outstanding balances`, color: colors.text };
      }
      case GROUP_FILTER.NONE:
        return null;
      default:
        return null;
    }
  }, [groupFilter, groups]);

  const filterSubtitle = useMemo(() => {
    switch (groupFilter) {
      case GROUP_FILTER.YOU_ARE_OWED:
        return "Showing only groups where you are owed overall";
      case GROUP_FILTER.YOU_OWE:
        return "Showing only groups where you owe overall";
      case GROUP_FILTER.OUTSTANDING:
        return "Showing groups with any non-settled balance";
      default:
        return null;
    }
  }, [groupFilter]);

  const filterHint = useMemo(() => {
    switch (groupFilter) {
      case GROUP_FILTER.YOU_ARE_OWED:
        return "Filtering to groups where you are owed.";
      case GROUP_FILTER.YOU_OWE:
        return "Filtering to groups where you owe.";
      case GROUP_FILTER.OUTSTANDING:
        return "Filtering to groups with outstanding balances.";
      default:
        return null;
    }
  }, [groupFilter]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          onPress={() => navigation.navigate("AddGroup")}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="New group"
        >
          <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "600" }}>New</Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  return (
    <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      <View style={styles.searchWrap}>
        <SearchBarRow
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search groups or members"
          onFilterPress={() => setFilterOpen(true)}
          filterActive={groupFilter !== GROUP_FILTER.NONE}
          filterAccessibilityLabel="Open group filters"
          style={styles.searchRow}
        />
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 100 + Math.max(insets.bottom, spacing.lg), flexGrow: 1 },
        ]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
      >
        <View style={styles.pad}>
          {!!error && <Text style={screenStyles.error}>{error}</Text>}

          <View style={styles.summaryBar}>
            <View style={styles.summaryTextWrap}>
              {groupFilter === GROUP_FILTER.NONE ? (
                Math.abs(groupsOverallNet) < 0.005 ? (
                  <Text style={styles.netSettled}>You are all settled up</Text>
                ) : groupsOverallNet < 0 ? (
                  <Text style={styles.netSummaryLine}>
                    You owe <Text style={styles.netAmountNeg}>{formatMoney(Math.abs(groupsOverallNet))}</Text>
                  </Text>
                ) : (
                  <Text style={styles.netSummaryLine}>
                    You are owed <Text style={styles.netAmountPos}>{formatMoney(groupsOverallNet)}</Text>
                  </Text>
                )
              ) : headline ? (
                <Text style={[styles.summaryHeadline, { color: headline.color }]}>{headline.text}</Text>
              ) : null}
              {filterSubtitle ? <Text style={styles.filterSubtitle}>{filterSubtitle}</Text> : null}
            </View>
          </View>

          {filterHint && groupFilter !== GROUP_FILTER.NONE ? (
            <View style={styles.filterHintRow}>
              <Text style={styles.filterHintText}>{filterHint}</Text>
              <Pressable onPress={() => setGroupFilter(GROUP_FILTER.NONE)} hitSlop={8}>
                <Text style={styles.clearFilter}>Clear filter</Text>
              </Pressable>
            </View>
          ) : null}

          <Text style={styles.sectionLabel}>Your groups</Text>
          {filteredGroups.length === 0 && !loading ? (
            groups.length === 0 ? (
              <EmptyState
                title="No groups yet"
                subtitle="Create a group, add members by email or phone, then add expenses."
              />
            ) : (
              <EmptyState
                title="No matches"
                subtitle={
                  searchQuery.trim() ? "No groups match your search." : "Try another filter or clear the filter."
                }
              />
            )
          ) : (
            filteredGroups.map((item) => (
              <GroupListItem
                key={item.id}
                title={item.name}
                subtitle={item.memberNamesPreview || null}
                memberCount={item.memberCount}
                balanceHint={item.balanceHint}
                onPress={() => navigation.navigate("GroupDetails", { group: item })}
              />
            ))
          )}
        </View>
      </ScrollView>

      <FilterBottomSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        options={GROUP_FILTER_OPTIONS}
        selectedId={groupFilter}
        onSelect={setGroupFilter}
      />

      <Pressable
        style={[styles.fab, { bottom: spacing.lg + insets.bottom }]}
        onPress={() => navigation.navigate("AddExpenseWho")}
        accessibilityRole="button"
        accessibilityLabel="Add expense"
      >
        <Ionicons name="receipt-outline" size={20} color="#fff" />
        <Text style={styles.fabText}>Add expense</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  searchRow: { marginBottom: spacing.xs },
  scroll: {},
  pad: { flex: 1, paddingHorizontal: spacing.lg },
  summaryBar: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
    paddingVertical: spacing.sm,
  },
  summaryTextWrap: { flex: 1, paddingRight: spacing.md },
  netSummaryLine: { ...typography.bodyMedium, color: colors.text, lineHeight: 26 },
  netAmountNeg: { ...typography.money, color: colors.negative },
  netAmountPos: { ...typography.money, color: colors.positive },
  netSettled: { ...typography.bodyMedium, color: colors.textMuted, lineHeight: 24 },
  summaryHeadline: { ...typography.bodyMedium, fontWeight: "700", lineHeight: 24, color: colors.text },
  filterSubtitle: { ...typography.small, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 18 },
  filterHintRow: { marginBottom: spacing.md },
  filterHintText: { ...typography.small, color: colors.textMuted, lineHeight: 18 },
  clearFilter: { ...typography.caption, color: colors.primary, fontWeight: "700", marginTop: spacing.sm },
  sectionLabel: { ...typography.sectionTitle, fontSize: 17, color: colors.text, marginBottom: spacing.md },
  fab: {
    position: "absolute",
    right: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    ...shadows.fab,
  },
  fabText: { ...typography.caption, color: "#fff", fontWeight: "700" },
});
