import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import SectionCard from "../components/SectionCard";
import BalanceRow from "../components/BalanceRow";
import EmptyState from "../components/EmptyState";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";
import { formatMoney } from "../utils/money";
import { counterpartyName, otherUserIdFromFriend } from "../utils/friends";

function balanceToneForUser(b, myId) {
  if (b.owedByUserId === myId) return "negative";
  if (b.owedToUserId === myId) return "positive";
  return "neutral";
}

function formatMonthHeading(isoDate) {
  try {
    const d = new Date(`${isoDate}T12:00:00`);
    return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  } catch {
    return String(isoDate).slice(0, 7);
  }
}

function shortExpenseDate(isoDate) {
  try {
    const d = new Date(`${isoDate}T12:00:00`);
    return {
      month: d.toLocaleDateString(undefined, { month: "short" }),
      day: d.getDate(),
    };
  } catch {
    return { month: "", day: "" };
  }
}

function groupExpensesByMonth(list) {
  const sorted = [...(list || [])].sort((a, b) => String(b.expenseDate).localeCompare(String(a.expenseDate)));
  const out = [];
  let lastKey = null;
  for (const e of sorted) {
    const key = String(e.expenseDate).slice(0, 7);
    if (key !== lastKey) {
      lastKey = key;
      out.push({ key, label: formatMonthHeading(e.expenseDate), items: [e] });
    } else {
      out[out.length - 1].items.push(e);
    }
  }
  return out;
}

