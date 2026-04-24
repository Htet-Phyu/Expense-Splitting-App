import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import AddExpenseSplitModal from "../components/AddExpenseSplitModal";
import PrimaryButton from "../components/PrimaryButton";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";
import { formatMoney } from "../utils/money";

const DUMMY_SHARE = 1;

const SPLIT_METHOD_LABEL = {
  EQUAL: "Equal",
  EXACT: "Exact amount",
  PERCENTAGE: "Percentage",
  SHARES: "Shares",
  ADJUSTMENT: "Adjustment",
};

function hasValidAmount(amountStr) {
  const t = Number(amountStr);
  return amountStr.trim() !== "" && !Number.isNaN(t) && t > 0;
}

function toolbarDateLabel(iso) {
  const today = new Date().toISOString().slice(0, 10);
  if (iso === today) return "Today";
  try {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

function normalizeAmountString(n) {
  return round2(n).toFixed(2);
}

function buildEqualShares(participantIds, totalAmount) {
  const count = participantIds.length;
  if (!count) return {};
  const totalCents = Math.round(Number(totalAmount) * 100);
  const base = Math.floor(totalCents / count);
  const remainder = totalCents % count;

  const out = {};
  participantIds.forEach((id, index) => {
    const cents = base + (index < remainder ? 1 : 0);
    out[id] = (cents / 100).toFixed(2);
  });
  return out;
}

function normalizeUnequalShares(participantIds, customShares, totalAmount) {
  const values = participantIds.map((id) => round2(customShares[id]));
  const total = round2(totalAmount);

  if (!participantIds.length) return {};
  if (values.some((v) => Number.isNaN(v) || v < 0)) {
    throw new Error("Enter a non-negative amount for each included person.");
  }

  let running = 0;
  const out = {};

  participantIds.forEach((id, index) => {
    if (index === participantIds.length - 1) {
      out[id] = normalizeAmountString(total - running);
      return;
    }
    const value = round2(customShares[id]);
    running = round2(running + value);
    out[id] = normalizeAmountString(value);
  });

  const finalSum = round2(
    Object.values(out).reduce((sum, value) => sum + Number(value), 0)
  );

  if (Math.abs(finalSum - total) > 0.01) {
    throw new Error(`Shares should add up to ${formatMoney(total)}.`);
  }

  return out;
}

function toBackendSplitType(splitMethod) {
  return splitMethod === "EQUAL" ? "EQUAL" : "UNEQUAL";
}

export default function AddExpenseScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isP2P = route.params?.ledgerType === "DIRECT" || route.params?.p2p === true;
  const isGroupLedger = route.params?.ledgerType === "GROUP" || (!isP2P && !!route.params?.groupId);
  const p2pPeerUserId = route.params?.p2pPeerUserId;
  const noteRef = useRef(null);
  const scrollRef = useRef(null);
  const postSaveNavTimer = useRef(null);

  useEffect(
    () => () => {
      if (postSaveNavTimer.current) clearTimeout(postSaveNavTimer.current);
    },
    []
  );

  const [groups, setGroups] = useState([]);
  const [groupMembers, setGroupMembers] = useState([]);
  const [groupPickerOpen, setGroupPickerOpen] = useState(false);
  const [splitModalOpen, setSplitModalOpen] = useState(false);
  const [groupId, setGroupId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [pickerDate, setPickerDate] = useState(() => new Date());
  const [notes, setNotes] = useState("");
  const [receiptPreview, setReceiptPreview] = useState(null);
  const [receiptBase64, setReceiptBase64] = useState(null);
  const [splitMethod, setSplitMethod] = useState("EQUAL");
  const [selectedParticipantIds, setSelectedParticipantIds] = useState([]);
  const [customShares, setCustomShares] = useState({});
  const [paidByUserId, setPaidByUserId] = useState(() => user?.id || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadGroups = useCallback(async () => {
    try {
      const g = await api.getGroups();
      setGroups(g || []);
    } catch {
      setGroups([]);
    }
  }, []);

  const loadMembers = useCallback(async (gid) => {
    if (!gid) {
      setGroupMembers([]);
      return;
    }
    try {
      const m = await api.getGroupMembers(gid);
      setGroupMembers(m || []);
    } catch {
      setGroupMembers([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadGroups();
    }, [loadGroups])
  );

  useFocusEffect(
    useCallback(() => {
      const direct = route.params?.ledgerType === "DIRECT" || route.params?.p2p === true;
      const gid = route.params?.groupId;
      if (direct) {
        setGroupId("");
      } else if (gid) {
        setGroupId(gid);
      } else {
        setGroupId("");
      }
    }, [route.params?.groupId, route.params?.ledgerType, route.params?.p2p])
  );

  useEffect(() => {
    loadMembers(groupId);
  }, [groupId, loadMembers]);

  useEffect(() => {
    setCustomShares({});
  }, [groupId]);

  const dedupedMembers = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const m of groupMembers) {
      if (!m?.userId || seen.has(m.userId)) continue;
      seen.add(m.userId);
      out.push(m);
    }
    return out;
  }, [groupMembers]);

  const membersForSplitModal = useMemo(() => {
    if (!isP2P || !user?.id) return dedupedMembers;
    const peerId = p2pPeerUserId || dedupedMembers.find((m) => m.userId !== user.id)?.userId;
    if (!peerId) return [];
    const allow = new Set([user.id, peerId]);
    const picked = dedupedMembers.filter((m) => allow.has(m.userId));
    if (picked.length === 2) {
      const byId = new Map(picked.map((m) => [m.userId, m]));
      return [user.id, peerId].map((id) => byId.get(id)).filter(Boolean);
    }
    const peerLabel = route.params?.peerDisplayName || route.params?.groupName || "Friend";
    return [
      { userId: user.id, userName: user.name || user.email || "You", userEmail: user.email || "" },
      { userId: peerId, userName: peerLabel, userEmail: "" },
    ];
  }, [isP2P, user, p2pPeerUserId, dedupedMembers, route.params?.peerDisplayName, route.params?.groupName]);

  useEffect(() => {
    if (isP2P && user?.id) {
      const peerId = p2pPeerUserId || dedupedMembers.find((m) => m.userId !== user.id)?.userId;
      if (peerId) {
        setSelectedParticipantIds([user.id, peerId]);
      } else if (dedupedMembers.length > 0) {
        setSelectedParticipantIds([]);
      }
      return;
    }
    if (dedupedMembers.length === 0) {
      if (!isP2P) setSelectedParticipantIds([]);
      return;
    }
    const allowed = new Set(dedupedMembers.map((m) => m.userId));
    setSelectedParticipantIds((prev) => {
      const filtered = prev.filter((id) => allowed.has(id));
      if (filtered.length === 0) return dedupedMembers.map((m) => m.userId);
      if (filtered.length !== prev.length) return filtered;
      if (prev.length === 0) return dedupedMembers.map((m) => m.userId);
      return prev;
    });
  }, [dedupedMembers, isP2P, user?.id, p2pPeerUserId]);

  useEffect(() => {
    if (!user?.id) return;
    if (!isP2P && !groupId) return;
    if (isP2P && selectedParticipantIds.length === 0) return;
    setPaidByUserId((prev) => {
      if (selectedParticipantIds.length === 0) return user.id;
      if (selectedParticipantIds.includes(prev)) return prev;
      if (selectedParticipantIds.includes(user.id)) return user.id;
      return selectedParticipantIds[0];
    });
  }, [groupId, user?.id, selectedParticipantIds, isP2P]);

  const selectedGroup = groups.find((g) => g.id === groupId);

  const ledgerTitle = useMemo(
    () => route.params?.groupName || selectedGroup?.name || selectedGroup?.displayName || "",
    [route.params?.groupName, selectedGroup?.name, selectedGroup?.displayName]
  );

  const contextChipLabel = useMemo(() => {
    if (isP2P) return ledgerTitle || "One-on-one";
    return ledgerTitle ? `All of ${ledgerTitle}` : "Choose group";
  }, [isP2P, ledgerTitle]);

  const youAndLedgerLine = useMemo(() => {
    if (!ledgerTitle) return null;
    if (isP2P) return `You and ${ledgerTitle}`;
    return `You and all of ${ledgerTitle}`;
  }, [isP2P, ledgerTitle]);

  const memberById = useMemo(() => {
    const m = {};
    for (const mem of dedupedMembers) {
      if (mem?.userId) m[mem.userId] = mem;
    }
    for (const mem of membersForSplitModal) {
      if (mem?.userId) m[mem.userId] = { ...m[mem.userId], ...mem };
    }
    return m;
  }, [dedupedMembers, membersForSplitModal]);

  const paidByName = memberById[paidByUserId]?.userName || memberById[paidByUserId]?.userEmail || "Choose who paid";

  const totalNum = Number(amount);
  const amountOk = hasValidAmount(amount);
  const perPersonEqual =
    amountOk && selectedParticipantIds.length > 0 ? totalNum / selectedParticipantIds.length : 0;

  const mainSplitSummary = useMemo(() => {
    if (selectedParticipantIds.length === 0) {
      return "Open split options to choose who is included.";
    }
    const who = paidByName.length > 18 ? `${paidByName.slice(0, 16)}…` : paidByName;
    if (!amountOk) {
      return `Paid by ${who} · ${SPLIT_METHOD_LABEL[splitMethod] || "Split"} · add an amount to preview`;
    }
    if (splitMethod === "EQUAL") {
      return `Paid by ${who} · equal · ~${formatMoney(perPersonEqual)} × ${selectedParticipantIds.length}`;
    }
    return `Paid by ${who} · ${SPLIT_METHOD_LABEL[splitMethod] || "custom"} · ${selectedParticipantIds.length} people`;
  }, [selectedParticipantIds.length, paidByName, amountOk, splitMethod, perPersonEqual]);

  const splitChipTitle = useMemo(() => {
    if (selectedParticipantIds.length === 0) return "Choose who is included";
    const who = paidByName.length > 22 ? `${paidByName.slice(0, 20)}…` : paidByName;
    return `Paid by ${who} · ${SPLIT_METHOD_LABEL[splitMethod] || "custom split"}`;
  }, [selectedParticipantIds.length, paidByName, splitMethod]);


  const openDateModal = () => {
    const d = new Date(`${expenseDate}T12:00:00`);
    setPickerDate(Number.isNaN(d.getTime()) ? new Date() : d);
    setDateModalOpen(true);
  };

  const openGroupPicker = () => {
    if (isP2P) return;
    setGroupPickerOpen(true);
  };

  const pickReceipt = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Allow photo access to attach a receipt.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.45,
      base64: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setReceiptPreview(a.uri);
    const mime = a.mimeType || "image/jpeg";
    setReceiptBase64(a.base64 ? `data:${mime};base64,${a.base64}` : null);
  };

  const clearReceipt = () => {
    setReceiptPreview(null);
    setReceiptBase64(null);
  };

  const buildUnequalParticipants = () => {
    return selectedParticipantIds.map((userId) => {
      const raw = String(customShares[userId] ?? "").trim();
      const n = raw === "" ? 0 : Number(raw);
      return { userId, shareAmount: Number.isNaN(n) ? 0 : n };
    });
  };

  const openSplitOptions = () => {
    if (!hasValidAmount(amount)) {
      if (!isP2P && groupId.trim()) {
        if (dedupedMembers.length === 0) {
          Alert.alert(
            "Members",
            "This group's members are not loaded yet. Wait a moment, or return to the group and try again."
          );
          return;
        }
        setSplitModalOpen(true);
        return;
      }
      Alert.alert("Amount needed", "Enter the expense amount before choosing split options.");
      return;
    }
    if (isP2P && membersForSplitModal.length < 2) {
      Alert.alert(
        "Still loading",
        "We could not load both people for this expense yet. Wait a moment, or go back and try again."
      );
      return;
    }
    setSplitModalOpen(true);
  };

  const handleSave = async () => {
    setError("");
    const total = Number(amount);
    if (isGroupLedger && !groupId.trim()) {
      setError("Pick a group, describe the expense, and enter a positive amount.");
      return;
    }
    if (isP2P && groupId.trim()) {
      setError("This expense is direct only. Go back and pick a ledger again.");
      return;
    }
    if (isP2P && !p2pPeerUserId) {
      setError("Missing friend for this expense. Go back and choose someone again.");
      return;
    }
    if (!description.trim() || !hasValidAmount(amount)) {
      setError("Describe the expense and enter a positive amount.");
      return;
    }
    if (selectedParticipantIds.length === 0) {
      setError("Choose who is sharing this expense.");
      return;
    }
    if (!selectedParticipantIds.includes(paidByUserId)) {
      setError("The person who paid must be included in the split.");
      return;
    }
    if (isP2P && user?.id) {
      const peerId = p2pPeerUserId || dedupedMembers.find((m) => m.userId !== user.id)?.userId;
      if (peerId) {
        const allowed = new Set([user.id, peerId]);
        const idsOk =
          selectedParticipantIds.length === 2 && selectedParticipantIds.every((id) => allowed.has(id));
        if (!idsOk) {
          setError("This expense can only include you and the other person. Open Split to fix who is included.");
          return;
        }
      }
    }

    let participants;
    const backendSplitType = splitMethod === "EQUAL" ? "EQUAL" : "UNEQUAL";

    if (backendSplitType === "EQUAL") {
      participants = selectedParticipantIds.map((userId) => ({ userId, shareAmount: DUMMY_SHARE }));
    } else {
      participants = buildUnequalParticipants().map((p) => ({
        userId: p.userId,
        shareAmount: Math.round(p.shareAmount * 100) / 100,
      }));
      if (participants.length !== selectedParticipantIds.length) {
        setError("Open split options and enter a share for each person included.");
        return;
      }
      if (participants.some((p) => p.shareAmount < 0 || Number.isNaN(p.shareAmount))) {
        setError("Shares cannot be negative.");
        return;
      }
      if (!participants.some((p) => p.shareAmount > 0)) {
        setError("At least one person needs a share greater than zero.");
        return;
      }
      const sum = participants.reduce((s, p) => s + Number(p.shareAmount), 0);
      if (Math.abs(sum - total) > 0.02) {
        setError(`Custom shares should add up to ${formatMoney(total)} (currently ${formatMoney(sum)}).`);
        return;
      }
    }

    const payload = {
      ledgerType: isP2P ? "DIRECT" : "GROUP",
      groupId: isP2P ? null : groupId.trim(),
      paidByUserId,
      description: description.trim(),
      amount: total,
      expenseDate,
      splitType: backendSplitType,
      participants,
      notes: notes.trim() || null,
      receiptImageBase64: receiptBase64 || null,
    };

    setSubmitting(true);
    try {
      await api.addExpense(payload);
      setDescription("");
      setAmount("");
      setNotes("");
      clearReceipt();
      setCustomShares({});
      if (isP2P && user?.id) {
        const peerId = p2pPeerUserId || dedupedMembers.find((m) => m.userId !== user.id)?.userId;
        setSelectedParticipantIds(peerId ? [user.id, peerId] : []);
      } else if (dedupedMembers.length) {
        setSelectedParticipantIds(dedupedMembers.map((m) => m.userId));
      } else {
        setSelectedParticipantIds([]);
      }
      setPaidByUserId(user.id);
      showToast("Expense saved. Balances are updated.", "success", 3200);
      const finishNav = () => {
        if (route.params?.fromFriendFlow || route.params?.fromGroupFlow) {
          navigation.goBack();
          return;
        }
        const tabNav = navigation.getParent();
        if (tabNav) {
          tabNav.navigate("Home");
        } else {
          navigation.popToTop();
        }
      };
      if (postSaveNavTimer.current) clearTimeout(postSaveNavTimer.current);
      postSaveNavTimer.current = setTimeout(finishNav, 2800);
    } catch (e) {
      const msg = e.message || "Could not add expense";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setSubmitting(false);
    }
  };

  const groupToolbarLabel = useMemo(() => {
    const raw = ledgerTitle || (isP2P ? "Pair" : "Group");
    if (isP2P) return raw.length > 14 ? `${raw.slice(0, 12)}…` : raw;
    return ledgerTitle ? (ledgerTitle.length > 12 ? `All of ${ledgerTitle.slice(0, 10)}…` : `All of ${ledgerTitle}`) : "Group";
  }, [ledgerTitle, isP2P]);

  return (
    <SafeAreaView style={[screenStyles.safe, styles.screenBg]} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={64}>
        <View style={styles.minHeader}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.headerIconBtn}
            hitSlop={12}
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={26} color={colors.textSecondary} />
          </Pressable>
          <Text style={styles.minHeaderTitle}>Add expense</Text>
          <View style={styles.headerRightSpacer} />
        </View>

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.scroll, styles.scrollContent]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!!error && <Text style={[screenStyles.error, styles.errorBanner]}>{error}</Text>}

          {/* Context: Who is this with? */}
          <View style={styles.contextSection}>
            <Text style={styles.sectionLabel}>With you and:</Text>
            <Pressable
              style={[styles.contextPill, isP2P && styles.contextPillStatic]}
              onPress={openGroupPicker}
              disabled={isP2P}
              accessibilityRole="button"
              accessibilityLabel={isP2P ? contextChipLabel : "Choose group"}
            >
              <View style={styles.pillContent}>
                <View style={styles.pillAvatar} />
                <View style={styles.pillText}>
                  <Text style={styles.pillTitle} numberOfLines={1}>
                    {contextChipLabel}
                  </Text>
                  {youAndLedgerLine && (
                    <Text style={styles.pillSubtitle} numberOfLines={1}>
                      {youAndLedgerLine}
                    </Text>
                  )}
                </View>
              </View>
              {!isP2P && <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />}
            </Pressable>
          </View>

          {/* Main form fields */}
          <View style={styles.formSection}>
            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>What for?</Text>
              <TextInput
                style={styles.descriptionInput}
                value={description}
                onChangeText={setDescription}
                placeholder="e.g., Dinner, Coffee..."
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Description"
              />
            </View>

            <View style={styles.inputDivider} />

            <View style={styles.inputRow}>
              <Text style={styles.inputLabel}>How much?</Text>
              <TextInput
                style={styles.amountField}
                value={amount}
                onChangeText={setAmount}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                keyboardType="decimal-pad"
                accessibilityLabel="Amount"
              />
            </View>
          </View>

          {/* Split preview */}
          <Pressable style={styles.splitCard} onPress={openSplitOptions} accessibilityRole="button" accessibilityLabel="Open split options">
            <View style={styles.splitLeft}>
              <Text style={styles.splitLabel}>Split</Text>
              <Text style={styles.splitSummary} numberOfLines={1}>
                {splitChipTitle}
              </Text>
            </View>
            <View style={styles.splitRight}>
              <Ionicons name="chevron-forward" size={20} color={colors.primary} />
            </View>
          </Pressable>

          {/* When and who */}
          <View style={styles.detailsSection}>
            <Pressable style={styles.detailRow} onPress={openDateModal}>
              <Ionicons name="calendar-outline" size={20} color={colors.textSecondary} />
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Date</Text>
                <Text style={styles.detailValue}>{toolbarDateLabel(expenseDate)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </Pressable>

            <View style={styles.detailDivider} />

            <Pressable style={styles.detailRow} onPress={openGroupPicker} disabled={isP2P}>
              <Ionicons
                name={isP2P ? "person-outline" : "people-outline"}
                size={20}
                color={colors.textSecondary}
              />
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>{isP2P ? "With" : "Group"}</Text>
                <Text style={[styles.detailValue, isP2P && styles.detailValueDisabled]}>
                  {groupToolbarLabel}
                </Text>
              </View>
              {!isP2P && <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />}
            </Pressable>

            {receiptPreview ? (
              <>
                <View style={styles.detailDivider} />
                <Pressable style={styles.detailRow} onPress={clearReceipt}>
                  <Ionicons name="image" size={20} color={colors.textSecondary} />
                  <View style={styles.detailContent}>
                    <Text style={styles.detailLabel}>Receipt</Text>
                    <Text style={styles.detailValue}>Attached</Text>
                  </View>
                  <Ionicons name="close" size={20} color={colors.textMuted} />
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.detailDivider} />
                <Pressable style={styles.detailRow} onPress={pickReceipt}>
                  <Ionicons name="camera-outline" size={20} color={colors.textSecondary} />
                  <View style={styles.detailContent}>
                    <Text style={styles.detailLabel}>Receipt</Text>
                    <Text style={styles.detailValue}>Optional</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                </Pressable>
              </>
            )}
          </View>

          {/* Notes */}
          {notes.trim() || true ? (
            <View style={styles.notesSection}>
              <Text style={styles.notesLabel}>Notes</Text>
              <TextInput
                ref={noteRef}
                style={styles.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="Add a note (optional)"
                placeholderTextColor={colors.textMuted}
                multiline
              />
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.actionBar}>
          <PrimaryButton title="Save" onPress={handleSave} loading={submitting} style={styles.saveBtn} />
        </View>
      </KeyboardAvoidingView>

      {Platform.OS === "android" && dateModalOpen ? (
        <DateTimePicker
          value={pickerDate}
          mode="date"
          display="default"
          onChange={(event, d) => {
            setDateModalOpen(false);
            if (d) {
              setPickerDate(d);
              setExpenseDate(d.toISOString().slice(0, 10));
            }
          }}
        />
      ) : null}

      <Modal visible={dateModalOpen && Platform.OS === "ios"} animationType="fade" transparent>
        <Pressable style={styles.modalBackdrop} onPress={() => setDateModalOpen(false)}>
          <Pressable style={styles.dateModalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Expense date</Text>
            <DateTimePicker
              value={pickerDate}
              mode="date"
              display="spinner"
              onChange={(_, d) => {
                if (d) setPickerDate(d);
              }}
            />
            <PrimaryButton
              title="Save date"
              onPress={() => {
                setExpenseDate(pickerDate.toISOString().slice(0, 10));
                setDateModalOpen(false);
              }}
            />
            <PrimaryButton title="Cancel" variant="outline" onPress={() => setDateModalOpen(false)} style={styles.dateCancel} />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={groupPickerOpen} animationType="slide" transparent>
        <Pressable style={styles.modalBackdrop} onPress={() => setGroupPickerOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Choose group</Text>
            <ScrollView style={styles.modalList}>
              {groups.length === 0 ? (
                <Text style={styles.emptyGroups}>No groups yet. Create one under Groups.</Text>
              ) : (
                groups.map((g) => (
                  <Pressable
                    key={g.id}
                    style={styles.groupOption}
                    onPress={() => {
                      setGroupId(g.id);
                      setGroupPickerOpen(false);
                      setSelectedParticipantIds([]);
                      setCustomShares({});
                    }}
                  >
                    <Text style={styles.groupOptionText}>
                      {g.name || g.displayName ? `All of ${g.name || g.displayName}` : "Group"}
                    </Text>
                    {g.id === groupId && <Ionicons name="checkmark" size={22} color={colors.primary} />}
                  </Pressable>
                ))
              )}
            </ScrollView>
            <PrimaryButton title="Close" variant="outline" onPress={() => setGroupPickerOpen(false)} />
          </Pressable>
        </Pressable>
      </Modal>

      <AddExpenseSplitModal
        visible={splitModalOpen}
        onClose={() => setSplitModalOpen(false)}
        user={user}
        uniqueMembers={membersForSplitModal}
        isP2P={isP2P}
        amount={amount}
        paidByUserId={paidByUserId}
        setPaidByUserId={setPaidByUserId}
        splitMethod={splitMethod}
        setSplitMethod={setSplitMethod}
        selectedParticipantIds={selectedParticipantIds}
        setSelectedParticipantIds={setSelectedParticipantIds}
        customShares={customShares}
        setCustomShares={setCustomShares}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screenBg: { backgroundColor: colors.background },
  flex: { flex: 1 },
  minHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerIconBtn: { width: 40, alignItems: "flex-start" },
  headerRightSpacer: { width: 40 },
  minHeaderTitle: { fontSize: 17, fontWeight: "600", color: colors.text, flex: 1, textAlign: "center" },
  scroll: { paddingHorizontal: spacing.lg },
  scrollContent: { paddingTop: spacing.md, paddingBottom: spacing.lg + 80 },
  errorBanner: { marginBottom: spacing.lg },

  /* Context section */
  contextSection: { marginBottom: spacing.lg, gap: spacing.sm },
  sectionLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary, paddingHorizontal: spacing.sm },
  contextPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
  },
  contextPillStatic: { opacity: 1 },
  pillContent: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md },
  pillAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primaryMuted },
  pillText: { flex: 1 },
  pillTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  pillSubtitle: { fontSize: 12, fontWeight: "400", color: colors.textSecondary, marginTop: spacing.xs },

  /* Form section */
  formSection: { marginBottom: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: "hidden" },
  inputRow: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  inputLabel: { fontSize: 15, fontWeight: "500", color: colors.text, width: 80 },
  descriptionInput: { flex: 1, fontSize: 15, fontWeight: "400", color: colors.text, textAlign: "right", minHeight: 24 },
  amountField: { flex: 1, fontSize: 28, fontWeight: "700", color: colors.text, textAlign: "right", minHeight: 36, fontVariant: ["tabular-nums"] },
  inputDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.lg },

  /* Split card */
  splitCard: {
    marginBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primary,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  splitLeft: { flex: 1 },
  splitLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: spacing.xs },
  splitSummary: { fontSize: 15, fontWeight: "600", color: colors.primary },
  splitRight: { alignItems: "center" },

  /* Details section */
  detailsSection: { marginBottom: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: "hidden" },
  detailRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  detailContent: { flex: 1 },
  detailLabel: { fontSize: 12, fontWeight: "500", color: colors.textSecondary },
  detailValue: { fontSize: 15, fontWeight: "500", color: colors.text, marginTop: spacing.xs },
  detailValueDisabled: { color: colors.textMuted, fontStyle: "italic" },
  detailDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.lg },

  /* Notes section */
  notesSection: { marginBottom: spacing.lg, gap: spacing.sm },
  notesLabel: { fontSize: 12, fontWeight: "600", color: colors.textSecondary, paddingHorizontal: spacing.sm },
  notesInput: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    fontSize: 15,
    fontWeight: "400",
    color: colors.text,
    minHeight: 80,
    textAlignVertical: "top",
  },

  /* Action bar */
  actionBar: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  saveBtn: {},

  /* Modals */
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, maxHeight: "75%" },
  modalTitle: { fontSize: 18, fontWeight: "700", marginBottom: spacing.md, color: colors.text },
  modalList: { marginBottom: spacing.md, maxHeight: 320 },
  dateModalSheet: { backgroundColor: colors.surface, marginHorizontal: spacing.lg, borderRadius: radius.lg, padding: spacing.lg },
  dateCancel: { marginTop: spacing.sm },
  groupOption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  groupOptionText: { fontSize: 15, fontWeight: "500", color: colors.text, flex: 1 },
  emptyGroups: { fontSize: 15, fontWeight: "400", color: colors.textSecondary, paddingVertical: spacing.lg },
});
