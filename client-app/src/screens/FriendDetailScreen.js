import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import PrimaryButton from "../components/PrimaryButton";
import EmptyState from "../components/EmptyState";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";
import { formatMoney, netWithFriend } from "../utils/money";
import { counterpartyName } from "../utils/friends";

function otherUserId(friend, myId) {
  if (!friend || !myId) return null;
  return friend.ownerUserId === myId ? friend.friendUserId : friend.ownerUserId;
}

function monthKey(isoDate) {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, { month: "long", year: "numeric" });
}

function formatExpDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function FriendDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const friend = route.params?.friend;

  const [balances, setBalances] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState("");
  const [inviteActionInProgress, setInviteActionInProgress] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settlementAmount, setSettlementAmount] = useState("");
  const [settlementInProgress, setSettlementInProgress] = useState(false);

  const oid = useMemo(() => otherUserId(friend, user?.id), [friend, user?.id]);
  const displayName = useMemo(() => counterpartyName(friend, user?.id), [friend, user?.id]);
  const pendingOutbound = friend?.status === "PENDING" && friend?.ownerUserId === user?.id;
  const pendingAny = friend?.status === "PENDING";

  useLayoutEffect(() => {
    navigation.setOptions({ title: displayName || "Contact" });
  }, [navigation, displayName]);

  const load = useCallback(async () => {
    if (!oid) return;
    setError("");
    try {
      const [b, ex] = await Promise.all([api.getBalances(), api.getExpenses()]);
      setBalances(b || []);
      const all = ex || [];
      setExpenses(
        all.filter((e) => {
          const parts = e.participants || [];
          const uids = new Set(parts.map((p) => p.userId));
          return uids.has(oid) && uids.has(user.id);
        })
      );
    } catch (e) {
      setError(e.message || "Could not load");
    } finally {
      setRefreshing(false);
    }
  }, [oid, user?.id]);

  useFocusEffect(
    useCallback(() => {
      if (!oid) return;
      setRefreshing(true);
      load();
    }, [oid, load])
  );

  const net = oid ? netWithFriend(balances, user.id, oid) : 0;

  const balanceLine = useMemo(() => {
    if (!oid) return { text: "", tone: "neutral" };
    if (Math.abs(net) < 0.005) return { text: "You are even.", tone: "neutral" };
    if (net > 0) return { text: `${displayName} owes you ${formatMoney(net)}`, tone: "positive" };
    return { text: `You owe ${displayName} ${formatMoney(Math.abs(net))}`, tone: "negative" };
  }, [net, oid, displayName]);

  const toneColor =
    balanceLine.tone === "positive" ? colors.positive : balanceLine.tone === "negative" ? colors.negative : colors.textSecondary;

  const groupedExpenses = useMemo(() => {
    const sorted = [...expenses].sort((a, b) => String(b.expenseDate).localeCompare(String(a.expenseDate)));
    const groups = [];
    let current = null;
    for (const e of sorted) {
      const mk = monthKey(e.expenseDate);
      if (!current || current.month !== mk) {
        current = { month: mk, items: [] };
        groups.push(current);
      }
      current.items.push(e);
    }
    return groups;
  }, [expenses]);

  const openAddExpense = () => {
    if (!oid) return;
    navigation.navigate("AddExpense", {
      ledgerType: "DIRECT",
      groupName: displayName || "Contact",
      peerDisplayName: displayName || "Contact",
      prefillParticipants: true,
      p2pPeerUserId: oid,
      fromFriendFlow: true,
    });
  };

  const reminderBody = `Hi — I'm using our expense app to split costs with you. Please join when you can.`;

  const sendEmailReminder = () => {
    const email = (friend?.email || "").trim();
    if (!email) {
      Alert.alert("No email on file", "We do not have an email address for this contact.");
      return;
    }
    const q = `subject=${encodeURIComponent("Expense app invite")}&body=${encodeURIComponent(reminderBody)}`;
    Linking.openURL(`mailto:${email}?${q}`).catch(() =>
      Alert.alert("Email unavailable", "Open your mail app manually and reach out to them.")
    );
  };

  const sendSmsReminder = () => {
    const raw = friend?.phone || "";
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      Alert.alert("No phone on file", "We do not have a mobile number for this contact.");
      return;
    }
    const sep = Platform.OS === "ios" ? "&" : "?";
    const url = `sms:${digits}${sep}body=${encodeURIComponent(reminderBody)}`;
    Linking.openURL(url).catch(() => Alert.alert("Messages unavailable", "Send them a text manually."));
  };

  const shareReminder = () => {
    Share.share({
      message: `${reminderBody}\n\n(${displayName})`,
    }).catch(() => {});
  };

  const pickReminder = () => {
    Alert.alert("Send a reminder", "Choose how to invite them to the app.", [
      { text: "Email", onPress: sendEmailReminder },
      { text: "SMS", onPress: sendSmsReminder },
      { text: "Share…", onPress: shareReminder },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  // ── Invite actions (moved from FriendsScreen) ──────────────────────────────────────────────────────────
  const acceptInvite = async () => {
    if (!friend?.id) return;
    setInviteActionInProgress(true);
    try {
      await api.acceptFriend(friend.id);
      await load();
      showToast("Invite accepted.", "success");
      // Update local friend object to reflect new status
      friend.status = "ACCEPTED";
    } catch (e) {
      const msg = e.message || "Could not accept invite.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setInviteActionInProgress(false);
    }
  };

  const rejectInvite = async () => {
    if (!friend?.id) return;
    setInviteActionInProgress(true);
    try {
      await api.rejectFriend(friend.id);
      await load();
      showToast("Invite declined.", "success");
      // Navigate back after rejecting
      navigation.goBack();
    } catch (e) {
      const msg = e.message || "Could not decline invite.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setInviteActionInProgress(false);
    }
  };

  const cancelInvite = async () => {
    if (!friend?.id) return;
    setInviteActionInProgress(true);
    try {
      await api.cancelFriendRequest(friend.id);
      await load();
      showToast("Invite canceled.", "success");
      // Navigate back after canceling
      navigation.goBack();
    } catch (e) {
      const msg = e.message || "Could not cancel invite.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setInviteActionInProgress(false);
    }
  };

  const sendInvite = async () => {
    if (!oid) return;
    setInviteActionInProgress(true);
    try {
      await api.requestFriend({ emailOrPhone: friend?.email || friend?.phone });
      await load();
      showToast("Invite sent.", "success");
      // Update local friend object to reflect new status
      friend.status = "PENDING";
      friend.ownerUserId = user.id;
      // Go back - FriendsScreen will auto-refresh via useEffect
      navigation.goBack();
    } catch (e) {
      const msg = e.message || "Could not send invite.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setInviteActionInProgress(false);
    }
  };

  const openSettleModal = () => {
    if (Math.abs(net) < 0.005) {
      showToast("No balance to settle.", "info");
      return;
    }
    setSettlementAmount("");
    setShowSettleModal(true);
  };

  const confirmSettlement = async () => {
    if (!oid || !user?.id) return;
    const amount = parseFloat(settlementAmount.trim());
    if (!amount || amount <= 0) {
      setError("Enter a valid settlement amount.");
      return;
    }
    if (amount > Math.abs(net)) {
      setError(`Settlement amount cannot exceed ${formatMoney(Math.abs(net))}.`);
      return;
    }

    setError("");
    setSettlementInProgress(true);
    try {
      // Determine payer and payee based on who owes whom
      const payerUserId = net < 0 ? user.id : oid; // negative = user owes, so user is payer
      const payeeUserId = net < 0 ? oid : user.id; // user is payer, so oid is payee

      await api.settleFriendPayment({
        payerUserId,
        payeeUserId,
        amount: amount.toFixed(2),
      });

      setShowSettleModal(false);
      setSettlementAmount("");
      await load();
      showToast(`Settlement recorded: ${formatMoney(amount)} paid.`, "success");
    } catch (e) {
      const msg = e.message || "Could not record settlement.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setSettlementInProgress(false);
    }
  };

  if (!friend || !oid) {
    return (
      <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
        <Text style={screenStyles.error}>Missing contact.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
      >
        <View style={styles.hero}>
          <View style={[styles.avatar, pendingAny && styles.avatarMuted]}>
            <Text style={styles.avatarLetters}>{displayName.slice(0, 2).toUpperCase()}</Text>
          </View>
          <Text style={styles.name}>{displayName}</Text>
          {!!friend.email && <Text style={styles.meta}>{friend.email}</Text>}
          {!!friend.phone && <Text style={styles.meta}>{friend.phone}</Text>}

          {pendingOutbound ? (
            <View style={styles.notice}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.warning} />
              <Text style={styles.noticeText}>Invite pending. You can log shared costs now; they update when they join the app.</Text>
            </View>
          ) : null}
          {friend.status === "PENDING" && !pendingOutbound ? (
            <View style={styles.notice}>
              <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
              <Text style={styles.noticeText}>Accept the invite on the Contacts tab to fully connect.</Text>
            </View>
          ) : null}

          <Text style={[styles.balance, { color: toneColor }]}>{balanceLine.text}</Text>

          <View style={styles.actions}>
            <PrimaryButton title="Log shared expense" onPress={openAddExpense} style={styles.actionPrimary} />
            
            {/* Settle up button - show when there's an outstanding balance */}
            {Math.abs(net) >= 0.005 && (
              <PrimaryButton
                title="Settle up"
                variant="outline"
                onPress={openSettleModal}
                disabled={inviteActionInProgress || settlementInProgress}
                style={styles.actionOutline}
              />
            )}
            
            {/* Invite actions based on status */}
            {friend.status === "PENDING" && String(friend.ownerUserId) === String(user?.id) ? (
              // Outgoing invite pending: show Send Reminder and Cancel
              <>
                <PrimaryButton
                  title="Send reminder"
                  variant="outline"
                  onPress={pickReminder}
                  disabled={inviteActionInProgress}
                  style={styles.actionOutline}
                />
                <PrimaryButton
                  title="Cancel invite"
                  variant="outline"
                  onPress={cancelInvite}
                  disabled={inviteActionInProgress}
                  style={styles.actionOutline}
                />
              </>
            ) : (friend.status === "PENDING" || friend.status === "INCOMING_INVITE") && String(friend.ownerUserId) !== String(user?.id) ? (
              // Incoming invite pending: show Accept and Decline
              <>
                <PrimaryButton
                  title="Accept"
                  onPress={acceptInvite}
                  disabled={inviteActionInProgress}
                  style={styles.actionPrimary}
                />
                <PrimaryButton
                  title="Decline"
                  variant="outline"
                  onPress={rejectInvite}
                  disabled={inviteActionInProgress}
                  style={styles.actionOutline}
                />
              </>
            ) : friend.status === "OUTGOING_INVITE" ? (
              // FriendsScreen artificial status for pending outgoing - also show Send reminder/Cancel
              <>
                <PrimaryButton
                  title="Send reminder"
                  variant="outline"
                  onPress={pickReminder}
                  disabled={inviteActionInProgress}
                  style={styles.actionOutline}
                />
                <PrimaryButton
                  title="Cancel invite"
                  variant="outline"
                  onPress={cancelInvite}
                  disabled={inviteActionInProgress}
                  style={styles.actionOutline}
                />
              </>
            ) : !friend.friendUserId && (friend?.email || friend?.phone) ? (
              // Unregistered contact (no friendUserId): show Send Invite
              <PrimaryButton
                title="Send invite"
                variant="outline"
                onPress={sendInvite}
                disabled={inviteActionInProgress}
                style={styles.actionOutline}
              />
            ) : friend.__financialOnly && (friend?.email || friend?.phone) ? (
              // Financial-only contact: show Send Invite
              <PrimaryButton
                title="Send invite"
                variant="outline"
                onPress={sendInvite}
                disabled={inviteActionInProgress}
                style={styles.actionOutline}
              />
            ) : friend.status === "PENDING" && !friend.friendUserId && (friend?.email || friend?.phone) ? (
              // Pending to unregistered user (no friendUserId): show Send reminder and Cancel
              <>
                <PrimaryButton
                  title="Send reminder"
                  variant="outline"
                  onPress={pickReminder}
                  disabled={inviteActionInProgress}
                  style={styles.actionOutline}
                />
                <PrimaryButton
                  title="Cancel invite"
                  variant="outline"
                  onPress={cancelInvite}
                  disabled={inviteActionInProgress}
                  style={styles.actionOutline}
                />
              </>
            ) : null}
          </View>
        </View>

        {!!error && <Text style={screenStyles.error}>{error}</Text>}

        <Text style={styles.sectionLabel}>Activity together</Text>
        {groupedExpenses.length === 0 && !refreshing ? (
          <EmptyState title="Nothing logged yet" subtitle="Add a shared cost to see it listed here." />
        ) : (
          groupedExpenses.map((g) => (
            <View key={g.month} style={styles.monthBlock}>
              <Text style={styles.monthTitle}>{g.month}</Text>
              {g.items.map((e) => {
                const youPaid = e.paidByUserId === user.id;
                const sub = youPaid ? `You paid ${formatMoney(e.amount)}` : `${displayName} paid ${formatMoney(e.amount)}`;
                
                // Calculate user's share info
                const userPart = e.participants?.find(p => p.userId === user.id);
                const userShare = userPart ? parseFloat(userPart.shareAmount) || 0 : 0;
                const userPaidAmt = userPart ? parseFloat(userPart.paidAmount) || 0 : 0;
                const userOwes = userShare - userPaidAmt;
                
                let amountText = null;
                let amountColor = colors.textSecondary;
                if (userOwes > 0.01) {
                  amountText = `you owed ${formatMoney(userOwes)}`;
                  amountColor = colors.negative;
                } else if (userOwes < -0.01) {
                  amountText = `${displayName} owed ${formatMoney(Math.abs(userOwes))}`;
                  amountColor = colors.positive;
                }
                
                return (
                  <Pressable
                    key={e.id}
                    style={({ pressed }) => [styles.expRow, pressed && styles.expRowPressed]}
                    onPress={() => navigation.navigate("ExpenseDetail", { expenseId: e.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`Expense ${e.description || "details"}`}
                  >
                    <Text style={styles.expDate}>{formatExpDate(e.expenseDate)}</Text>
                    <View style={styles.expMid}>
                      <Text style={styles.expTitle} numberOfLines={1}>
                        {e.description}
                      </Text>
                      <Text style={styles.expSub} numberOfLines={1}>
                        {sub}
                      </Text>
                    </View>
                    {amountText ? (
                      <View style={styles.expRight}>
                        <Text style={[styles.expAmount, { color: amountColor }]} numberOfLines={1}>
                          {amountText}
                        </Text>
                      </View>
                    ) : null}
                    <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={styles.expChevron} />
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      <Pressable
        style={[styles.fab, { bottom: spacing.lg + insets.bottom }]}
        onPress={openAddExpense}
        accessibilityRole="button"
        accessibilityLabel="Log shared expense"
      >
        <>
          <Ionicons name="receipt-outline" size={20} color="#fff" />
          <Text style={styles.fabText}>Log expense</Text>
        </>
      </Pressable>

      {/* Settlement Modal */}
      <Modal
        visible={showSettleModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSettleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Pressable
                onPress={() => setShowSettleModal(false)}
                style={{ padding: spacing.sm }}
              >
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
              <Text style={styles.modalTitle}>Record a payment</Text>
              <View style={{ width: 32 }} />
            </View>

            <ScrollView
              style={styles.modalBody}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Payment direction visual */}
              <View style={styles.paymentDirection}>
                <View style={styles.avatarSmall}>
                  <Text style={styles.avatarLettersSmall}>
                    {(net < 0 ? displayName : user?.name || "You").slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <Ionicons name="arrow-forward" size={24} color={colors.textSecondary} />
                <View style={styles.avatarSmall}>
                  <Text style={styles.avatarLettersSmall}>
                    {(net < 0 ? user?.name || "You" : displayName).slice(0, 2).toUpperCase()}
                  </Text>
                </View>
              </View>

              <Text style={styles.paymentLabel}>
                {net < 0 ? `You pay ${displayName}` : `${displayName} pays you`}
              </Text>

              <Text style={styles.amountLabel}>Amount</Text>
              <View style={styles.amountInputContainer}>
                <Text style={styles.currencySymbol}>$</Text>
                <TextInput
                  style={styles.amountInput}
                  placeholder="0.00"
                  placeholderTextColor={colors.textMuted}
                  value={settlementAmount}
                  onChangeText={setSettlementAmount}
                  keyboardType="decimal-pad"
                  editable={!settlementInProgress}
                />
              </View>

              <Text style={styles.maxLabel}>
                Max: {formatMoney(Math.abs(net))}
              </Text>

              {!!error && <Text style={screenStyles.error}>{error}</Text>}

              <View style={styles.infoBox}>
                <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
                <Text style={styles.infoText}>
                  You are recording a payment that happened outside Splitwise. No money will be transferred.
                </Text>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <PrimaryButton
                title="Record payment"
                onPress={confirmSettlement}
                loading={settlementInProgress}
                disabled={settlementInProgress || !settlementAmount.trim()}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: 120 },
  hero: { alignItems: "center", paddingTop: spacing.sm, marginBottom: spacing.lg },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  avatarMuted: { backgroundColor: colors.border },
  avatarLetters: { ...typography.bodyMedium, color: colors.primaryDark, fontWeight: "700", fontSize: 28 },
  name: { ...typography.title, color: colors.text, fontWeight: "700", textAlign: "center", fontSize: 22, marginBottom: spacing.xs },
  meta: { ...typography.small, color: colors.textMuted, marginTop: spacing.xs, textAlign: "center", lineHeight: 18 },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    maxWidth: "100%",
  },
  noticeText: { ...typography.small, color: colors.text, flex: 1, lineHeight: 18, fontSize: 13 },
  balance: { ...typography.bodyMedium, fontWeight: "700", marginTop: spacing.md, textAlign: "center", fontSize: 18 },
  actions: { width: "100%", marginTop: spacing.md, gap: spacing.sm },
  actionPrimary: { width: "100%" },
  actionOutline: { width: "100%" },
  sectionLabel: { ...typography.caption, color: colors.textSecondary, fontWeight: "700", marginBottom: spacing.md, textTransform: "uppercase", fontSize: 11, letterSpacing: 0.4 },
  monthBlock: { marginBottom: spacing.md },
  monthTitle: { ...typography.small, color: colors.textMuted, fontWeight: "600", marginBottom: spacing.sm, fontSize: 12 },
  expRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  expRowPressed: { opacity: 0.85 },
  expDate: { ...typography.small, color: colors.textSecondary, width: 44, marginRight: spacing.sm, fontSize: 12 },
  expMid: { flex: 1, minWidth: 0 },
  expRight: { marginRight: spacing.sm, alignItems: "flex-end" },
  expAmount: { ...typography.small, fontWeight: "600", fontSize: 12 },
  expChevron: { marginLeft: spacing.sm },
  expTitle: { ...typography.bodyMedium, color: colors.text, fontSize: 14, fontWeight: "500" },
  expSub: { ...typography.small, color: colors.textMuted, marginTop: spacing.xs, fontSize: 12 },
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
    ...shadows.card,
  },
  fabText: { ...typography.caption, color: "#fff", fontWeight: "700" },
  
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: "90%",
    display: "flex",
    flexDirection: "column",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    ...typography.title,
    color: colors.text,
    fontWeight: "700",
    fontSize: 18,
    flex: 1,
    textAlign: "center",
  },
  modalBody: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  paymentDirection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  avatarSmall: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLettersSmall: {
    ...typography.small,
    color: colors.primaryDark,
    fontWeight: "700",
    fontSize: 16,
  },
  paymentLabel: {
    ...typography.bodyMedium,
    color: colors.text,
    textAlign: "center",
    marginBottom: spacing.md,
    fontWeight: "600",
  },
  amountLabel: {
    ...typography.small,
    color: colors.textSecondary,
    fontWeight: "700",
    marginBottom: spacing.sm,
    textTransform: "uppercase",
    fontSize: 11,
    letterSpacing: 0.4,
  },
  amountInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  currencySymbol: {
    ...typography.bodyMedium,
    color: colors.text,
    fontWeight: "700",
    fontSize: 18,
    marginRight: spacing.xs,
  },
  amountInput: {
    flex: 1,
    paddingVertical: spacing.md,
    ...typography.bodyMedium,
    color: colors.text,
    fontSize: 20,
    fontWeight: "600",
  },
  maxLabel: {
    ...typography.small,
    color: colors.textSecondary,
    fontSize: 12,
    marginBottom: spacing.lg,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  infoText: {
    ...typography.small,
    color: colors.text,
    flex: 1,
    lineHeight: 18,
    fontSize: 13,
  },
  modalFooter: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