export default function GroupDetailsScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { group: initialGroup } = route.params;
  const [groupMeta, setGroupMeta] = useState(initialGroup);
  const [members, setMembers] = useState([]);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [membersLoading, setMembersLoading] = useState(false);
  const [acceptedFriends, setAcceptedFriends] = useState([]);
  const [inviteContact, setInviteContact] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [addingFriendId, setAddingFriendId] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const groupTitle = groupMeta.name || groupMeta.displayName || "Group";
  const memberCount = groupMeta.memberCount ?? members.length;

  useLayoutEffect(() => {
    const t = groupMeta.name || groupMeta.displayName || "Group";
    const headerTitle = t.length > 26 ? `${t.slice(0, 24)}…` : t;
    navigation.setOptions({
      title: headerTitle,
      headerTintColor: "#FFFFFF",
      headerTitleStyle: { color: "#FFFFFF", fontWeight: "700" },
      headerStyle: { backgroundColor: colors.primaryDark },
      headerShadowVisible: false,
    });
  }, [navigation, groupMeta.name, groupMeta.displayName]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        navigation.setOptions({
          headerTintColor: colors.text,
          headerTitleStyle: { color: colors.text, fontWeight: "600" },
          headerStyle: { backgroundColor: colors.surface },
          headerShadowVisible: false,
        });
      };
    }, [navigation])
  );

  const load = useCallback(async () => {
    setError("");
    try {
      const [g, ex, bal, mem] = await Promise.all([
        api.getGroup(initialGroup.id),
        api.getGroupExpenses(initialGroup.id),
        api.getBalancesByGroup(initialGroup.id),
        api.getGroupMembers(initialGroup.id),
      ]);
      setGroupMeta((prev) => ({ ...prev, ...g }));
      setExpenses(ex || []);
      setBalances(bal || []);
      setMembers(mem || []);
    } catch (e) {
      setError(e.message || "Failed to load group");
    } finally {
      setRefreshing(false);
    }
  }, [initialGroup.id]);

  useEffect(() => {
    if (!membersModalOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const f = await api.getFriendsAccepted();
        if (!cancelled) setAcceptedFriends(f || []);
      } catch {
        if (!cancelled) setAcceptedFriends([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [membersModalOpen]);

  const memberUserIds = useMemo(() => new Set((members || []).map((m) => m.userId).filter(Boolean)), [members]);

  const friendsToSuggest = useMemo(() => {
    if (!user?.id) return [];
    return (acceptedFriends || []).filter((f) => {
      const oid = otherUserIdFromFriend(f, user.id);
      return oid && !memberUserIds.has(oid);
    });
  }, [acceptedFriends, memberUserIds, user?.id]);

  const refreshAfterMemberChange = useCallback(async () => {
    try {
      const [g, m] = await Promise.all([api.getGroup(initialGroup.id), api.getGroupMembers(initialGroup.id)]);
      setGroupMeta((prev) => ({ ...prev, ...g }));
      setMembers(m || []);
    } catch (e) {
      setError(e.message || "Could not refresh group");
    }
  }, [initialGroup.id]);

  const addMemberByContact = async (emailOrPhone) => {
    const trimmed = String(emailOrPhone || "").trim();
    if (!trimmed) {
      showToast("Enter an email or phone for someone who already has an account.", "error", 3500);
      return;
    }
    setInviteBusy(true);
    try {
      await api.addMember(initialGroup.id, { emailOrPhone: trimmed });
      showToast("Member added to the group.", "success", 2800);
      setInviteContact("");
      await refreshAfterMemberChange();
    } catch (e) {
      const msg = e.message || "Could not add member";
      showToast(msg, "error", 4000);
    } finally {
      setInviteBusy(false);
    }
  };

  const addFriendRow = async (friend) => {
    const contact = String(friend.email || friend.phone || "").trim();
    if (!contact) {
      showToast("No email or phone on file for this friend. Use invite by email below.", "error", 4000);
      return;
    }
    setAddingFriendId(friend.id);
    try {
      await api.addMember(initialGroup.id, { emailOrPhone: contact });
      showToast(`${counterpartyName(friend, user.id)} added to the group.`, "success", 2800);
      await refreshAfterMemberChange();
    } catch (e) {
      showToast(e.message || "Could not add member", "error", 4000);
    } finally {
      setAddingFriendId(null);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const openMembers = useCallback(() => {
    setMembersModalOpen(true);
    const silent = members.length > 0;
    if (!silent) setMembersLoading(true);
    setError("");
    api
      .getGroupMembers(initialGroup.id)
      .then((m) => setMembers(m || []))
      .catch((e) => setError(e.message || "Could not load members"))
      .finally(() => setMembersLoading(false));
  }, [initialGroup.id, members.length]);

  const closeMembers = useCallback(() => setMembersModalOpen(false), []);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          onPress={openMembers}
          hitSlop={12}
          style={{ paddingRight: spacing.md }}
          accessibilityRole="button"
          accessibilityLabel="Add member to group"
        >
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 15 }}>Add</Text>
        </Pressable>
      ),
    });
  }, [navigation, openMembers]);

  const balanceInsight = useMemo(() => {
    const totalUnsettled = balances.reduce((s, b) => s + Number(b.amount), 0);
    let net = 0;
    for (const b of balances) {
      if (b.owedToUserId === user.id) net += Number(b.amount);
      if (b.owedByUserId === user.id) net -= Number(b.amount);
    }
    if (totalUnsettled <= 0.005) {
      return { primary: "Everyone is even in this group", muted: null };
    }
    if (Math.abs(net) < 0.005) {
      return {
        primary: `${formatMoney(totalUnsettled)} outstanding between members`,
        muted: "Your share nets to zero here.",
      };
    }
    if (net > 0) {
      return {
        primary: `You're owed ${formatMoney(net)}`,
        muted: `${formatMoney(totalUnsettled)} total unsettled in this group`,
      };
    }
    return {
      primary: `You owe ${formatMoney(Math.abs(net))}`,
      muted: `${formatMoney(totalUnsettled)} total unsettled in this group`,
    };
  }, [balances, user.id]);

  const memberNameById = useMemo(() => {
    const m = new Map();
    for (const mem of members) {
      if (mem.userId) m.set(mem.userId, mem.userName || mem.userEmail || "Member");
    }
    return m;
  }, [members]);

  const expensesByMonth = useMemo(() => groupExpensesByMonth(expenses), [expenses]);

  const goAddExpense = () =>
    navigation.navigate("AddExpense", {
      ledgerType: "GROUP",
      groupId: initialGroup.id,
      groupName: groupTitle,
      prefillParticipants: true,
      fromGroupFlow: true,
    });

  const memberBadgeLabel =
    memberCount === 0 ? "No members" : memberCount === 1 ? "1 member" : `${memberCount} members`;

  return (
    <SafeAreaView style={screenStyles.safe} edges={[]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, spacing.sm) + 72 }]}
        automaticallyAdjustContentInsets={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.hero}>
          <Text style={styles.heroInsight}>{balanceInsight.primary}</Text>
          {balanceInsight.muted ? <Text style={styles.heroInsightMuted}>{balanceInsight.muted}</Text> : null}
          <Pressable
            style={({ pressed }) => [styles.countBadge, pressed && styles.countBadgePressed]}
            onPress={openMembers}
            accessibilityRole="button"
            accessibilityLabel={`Members: ${memberBadgeLabel}. Tap to view list.`}
          >
            <Ionicons name="people-outline" size={15} color={colors.primaryDark} />
            <Text style={styles.countBadgeText}>{memberBadgeLabel}</Text>
          </Pressable>
        </View>

        {!!error && <Text style={[screenStyles.error, styles.errorInline]}>{error}</Text>}

        <SectionCard title="Balances in this group" dense>
          {balances.length === 0 ? (
            <EmptyState compact title="All settled" subtitle="No outstanding balances in this group." />
          ) : (
            balances.map((b) => {
              const t = balanceToneForUser(b, user.id);
              return (
                <BalanceRow
                  key={b.id}
                  leftTitle={`${b.owedByName || "Member"} owes`}
                  leftSubtitle={`→ ${b.owedToName || "Member"}`}
                  amount={formatMoney(b.amount)}
                  tone={t}
                />
              );
            })
          )}
        </SectionCard>

        <SectionCard title="Expenses" dense>
          {expenses.length === 0 ? (
            <EmptyState compact title="No expenses yet" subtitle="Use the Add expense button to record a shared cost." />
          ) : (
            expensesByMonth.map((grp) => (
              <View key={grp.key} style={styles.monthBlock}>
                <Text style={styles.monthHeader}>{grp.label}</Text>
                {grp.items.map((e, idx) => {
                  const { month, day } = shortExpenseDate(e.expenseDate);
                  const payerName = memberNameById.get(e.paidByUserId) || "Someone";
                  const paidLine =
                    e.paidByUserId === user.id
                      ? `You paid ${formatMoney(e.amount)}`
                      : `${payerName} paid ${formatMoney(e.amount)}`;
                  const part = e.participants?.find((p) => p.userId === user.id);
                  const myShare = part != null && part.shareAmount != null ? Number(part.shareAmount) : null;
                  const shareLabel = myShare != null && !Number.isNaN(myShare) ? formatMoney(myShare) : "—";
                  const lastInMonth = idx === grp.items.length - 1;
                  return (
                    <Pressable
                      key={e.id}
                      style={({ pressed }) => [
                        styles.expRow,
                        lastInMonth && styles.expRowLastInMonth,
                        pressed && styles.expRowPressed,
                      ]}
                      onPress={() => navigation.navigate("ExpenseDetail", { expenseId: e.id })}
                      accessibilityRole="button"
                      accessibilityLabel={`Expense ${e.description || "details"}`}
                    >
                      <View style={styles.expDateCol}>
                        <Text style={styles.expDay}>{day}</Text>
                        <Text style={styles.expMon}>{month}</Text>
                      </View>
                      <View style={styles.expIconTile}>
                        <Ionicons name="wallet-outline" size={16} color={colors.primaryDark} />
                      </View>
                      <View style={styles.expMid}>
                        <Text style={styles.expTitle} numberOfLines={2}>
                          {e.description || "Expense"}
                        </Text>
                        <Text style={styles.expMeta} numberOfLines={1}>
                          {paidLine}
                        </Text>
                      </View>
                      <View style={styles.expRight}>
                        <Text style={styles.expShareLabel}>your share</Text>
                        <Text style={styles.expShareAmt}>{shareLabel}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} style={styles.expRowChevron} />
                    </Pressable>
                  );
                })}
              </View>
            ))
          )}
        </SectionCard>
      </ScrollView>

      <Pressable
        style={[styles.fab, { bottom: spacing.md + Math.max(insets.bottom, spacing.sm) }]}
        onPress={goAddExpense}
        accessibilityRole="button"
        accessibilityLabel="Add expense"
      >
        <Ionicons name="receipt-outline" size={20} color="#fff" />
        <Text style={styles.fabText}>Add expense</Text>
      </Pressable>

      <Modal visible={membersModalOpen} animationType="slide" transparent onRequestClose={closeMembers}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalDismiss} onPress={closeMembers} accessibilityLabel="Dismiss" />
          <SafeAreaView style={styles.membersSheet} edges={["bottom"]}>
            <View style={styles.membersSheetHeader}>
              <Text style={styles.membersSheetTitle}>Members</Text>
              <Pressable onPress={closeMembers} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
                <Ionicons name="close" size={26} color={colors.text} />
              </Pressable>
            </View>
            {membersLoading && members.length === 0 ? (
              <View style={styles.membersLoading}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <ScrollView style={styles.membersList} keyboardShouldPersistTaps="handled">
                {members.length === 0 ? (
                  <Text style={styles.membersEmpty}>No members in this group yet.</Text>
                ) : (
                  members.map((item) => (
                    <View key={item.id} style={styles.memberRow}>
                      <View style={styles.memberAvatar}>
                        <Text style={styles.memberAvatarText}>
                          {(item.userName || "?").slice(0, 1).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.memberText}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {item.userName || "Member"}
                        </Text>
                        <Text style={styles.memberSub} numberOfLines={1}>
                          {item.userEmail || item.userId}
                        </Text>
                      </View>
                      <Text style={styles.memberRole}>{item.role}</Text>
                    </View>
                  ))
                )}

                {friendsToSuggest.length > 0 ? (
                  <View style={styles.addSection}>
                    <Text style={styles.addSectionTitle}>Add from friends</Text>
                    {friendsToSuggest.map((f) => {
                      const busyRow = addingFriendId === f.id;
                      return (
                        <View key={f.id} style={styles.suggestRow}>
                          <View style={styles.memberAvatar}>
                            <Text style={styles.memberAvatarText}>
                              {(counterpartyName(f, user.id) || "?").slice(0, 1).toUpperCase()}
                            </Text>
                          </View>
                          <View style={styles.memberText}>
                            <Text style={styles.memberName} numberOfLines={1}>
                              {counterpartyName(f, user.id)}
                            </Text>
                            <Text style={styles.memberSub} numberOfLines={1}>
                              {(f.email || f.phone || "").trim() || "—"}
                            </Text>
                          </View>
                          <Pressable
                            style={({ pressed }) => [styles.suggestAddBtn, pressed && styles.suggestAddBtnPressed]}
                            onPress={() => addFriendRow(f)}
                            disabled={busyRow || inviteBusy}
                            accessibilityRole="button"
                            accessibilityLabel={`Add ${counterpartyName(f, user.id)} to group`}
                          >
                            {busyRow ? (
                              <ActivityIndicator color="#fff" size="small" />
                            ) : (
                              <Text style={styles.suggestAddBtnText}>Add</Text>
                            )}
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                <View style={styles.inviteBlock}>
                  <Text style={styles.addSectionTitle}>Or enter their login email or phone</Text>
                  <TextInput
                    style={styles.inviteInput}
                    value={inviteContact}
                    onChangeText={setInviteContact}
                    placeholder="e.g. alex@example.com"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    editable={!inviteBusy}
                  />
                  <Pressable
                    style={({ pressed }) => [styles.inviteSubmitBtn, pressed && styles.inviteSubmitBtnPressed]}
                    onPress={() => addMemberByContact(inviteContact)}
                    disabled={inviteBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Add member by email or phone"
                  >
                    {inviteBusy ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.inviteSubmitBtnText}>Add to group</Text>
                    )}
                  </Pressable>
                </View>
              </ScrollView>
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, backgroundColor: colors.background },
  hero: { marginBottom: spacing.md },
  heroInsight: { ...typography.bodyMedium, color: colors.primaryDark, fontWeight: "700", fontSize: 17, lineHeight: 24 },
  heroInsightMuted: { ...typography.small, color: colors.textSecondary, marginTop: spacing.xs, lineHeight: 18, fontSize: 12 },
  countBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    marginTop: spacing.sm,
    borderRadius: radius.full,
  },
  countBadgePressed: { opacity: 0.85 },
  countBadgeText: { ...typography.caption, color: colors.primaryDark, fontWeight: "700", fontSize: 11 },
  errorInline: { marginBottom: spacing.sm },
  monthBlock: { marginBottom: spacing.md },
  monthHeader: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: "700",
    letterSpacing: 0.3,
    textTransform: "uppercase",
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
    fontSize: 10,
  },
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
  modalRoot: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  modalDismiss: { flex: 1 },
  expRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    marginBottom: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  expRowLastInMonth: { marginBottom: 0, borderBottomWidth: 0 },
  expRowPressed: { opacity: 0.88 },
  expRowChevron: { alignSelf: "center", marginLeft: spacing.xs },
  expDateCol: { width: 36, alignItems: "center", marginRight: spacing.sm },
  expDay: { ...typography.bodyMedium, color: colors.text, fontWeight: "700", fontVariant: ["tabular-nums"], fontSize: 13 },
  expMon: { ...typography.small, color: colors.textMuted, marginTop: 2, fontSize: 10 },
  expIconTile: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  expMid: { flex: 1, minWidth: 0, paddingRight: spacing.sm },
  expTitle: { ...typography.bodyMedium, color: colors.text, lineHeight: 18, fontSize: 13, fontWeight: "500" },
  expMeta: { ...typography.small, color: colors.textMuted, marginTop: spacing.xs, fontSize: 11 },
  expRight: { alignItems: "flex-end", minWidth: 70 },
  expShareLabel: { ...typography.small, color: colors.primaryDark, fontWeight: "600", fontSize: 10 },
  expShareAmt: { ...typography.money, fontSize: 14, color: colors.text, marginTop: spacing.xs, fontWeight: "600" },
  membersSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "72%",
    paddingBottom: spacing.lg,
  },
  membersSheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  membersSheetTitle: { ...typography.sectionTitle, fontSize: 17, fontWeight: "700" },
  membersLoading: { padding: spacing.xxl, alignItems: "center" },
  membersEmpty: { ...typography.body, color: colors.textSecondary, textAlign: "center", padding: spacing.lg, fontSize: 13 },
  membersList: { paddingHorizontal: spacing.lg },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  memberAvatarText: { ...typography.bodyMedium, color: colors.primaryDark, fontWeight: "700", fontSize: 12 },
  memberText: { flex: 1, marginLeft: spacing.md },
  memberName: { ...typography.bodyMedium, color: colors.text, fontSize: 13, fontWeight: "500" },
  memberSub: { ...typography.small, color: colors.textSecondary, marginTop: spacing.xs, fontSize: 11 },
  memberRole: { ...typography.caption, color: colors.textMuted, textTransform: "capitalize", fontSize: 10 },
  addSection: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  addSectionTitle: { ...typography.caption, color: colors.textSecondary, fontWeight: "700", marginBottom: spacing.sm, textTransform: "uppercase", letterSpacing: 0.3, fontSize: 10 },
  suggestRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  suggestAddBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    minWidth: 64,
    alignItems: "center",
    justifyContent: "center",
  },
  suggestAddBtnPressed: { opacity: 0.88 },
  suggestAddBtnText: { ...typography.caption, color: "#fff", fontWeight: "700", fontSize: 11 },
  inviteBlock: { marginTop: spacing.lg, paddingBottom: spacing.md },
  inviteInput: {
    ...typography.body,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.background,
    color: colors.text,
    marginBottom: spacing.sm,
    fontSize: 13,
  },
  inviteSubmitBtn: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
    backgroundColor: colors.primaryDark,
  },
  inviteSubmitBtnPressed: { opacity: 0.90 },
  inviteSubmitBtnText: { ...typography.caption, color: "#fff", fontWeight: "700", fontSize: 11 },
});
