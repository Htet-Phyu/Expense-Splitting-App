import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import FriendListItem from "../components/FriendListItem";
import PrimaryButton from "../components/PrimaryButton";
import EmptyState from "../components/EmptyState";
import FilterBottomSheet from "../components/FilterBottomSheet";
import SearchBarRow from "../components/SearchBarRow";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";
import { formatMoney, netWithFriend } from "../utils/money";
import { counterpartyName } from "../utils/friends";

const FRIEND_FILTER = {
  NONE: "NONE",
  OUTSTANDING: "OUTSTANDING",
  YOU_OWE: "YOU_OWE",
  THEY_OWE_YOU: "THEY_OWE_YOU",
};

const FRIEND_FILTER_OPTIONS = [
  { id: FRIEND_FILTER.NONE, label: "None" },
  { id: FRIEND_FILTER.OUTSTANDING, label: "People with outstanding balances" },
  { id: FRIEND_FILTER.YOU_OWE, label: "People you owe" },
  { id: FRIEND_FILTER.THEY_OWE_YOU, label: "People who owe you" },
];

/**
 * Build a unified, deduplicated list of people from all data sources.
 * Each person appears exactly once, priority: accepted > incoming > outgoing > financial-only.
 * Returns an array of row objects shaped for rendering.
 */
function buildUnifiedList({ accepted, incoming, outgoing, balances, userId }) {
  // Track which real user IDs have been covered already.
  const seenIds = new Set();
  const rows = [];

  const addRow = (row) => {
    const key = row.otherId ? String(row.otherId) : `noid_${row.friendRecordId}`;
    if (row.otherId && seenIds.has(String(row.otherId))) return;
    if (row.otherId) seenIds.add(String(row.otherId));
    rows.push(row);
  };

  // 1. Accepted friends (strongest relationship)
  for (const f of accepted) {
    const oid = f.ownerUserId === userId ? f.friendUserId : f.ownerUserId;
    const net = netWithFriend(balances, userId, oid);
    addRow({
      friendRecordId: f.id,
      otherId: oid,
      name: counterpartyName(f, userId),
      status: "ACCEPTED",
      net,
      friendObj: f,
      // no pending actions needed
    });
  }

  // 2. Incoming invites (someone invited this user)
  for (const f of incoming) {
    const oid = f.ownerUserId;
    const net = netWithFriend(balances, userId, oid);
    addRow({
      friendRecordId: f.id,
      otherId: oid,
      name: f.ownerName || "Someone",
      status: "INCOMING_INVITE",
      net,
      friendObj: f,
    });
  }

  // 3. Outgoing invites (this user invited someone)
  for (const f of outgoing) {
    const oid = f.friendUserId;
    const net = netWithFriend(balances, userId, oid);
    addRow({
      friendRecordId: f.id,
      otherId: oid,
      name: f.friendName || "Pending",
      status: "OUTGOING_INVITE",
      net,
      friendObj: f,
    });
  }

  // 4. Financial-only contacts (balance with someone not in any friendship record)
  const contactMap = new Map();
  for (const b of balances) {
    const iOwe = b.owedByUserId === userId;
    const theyOwe = b.owedToUserId === userId;
    if (!iOwe && !theyOwe) continue;
    const oid = iOwe ? b.owedToUserId : b.owedByUserId;
    const oName = iOwe ? (b.owedToName || null) : (b.owedByName || null);
    if (!oid || String(oid) === String(userId)) continue;
    if (seenIds.has(String(oid))) continue;
    if (!contactMap.has(String(oid))) {
      contactMap.set(String(oid), { id: oid, name: oName || "Unknown" });
    }
  }
  for (const c of contactMap.values()) {
    const net = netWithFriend(balances, userId, c.id);
    if (Math.abs(net) < 0.005) continue; // skip zero-balance orphans
    addRow({
      friendRecordId: null,
      otherId: c.id,
      name: c.name,
      status: "FINANCIAL_ONLY",
      net,
      // Build a compatible friendObj so FriendDetailScreen works
      friendObj: {
        ownerUserId: userId,
        friendUserId: c.id,
        friendName: c.name,
        status: null,
        __financialOnly: true,
      },
    });
  }

  return rows;
}

/**
 * Sort the unified list:
 * 1. People with outstanding balances (|net| >= 0.005) — descending by |net|
 * 2. Pending (INCOMING/OUTGOING) with no balance
 * 3. Accepted/settled — alphabetical
 */
function sortUnifiedList(rows) {
  return [...rows].sort((a, b) => {
    const aHasBalance = Math.abs(a.net) >= 0.005;
    const bHasBalance = Math.abs(b.net) >= 0.005;
    if (aHasBalance !== bHasBalance) return aHasBalance ? -1 : 1;
    if (aHasBalance && bHasBalance) return Math.abs(b.net) - Math.abs(a.net);
    const aPending = a.status === "INCOMING_INVITE" || a.status === "OUTGOING_INVITE";
    const bPending = b.status === "INCOMING_INVITE" || b.status === "OUTGOING_INVITE";
    if (aPending !== bPending) return aPending ? -1 : 1;
    return (a.name || "").localeCompare(b.name || "");
  });
}

export default function FriendsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [accepted, setAccepted] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [balances, setBalances] = useState([]);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [friendFilter, setFriendFilter] = useState(FRIEND_FILTER.NONE);
  const [searchQuery, setSearchQuery] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [acc, inc, out, b] = await Promise.all([
        api.getFriendsAccepted(),
        api.getFriendsIncoming(),
        api.getFriendsOutgoing(),
        api.getBalances(),
      ]);
      setAccepted(acc || []);
      setIncoming(inc || []);
      setOutgoing(out || []);
      setBalances(b || []);
    } catch (e) {
      const msg = e.message || "Failed to load contacts";
      setError(msg);
      console.error("FriendsScreen load error:", msg);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const msg = route.params?.banner;
      if (msg) {
        setBanner(msg);
        setTimeout(() => setBanner(""), 5000);
        navigation.setParams({ banner: undefined });
      }
    }, [route.params?.banner, navigation])
  );

  const isFocused = useIsFocused();

  useFocusEffect(
    useCallback(() => {
      // Trigger refresh whenever this screen comes into focus
      setRefreshing(true);
      load();
    }, [load])
  );

  // Also watch isFocused to catch transitions that useFocusEffect might miss
  useEffect(() => {
    if (isFocused) {
      // When screen becomes focused, refresh the data
      setRefreshing(true);
      load();
    }
  }, [isFocused, load]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          onPress={() => navigation.navigate("AddFriend")}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Add contact"
        >
          <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "600" }}>Add</Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  // ── Overall balance summary ──────────────────────────────────────────────
  const overallOwed = balances.filter((x) => x.owedToUserId === user.id).reduce((s, b) => s + Number(b.amount), 0);
  const overallOwe = balances.filter((x) => x.owedByUserId === user.id).reduce((s, b) => s + Number(b.amount), 0);
  const overallNet = overallOwed - overallOwe;

  // ── Unified list (memoized) ──────────────────────────────────────────────
  const unifiedList = useMemo(
    () => buildUnifiedList({ accepted, incoming, outgoing, balances, userId: user?.id }),
    [accepted, incoming, outgoing, balances, user?.id]
  );

  const visibleList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const afterFilter = unifiedList.filter((row) => {
      // Balance filter
      switch (friendFilter) {
        case FRIEND_FILTER.OUTSTANDING:
          if (Math.abs(row.net) < 0.005) return false;
          break;
        case FRIEND_FILTER.YOU_OWE:
          if (row.net >= -0.005) return false;
          break;
        case FRIEND_FILTER.THEY_OWE_YOU:
          if (row.net <= 0.005) return false;
          break;
        default:
          break;
      }
      // Search filter
      if (!q) return true;
      return (row.name || "").toLowerCase().includes(q);
    });

    return sortUnifiedList(afterFilter);
  }, [unifiedList, friendFilter, searchQuery]);

  // ── Filter headline ──────────────────────────────────────────────────────
  const headline = useMemo(() => {
    switch (friendFilter) {
      case FRIEND_FILTER.THEY_OWE_YOU: {
        const total = unifiedList.reduce((s, r) => s + (r.net > 0.005 ? r.net : 0), 0);
        return { text: `People owe you ${formatMoney(total)}`, color: colors.positive };
      }
      case FRIEND_FILTER.YOU_OWE: {
        const total = unifiedList.reduce((s, r) => s + (r.net < -0.005 ? Math.abs(r.net) : 0), 0);
        return { text: `You owe ${formatMoney(total)} total`, color: colors.negative };
      }
      case FRIEND_FILTER.OUTSTANDING: {
        const total = unifiedList.reduce((s, r) => s + (Math.abs(r.net) >= 0.005 ? Math.abs(r.net) : 0), 0);
        return { text: `${formatMoney(total)} outstanding`, color: colors.text };
      }
      default:
        return null;
    }
  }, [friendFilter, unifiedList]);

  const filterSubtitle = useMemo(() => {
    switch (friendFilter) {
      case FRIEND_FILTER.THEY_OWE_YOU: return "Only people who owe you";
      case FRIEND_FILTER.YOU_OWE: return "Only people you owe";
      case FRIEND_FILTER.OUTSTANDING: return "Anyone with a non-zero balance";
      default: return null;
    }
  }, [friendFilter]);



  // ── Row renderer ─────────────────────────────────────────────────────────
  const renderRow = (row) => {
    const hasBalance = Math.abs(row.net) >= 0.005;
    const amountLabel = hasBalance ? (row.net > 0 ? "owes you" : "you owe") : null;
    const amountValue = hasBalance ? formatMoney(Math.abs(row.net)) : null;
    const amountTone = hasBalance ? (row.net > 0 ? "positive" : "negative") : "neutral";

    // Connection status text shown as secondary
    let connectionStatus = null;
    if (row.status === "INCOMING_INVITE") connectionStatus = "Invite pending";
    else if (row.status === "OUTGOING_INVITE") connectionStatus = "Invite pending";
    else if (row.status === "FINANCIAL_ONLY") connectionStatus = "Not on app";
    else if (row.status === "ACCEPTED") connectionStatus = "On app";

    return (
      <View key={row.otherId ?? row.friendRecordId} style={styles.rowWrap}>
        <FriendListItem
          name={row.name}
          connectionStatus={connectionStatus}
          amountLabel={amountLabel}
          amountValue={amountValue}
          amountTone={amountTone}
          onPress={() => navigation.navigate("FriendDetail", { friend: row.friendObj })}
        />
      </View>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────
  const isEmpty = unifiedList.length === 0 && !refreshing;
  const noResults = unifiedList.length > 0 && visibleList.length === 0 && !refreshing;

  return (
    <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      <View style={styles.searchWrap}>
        <SearchBarRow
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by name or email"
          onFilterPress={() => setFilterOpen(true)}
          filterActive={friendFilter !== FRIEND_FILTER.NONE}
          filterAccessibilityLabel="Open contact filters"
          style={styles.searchRow}
        />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, spacing.lg) + 100, flexGrow: 1 },
        ]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(); }}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.inner}>
          {/* ── Summary bar ── */}
          <View style={styles.summaryBar}>
            <View style={styles.summaryTextWrap}>
              {friendFilter === FRIEND_FILTER.NONE ? (
                Math.abs(overallNet) < 0.005 ? (
                  <Text style={styles.netSettled}>You are all settled up</Text>
                ) : overallNet < 0 ? (
                  <Text style={styles.netSummaryLine}>
                    You owe <Text style={styles.netAmountNeg}>{formatMoney(Math.abs(overallNet))}</Text>
                  </Text>
                ) : (
                  <Text style={styles.netSummaryLine}>
                    You are owed <Text style={styles.netAmountPos}>{formatMoney(overallNet)}</Text>
                  </Text>
                )
              ) : headline ? (
                <Text style={[styles.summaryHeadline, { color: headline.color }]}>{headline.text}</Text>
              ) : null}
              {filterSubtitle ? <Text style={styles.filterSubtitle}>{filterSubtitle}</Text> : null}
            </View>
            {friendFilter !== FRIEND_FILTER.NONE && (
              <Pressable onPress={() => setFriendFilter(FRIEND_FILTER.NONE)} hitSlop={8} style={styles.clearFilterBtn}>
                <Text style={styles.clearFilter}>Clear</Text>
              </Pressable>
            )}
          </View>

          {!!error && <Text style={screenStyles.error}>{error}</Text>}
          {!!banner && (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={20} color={colors.primaryDark} />
              <Text style={styles.successBannerText}>{banner}</Text>
            </View>
          )}

          {/* ── Unified list ── */}
          {isEmpty ? (
            <View style={styles.emptyFriends}>
              <View style={styles.emptyCard}>
                <Ionicons name="people-outline" size={32} color={colors.textMuted} />
                <Text style={styles.emptyCardTitle}>No contacts yet</Text>
                <Text style={styles.emptyCardSub}>Add a contact to split costs or track shared expenses.</Text>
              </View>
            </View>
          ) : noResults ? (
            <EmptyState
              compact
              title="No matches"
              subtitle={
                searchQuery.trim()
                  ? "No contacts match your search."
                  : "Try another filter or clear the filter."
              }
            />
          ) : (
            visibleList.map(renderRow)
          )}

          <Pressable style={styles.outlineBtn} onPress={() => navigation.navigate("AddFriend")}>
            <Ionicons name="person-add-outline" size={22} color={colors.primary} />
            <Text style={styles.outlineBtnText}> Add more contacts</Text>
          </Pressable>
        </View>
      </ScrollView>

      <FilterBottomSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        options={FRIEND_FILTER_OPTIONS}
        selectedId={friendFilter}
        onSelect={setFriendFilter}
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
  inner: { paddingHorizontal: spacing.lg, flex: 1 },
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
  clearFilterBtn: { alignSelf: "flex-start", paddingTop: spacing.xs },
  clearFilter: { ...typography.caption, color: colors.primary, fontWeight: "700" },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primaryMuted,
    padding: spacing.md,
    borderRadius: 12,
    marginBottom: spacing.md,
  },
  successBannerText: { ...typography.caption, color: colors.text, flex: 1, lineHeight: 20 },
  rowWrap: { marginBottom: spacing.xs },
  emptyFriends: { flex: 1, minHeight: 200, justifyContent: "center", paddingVertical: spacing.lg },
  emptyCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    ...shadows.card,
  },
  emptyCardTitle: { ...typography.bodyMedium, color: colors.text, marginTop: spacing.md, fontWeight: "600" },
  emptyCardSub: { ...typography.small, color: colors.textMuted, textAlign: "center", marginTop: spacing.sm, lineHeight: 18, maxWidth: 280 },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  outlineBtnText: { ...typography.bodyMedium, color: colors.primary },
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
