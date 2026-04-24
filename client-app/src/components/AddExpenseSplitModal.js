import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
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
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "../theme/theme";
import { formatMoney } from "../utils/money";

function initials(name) {
  if (!name) return "?";
  return name.trim().slice(0, 1).toUpperCase();
}

function hasValidAmount(amountStr) {
  const t = Number(amountStr);
  return amountStr.trim() !== "" && !Number.isNaN(t) && t > 0;
}

// Build equal dollar amounts as strings. First (rem) participants each get 1 extra cent.
function buildEqual(participantIds, totalAmount) {
  const count = participantIds.length;
  if (!count) return {};
  const totalCents = Math.round(Number(totalAmount) * 100);
  const base = Math.floor(totalCents / count);
  const rem = totalCents % count;
  const out = {};
  participantIds.forEach((id, i) => {
    out[id] = ((base + (i < rem ? 1 : 0)) / 100).toFixed(2);
  });
  return out;
}

// Build equal percentages that sum to 100%. Last participant absorbs the centi-percent remainder.
function buildEqualPcts(participantIds) {
  const count = participantIds.length;
  if (!count) return {};
  const totalCentiPct = 10000; // 100.00% × 100
  const base = Math.floor(totalCentiPct / count);
  const rem = totalCentiPct % count;
  const out = {};
  participantIds.forEach((id, i) => {
    out[id] = ((base + (i === count - 1 ? rem : 0)) / 100).toFixed(2);
  });
  return out;
}

// Compute dollar amounts from a percentage map. Last participant absorbs the cent remainder.
function dollarFromPcts(participantIds, pcts, totalAmount) {
  const totalCents = Math.round(Number(totalAmount) * 100);
  const out = {};
  let runningCents = 0;
  participantIds.forEach((id, i) => {
    if (i === participantIds.length - 1) {
      out[id] = ((totalCents - runningCents) / 100).toFixed(2);
    } else {
      const pct = Number(String(pcts[id] ?? "0").trim() || 0);
      const cents = Math.round(totalCents * pct / 100);
      out[id] = (cents / 100).toFixed(2);
      runningCents += cents;
    }
  });
  return out;
}

// Distribute an amount evenly across ids. Last id absorbs the cent remainder.
function distributeAmount(ids, remainingAmount) {
  if (!ids.length) return {};
  const totalCents = Math.round(Number(remainingAmount) * 100);
  const base = Math.floor(totalCents / ids.length);
  const rem = totalCents % ids.length;
  const out = {};
  ids.forEach((id, i) => {
    out[id] = ((base + (i === ids.length - 1 ? rem : 0)) / 100).toFixed(2);
  });
  return out;
}

export default function AddExpenseSplitModal({
  visible,
  onClose,
  user,
  uniqueMembers,
  isP2P,
  amount,
  paidByUserId,
  setPaidByUserId,
  splitMethod,
  setSplitMethod,
  selectedParticipantIds,
  setSelectedParticipantIds,
  customShares,
  setCustomShares,
}) {
  const [payerSheetOpen, setPayerSheetOpen] = useState(false);
  const [activePreset, setActivePreset] = useState(null);
  const [percentageShares, setPercentageShares] = useState({});
  const [shareUnits, setShareUnits] = useState({});
  const [adjustments, setAdjustments] = useState({});
  // Track which participant fields the user has manually edited for auto-fill logic.
  const [lockedExactIds, setLockedExactIds] = useState(new Set());
  const [lockedPctIds, setLockedPctIds] = useState(new Set());
  const [lockedAdjIds, setLockedAdjIds] = useState(new Set());
  const amountNum = Number(amount);
  const amountOk = hasValidAmount(amount);
  const evenAmount = amountOk && selectedParticipantIds.length > 0 ? amountNum / selectedParticipantIds.length : 0;

  // Initialize auxiliary state only when the modal transitions from closed → open.
  // Using a ref gate so mid-session state changes do not trigger re-initialization.
  const prevVisibleRef = useRef(false);
  useEffect(() => {
    if (!visible) {
      prevVisibleRef.current = false;
      return;
    }
    if (prevVisibleRef.current) return; // already open — do not re-init
    prevVisibleRef.current = true;

    setActivePreset(null);
    setLockedExactIds(new Set());
    setLockedPctIds(new Set());
    setLockedAdjIds(new Set());
    if (!amountOk || selectedParticipantIds.length === 0) return;

    if (splitMethod === "PERCENTAGE") {
      // Derive displayed percentages from current customShares on open.
      const pcts = {};
      for (const id of selectedParticipantIds) {
        const val = Number(String(customShares[id] ?? "").trim() || 0);
        pcts[id] = amountNum > 0 ? ((val / amountNum) * 100).toFixed(2) : "0.00";
      }
      setPercentageShares(pcts);
      return;
    }
    if (splitMethod === "SHARES") {
      const next = {};
      for (const id of selectedParticipantIds) {
        next[id] = String(shareUnits[id] ?? "1");
      }
      setShareUnits(next);
      return;
    }
    if (splitMethod === "ADJUSTMENT") {
      const adjs = {};
      for (const id of selectedParticipantIds) {
        const val = Number(String(customShares[id] ?? "").trim() || evenAmount);
        adjs[id] = (val - evenAmount).toFixed(2);
      }
      setAdjustments(adjs);
    }
  }, [visible]); // intentional: only init on open, not on mid-session state changes

  const memberById = useMemo(() => {
    const m = {};
    for (const mem of uniqueMembers) {
      m[mem.userId] = mem;
    }
    return m;
  }, [uniqueMembers]);

  const payerChoices = useMemo(
    () => uniqueMembers.filter((mem) => selectedParticipantIds.includes(mem.userId)),
    [uniqueMembers, selectedParticipantIds]
  );

  const getDisplayName = (userId) => {
    if (userId === user?.id) return "You";
    return memberById[userId]?.userName || memberById[userId]?.userEmail || "Member";
  };

  const paidByName =
    paidByUserId === user?.id ? "You" : memberById[paidByUserId]?.userName || memberById[paidByUserId]?.userEmail || "Choose who paid";

  const other = useMemo(() => uniqueMembers.find((m) => m.userId !== user?.id), [uniqueMembers, user?.id]);
  const otherName = other?.userName || other?.userEmail || "Other person";
  const half = amountOk && selectedParticipantIds.length > 0 ? amountNum / 2 : 0;

  const applyComputedShares = (next) => {
    const normalized = {};
    for (const id of selectedParticipantIds) {
      normalized[id] = String(next[id] ?? "");
    }
    setCustomShares(normalized);
  };

  const applyYouEqual = () => {
    if (!user?.id || !other) return;
    setPaidByUserId(user.id);
    setSplitMethod("EQUAL");
    setSelectedParticipantIds(uniqueMembers.map((m) => m.userId));
    setCustomShares({});
    setActivePreset("Y_EQ");
  };

  const applyYouOwedFull = () => {
    if (!user?.id || !other) return;
    if (!amountOk) {
      Alert.alert("Amount needed", "Enter the expense total on the main screen first.");
      return;
    }
    setPaidByUserId(user.id);
    setSplitMethod("EXACT");
    setSelectedParticipantIds(uniqueMembers.map((m) => m.userId));
    setCustomShares({
      [user.id]: "0.00",
      [other.userId]: amountNum.toFixed(2),
    });
    setActivePreset("Y_FULL");
  };

  const applyOtherEqual = () => {
    if (!user?.id || !other) return;
    setPaidByUserId(other.userId);
    setSplitMethod("EQUAL");
    setSelectedParticipantIds(uniqueMembers.map((m) => m.userId));
    setCustomShares({});
    setActivePreset("O_EQ");
  };

  const applyOtherOwedFull = () => {
    if (!user?.id || !other) return;
    if (!amountOk) {
      Alert.alert("Amount needed", "Enter the expense total on the main screen first.");
      return;
    }
    setPaidByUserId(other.userId);
    setSplitMethod("EXACT");
    setSelectedParticipantIds(uniqueMembers.map((m) => m.userId));
    setCustomShares({
      [user.id]: amountNum.toFixed(2),
      [other.userId]: "0.00",
    });
    setActivePreset("O_FULL");
  };

  const applyGroupYouEqual = () => {
    if (!user?.id) return;
    setPaidByUserId(user.id);
    setSplitMethod("EQUAL");
    setCustomShares({});
    setActivePreset("G_Y_EQ");
  };

  const toggleParticipant = (id) => {
    if (isP2P) return;
    setActivePreset(null);
    const current = selectedParticipantIds;
    let next;
    if (current.includes(id)) {
      if (current.length <= 1) {
        Alert.alert("Keep someone on the bill", "Include at least one other person.");
        return;
      }
      next = current.filter((x) => x !== id);
    } else {
      next = [...current, id];
    }
    setSelectedParticipantIds(next);
    // Clear all locks when participant set changes — redistribute from scratch.
    setLockedExactIds(new Set());
    setLockedPctIds(new Set());
    setLockedAdjIds(new Set());
    if (!amountOk) return;
    if (splitMethod === "EXACT") {
      setCustomShares(buildEqual(next, amountNum));
    } else if (splitMethod === "PERCENTAGE") {
      const pcts = buildEqualPcts(next);
      setPercentageShares(pcts);
      setCustomShares(dollarFromPcts(next, pcts, amountNum));
    } else if (splitMethod === "SHARES") {
      const units = {};
      next.forEach((uid) => { units[uid] = shareUnits[uid] ?? "1"; });
      setShareUnits(units);
      const totalUnits = next.reduce((s, uid) => s + Number(units[uid] || 1), 0);
      const totalCents = Math.round(amountNum * 100);
      const computed = {};
      let runCents = 0;
      next.forEach((uid, i) => {
        if (i === next.length - 1) {
          computed[uid] = ((totalCents - runCents) / 100).toFixed(2);
        } else {
          const cents = Math.round(totalCents * Number(units[uid] || 1) / totalUnits);
          computed[uid] = (cents / 100).toFixed(2);
          runCents += cents;
        }
      });
      setCustomShares(computed);
    } else if (splitMethod === "ADJUSTMENT") {
      const adjs = {};
      next.forEach((uid) => { adjs[uid] = "0.00"; });
      setAdjustments(adjs);
      setCustomShares(buildEqual(next, amountNum));
    }
  };

  const selectMethod = (method) => {
    if (!amountOk) {
      Alert.alert("Amount needed", "Enter a valid expense total on the previous screen first.");
      return;
    }
    setSplitMethod(method);
    setActivePreset(null);
    // Clear all locks so the new method starts fresh.
    setLockedExactIds(new Set());
    setLockedPctIds(new Set());
    setLockedAdjIds(new Set());
    if (method === "EQUAL") {
      setCustomShares({});
      return;
    }
    if (method === "EXACT") {
      setCustomShares(buildEqual(selectedParticipantIds, amountNum));
      return;
    }
    if (method === "PERCENTAGE") {
      const pcts = buildEqualPcts(selectedParticipantIds);
      setPercentageShares(pcts);
      setCustomShares(dollarFromPcts(selectedParticipantIds, pcts, amountNum));
      return;
    }
    if (method === "SHARES") {
      const units = {};
      selectedParticipantIds.forEach((id) => { units[id] = "1"; });
      setShareUnits(units);
      setCustomShares(buildEqual(selectedParticipantIds, amountNum));
      return;
    }
    if (method === "ADJUSTMENT") {
      const adjs = {};
      selectedParticipantIds.forEach((id) => { adjs[id] = "0.00"; });
      setAdjustments(adjs);
      setCustomShares(buildEqual(selectedParticipantIds, amountNum));
    }
  };

  // EXACT: lock the edited person, auto-distribute remainder to unedited people.
  const updateExact = (id, rawValue) => {
    const newLocked = new Set(lockedExactIds);
    newLocked.add(id);
    setLockedExactIds(newLocked);
    const updated = {};
    selectedParticipantIds.forEach((pid) => { updated[pid] = customShares[pid] ?? "0.00"; });
    updated[id] = rawValue;
    let lockedSum = 0;
    for (const lid of newLocked) {
      lockedSum += Number(String(updated[lid] ?? "").trim() || 0);
    }
    const remaining = Math.max(0, amountNum - lockedSum);
    const unlockedIds = selectedParticipantIds.filter((pid) => !newLocked.has(pid));
    if (unlockedIds.length > 0) {
      const distributed = distributeAmount(unlockedIds, remaining);
      for (const uid of unlockedIds) updated[uid] = distributed[uid];
    }
    setCustomShares({ ...updated });
  };

  // PERCENTAGE: lock the edited person, auto-distribute remaining % to unedited people.
  const updatePercentage = (id, rawPct) => {
    const newLocked = new Set(lockedPctIds);
    newLocked.add(id);
    setLockedPctIds(newLocked);
    const updatedPcts = {};
    selectedParticipantIds.forEach((pid) => { updatedPcts[pid] = percentageShares[pid] ?? "0.00"; });
    updatedPcts[id] = rawPct;
    let lockedPctSum = 0;
    for (const lid of newLocked) {
      lockedPctSum += Number(String(updatedPcts[lid] ?? "").trim() || 0);
    }
    lockedPctSum = Math.min(lockedPctSum, 100);
    const remainingPct = Math.max(0, 100 - lockedPctSum);
    const unlockedIds = selectedParticipantIds.filter((pid) => !newLocked.has(pid));
    if (unlockedIds.length > 0) {
      const remainCentiPct = Math.round(remainingPct * 100);
      const baseCentiPct = Math.floor(remainCentiPct / unlockedIds.length);
      const extraCentiPct = remainCentiPct % unlockedIds.length;
      unlockedIds.forEach((uid, i) => {
        updatedPcts[uid] = ((baseCentiPct + (i === unlockedIds.length - 1 ? extraCentiPct : 0)) / 100).toFixed(2);
      });
    }
    setPercentageShares(updatedPcts);
    setCustomShares(dollarFromPcts(selectedParticipantIds, updatedPcts, amountNum));
  };

  // SHARES: recompute proportional dollar amounts whenever any unit changes.
  // Last participant absorbs the cent remainder for an exact total.
  const updateUnits = (id, value) => {
    const next = { ...shareUnits, [id]: value };
    setShareUnits(next);
    const totalUnits = selectedParticipantIds.reduce(
      (s, pid) => s + Number(String(next[pid] ?? "").trim() || 0),
      0
    );
    if (totalUnits <= 0) {
      const empty = {};
      selectedParticipantIds.forEach((pid) => { empty[pid] = "0.00"; });
      setCustomShares(empty);
      return;
    }
    const totalCents = Math.round(amountNum * 100);
    const computed = {};
    let runCents = 0;
    selectedParticipantIds.forEach((pid, i) => {
      if (i === selectedParticipantIds.length - 1) {
        computed[pid] = ((totalCents - runCents) / 100).toFixed(2);
      } else {
        const unitVal = Number(String(next[pid] ?? "").trim() || 0);
        const cents = Math.round(totalCents * unitVal / totalUnits);
        computed[pid] = (cents / 100).toFixed(2);
        runCents += cents;
      }
    });
    setCustomShares(computed);
  };

  // ADJUSTMENT: lock the edited person, auto-balance remaining adjustment across unedited people
  // so that sum(adjustments) = 0 and final totals always match the expense amount.
  const updateAdjustment = (id, value) => {
    const newLocked = new Set(lockedAdjIds);
    newLocked.add(id);
    setLockedAdjIds(newLocked);
    const currentEven = amountOk && selectedParticipantIds.length > 0
      ? amountNum / selectedParticipantIds.length
      : 0;
    const updatedAdjs = {};
    selectedParticipantIds.forEach((pid) => { updatedAdjs[pid] = adjustments[pid] ?? "0.00"; });
    updatedAdjs[id] = value;
    let lockedAdjSum = 0;
    for (const lid of newLocked) {
      lockedAdjSum += Number(String(updatedAdjs[lid] ?? "").trim() || 0);
    }
    const unlockedIds = selectedParticipantIds.filter((pid) => !newLocked.has(pid));
    if (unlockedIds.length > 0) {
      // Remaining adjustment needed so that sum(adjustments) = 0.
      const perUnlocked = (-lockedAdjSum) / unlockedIds.length;
      unlockedIds.forEach((uid) => { updatedAdjs[uid] = perUnlocked.toFixed(2); });
    }
    setAdjustments(updatedAdjs);
    // Compute final dollar amounts; last participant absorbs cent remainder.
    const totalCents = Math.round(amountNum * 100);
    const computed = {};
    let runningCents = 0;
    selectedParticipantIds.forEach((pid, i) => {
      if (i === selectedParticipantIds.length - 1) {
        computed[pid] = ((totalCents - runningCents) / 100).toFixed(2);
      } else {
        const adj = Number(String(updatedAdjs[pid] ?? "").trim() || 0);
        const cents = Math.round((currentEven + adj) * 100);
        computed[pid] = (cents / 100).toFixed(2);
        runningCents += cents;
      }
    });
    setCustomShares(computed);
  };

  const validateAndDone = () => {
    if (!amountOk) {
      if (!isP2P) {
        if (selectedParticipantIds.length === 0) {
          Alert.alert("People", "Include at least one person in the split.");
          return;
        }
        if (!selectedParticipantIds.includes(paidByUserId)) {
          Alert.alert("Payer", "The person who paid must be included in the split.");
          return;
        }
        onClose();
        return;
      }
      Alert.alert("Amount needed", "Enter a description and a positive amount before saving the split.");
      return;
    }
    if (selectedParticipantIds.length === 0) {
      Alert.alert("People", "Include at least one person in the split.");
      return;
    }
    if (!selectedParticipantIds.includes(paidByUserId)) {
      Alert.alert("Payer", "The person who paid must be included in the split.");
      return;
    }
    if (splitMethod !== "EQUAL") {
      let sum = 0;
      for (const id of selectedParticipantIds) {
        const raw = String(customShares[id] ?? "").trim();
        const n = Number(raw);
        if (raw === "" || Number.isNaN(n) || n < 0) {
          Alert.alert("Custom split", "Enter a non-negative amount for each person included.");
          return;
        }
        sum += n;
      }
      if (Math.abs(sum - amountNum) > 0.02) {
        Alert.alert(
          "Custom split",
          `Shares should add up to ${formatMoney(amountNum)} (currently ${formatMoney(sum)}).`
        );
        return;
      }
      let anyPos = false;
      for (const id of selectedParticipantIds) {
        if (Number(String(customShares[id] ?? "").trim() || 0) > 0) anyPos = true;
      }
      if (!anyPos) {
        Alert.alert("Custom split", "At least one person needs a share greater than zero.");
        return;
      }
      if (splitMethod === "PERCENTAGE") {
        const pctSum = selectedParticipantIds.reduce(
          (s, id) => s + Number(String(percentageShares[id] ?? "").trim() || 0),
          0
        );
        if (Math.abs(pctSum - 100) > 0.1) {
          Alert.alert("Percentage split", `Percentages should add up to 100% (currently ${pctSum.toFixed(2)}%).`);
          return;
        }
      }
      if (splitMethod === "SHARES") {
        const units = selectedParticipantIds.reduce(
          (s, id) => s + Number(String(shareUnits[id] ?? "").trim() || 0),
          0
        );
        if (units <= 0) {
          Alert.alert("Shares split", "Enter shares greater than zero.");
          return;
        }
      }
    }
    onClose();
  };

  const presetRow = (title, subtitle, subtitleTone, onPress, selected) => (
    <Pressable style={[styles.presetRow, selected && styles.presetRowOn]} onPress={onPress}>
      <View style={styles.presetRowLeft}>
        <Text style={styles.presetTitle}>{title}</Text>
        {!!subtitle && (
          <Text style={[styles.presetSub, subtitleTone === "owe" && styles.presetSubOwe]}>{subtitle}</Text>
        )}
      </View>
      {selected ? <Ionicons name="checkmark-circle" size={24} color={colors.primary} /> : null}
    </Pressable>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={0}
        >
          <View style={styles.header}>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={styles.headerAction}>Cancel</Text>
            </Pressable>
            <Text style={styles.headerTitle}>Split options</Text>
            <Pressable onPress={validateAndDone} hitSlop={12}>
              <Text style={styles.headerAction}>Done</Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!amountOk ? (
              <Text style={styles.warnBanner}>Enter a valid amount on the main screen to use every split option.</Text>
            ) : null}

            <Text style={styles.sectionLabel}>{isP2P ? "Paid by (you or your friend)" : "Paid by"}</Text>
            <Pressable
              style={styles.paidByRow}
              onPress={() => payerChoices.length > 0 && setPayerSheetOpen(true)}
              disabled={payerChoices.length === 0}
            >
              <View style={styles.avatarSm}>
                <Text style={styles.avatarSmText}>{initials(paidByName)}</Text>
              </View>
              <Text style={styles.paidByText}>
                Paid by <Text style={styles.paidByBold}>{paidByName}</Text>
              </Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </Pressable>

            {selectedParticipantIds.length > 0 ? (
              <View style={styles.avatarStrip}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.avatarStripInner}>
                  {selectedParticipantIds.map((id) => (
                    <View key={id} style={styles.avatarStripItem}>
                      <View style={styles.avatarMd}>
                        <Text style={styles.avatarMdText}>{initials(getDisplayName(id))}</Text>
                      </View>
                      <Text style={styles.avatarStripName} numberOfLines={1}>
                        {getDisplayName(id)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {isP2P ? (
              !other ? (
                <Text style={styles.warnBanner}>Loading both people for this one-on-one expense…</Text>
              ) : (
                <>
                  <Text style={styles.sectionLabel}>How to split</Text>
                  <Text style={styles.sectionHint}>Pick a preset or switch to custom amounts below.</Text>
                  {presetRow(
                    "You paid, split equally",
                    amountOk ? `${otherName} owes you ${formatMoney(half)}` : "",
                    "owed",
                    applyYouEqual,
                    activePreset === "Y_EQ"
                  )}
                  {presetRow(
                    "You are owed the full amount",
                    amountOk ? `${otherName} owes you ${formatMoney(amountNum)}` : "",
                    "owed",
                    applyYouOwedFull,
                    activePreset === "Y_FULL"
                  )}
                  {presetRow(
                    `${otherName} paid, split equally`,
                    amountOk ? `You owe ${otherName} ${formatMoney(half)}` : "",
                    "owe",
                    applyOtherEqual,
                    activePreset === "O_EQ"
                  )}
                  {presetRow(
                    `${otherName} is owed the full amount`,
                    amountOk ? `You owe ${otherName} ${formatMoney(amountNum)}` : "",
                    "owe",
                    applyOtherOwedFull,
                    activePreset === "O_FULL"
                  )}
                </>
              )
            ) : (
              <>
                <Text style={styles.sectionLabel}>Group split</Text>
                <Text style={styles.sectionHint}>Equal divides the cost across everyone you include.</Text>
                {presetRow(
                  "You paid, split equally among selected",
                  amountOk && selectedParticipantIds.length > 0
                    ? `~${formatMoney(amountNum / selectedParticipantIds.length)} per person`
                    : "",
                  "owed",
                  applyGroupYouEqual,
                  activePreset === "G_Y_EQ"
                )}
              </>
            )}

            <Text style={[styles.sectionLabel, styles.sectionSpaced]}>Selected method</Text>
            <View style={styles.methodTitleCard}>
              <Text style={styles.methodTitleText}>
                {{
                  EQUAL: "Equal split",
                  EXACT: "Exact amount split",
                  PERCENTAGE: "Percentage split",
                  SHARES: "Shares split",
                  ADJUSTMENT: "Adjustment split",
                }[splitMethod] || "Split"}
              </Text>
              <Text style={styles.methodTitleHint}>
                {{
                  EQUAL: "Everyone included has an equal share.",
                  EXACT: "Enter exact amount per participant.",
                  PERCENTAGE: "Enter percentage per participant (must total 100%).",
                  SHARES: "Enter share units and we divide proportionally.",
                  ADJUSTMENT: "Start from equal split then apply +/- adjustments.",
                }[splitMethod] || ""}
              </Text>
            </View>

            <Text style={[styles.sectionLabel, styles.sectionSpaced]}>Method</Text>
            <View style={styles.methodsWrap}>
              {[
                ["EQUAL", "Equal"],
                ["EXACT", "Exact amount"],
                ["PERCENTAGE", "Percentage"],
                ["SHARES", "Shares"],
                ["ADJUSTMENT", "Adjustment"],
              ].map(([id, label]) => (
                <Pressable
                  key={id}
                  style={[styles.methodBtn, splitMethod === id && styles.methodBtnOn]}
                  onPress={() => selectMethod(id)}
                >
                  <Text style={[styles.methodBtnText, splitMethod === id && styles.methodBtnTextOn]}>{label}</Text>
                </Pressable>
              ))}
            </View>

            {!isP2P ? (
              <>
                <Text style={[styles.sectionLabel, styles.sectionSpaced]}>Included in this expense</Text>
                {uniqueMembers.map((mem) => {
                  const on = selectedParticipantIds.includes(mem.userId);
                  return (
                    <Pressable key={mem.userId} style={styles.personRow} onPress={() => toggleParticipant(mem.userId)}>
                      <View style={styles.avatarSm}>
                        <Text style={styles.avatarSmText}>{initials(mem.userName)}</Text>
                      </View>
                      <Text style={styles.personName} numberOfLines={1}>
                        {mem.userName || mem.userEmail}
                      </Text>
                      <Ionicons
                        name={on ? "checkmark-circle" : "ellipse-outline"}
                        size={24}
                        color={on ? colors.primary : colors.border}
                      />
                    </Pressable>
                  );
                })}
              </>
            ) : null}

            {splitMethod !== "EQUAL" && selectedParticipantIds.length > 0 ? (
              <View style={styles.customBlock}>
                <Text style={styles.sectionLabel}>
                  {splitMethod === "EXACT"
                    ? "Amount per person"
                    : splitMethod === "PERCENTAGE"
                      ? "Percentage per person"
                      : splitMethod === "SHARES"
                        ? "Shares per person"
                        : "Adjustment per person"}
                </Text>
                {selectedParticipantIds.map((id) => (
                  <View key={id} style={styles.shareRow}>
                    <View style={styles.shareRowLeft}>
                      <Text style={styles.shareName} numberOfLines={1}>
                        {getDisplayName(id)}
                      </Text>
                      {amountOk && splitMethod === "ADJUSTMENT" ? (
                        <Text style={styles.shareHint}>= {formatMoney(Number(customShares[id] ?? 0))}</Text>
                      ) : amountOk && splitMethod !== "EXACT" ? (
                        <Text style={styles.shareHint}>of {formatMoney(amountNum)} total</Text>
                      ) : null}
                    </View>
                    <Text style={styles.dollarTiny}>
                      {splitMethod === "PERCENTAGE" ? "%" : splitMethod === "SHARES" ? "x" : "$"}
                    </Text>
                    <TextInput
                      style={styles.shareInput}
                      value={
                        splitMethod === "EXACT"
                          ? String(customShares[id] ?? "")
                          : splitMethod === "PERCENTAGE"
                            ? String(percentageShares[id] ?? "")
                            : splitMethod === "SHARES"
                              ? String(shareUnits[id] ?? "")
                              : String(adjustments[id] ?? "")
                      }
                      onChangeText={(t) => {
                        if (splitMethod === "EXACT") {
                          updateExact(id, t);
                        } else if (splitMethod === "PERCENTAGE") {
                          updatePercentage(id, t);
                        } else if (splitMethod === "SHARES") {
                          updateUnits(id, t);
                        } else {
                          updateAdjustment(id, t);
                        }
                      }}
                      placeholder="0.00"
                      keyboardType="decimal-pad"
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                ))}
                {amountOk ? (
                  <Text style={styles.footerSum}>
                    {formatMoney(
                      selectedParticipantIds.reduce(
                        (s, id) => s + Number(String(customShares[id] ?? "").trim() || 0),
                        0
                      )
                    )}{" "}
                    of {formatMoney(amountNum)}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.bottomPad} />
          </ScrollView>
        </KeyboardAvoidingView>

        <Modal visible={payerSheetOpen} animationType="fade" transparent>
          <Pressable style={styles.sheetBackdrop} onPress={() => setPayerSheetOpen(false)}>
            <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
              <Text style={styles.sheetTitle}>Who paid?</Text>
              {isP2P ? (
                <Text style={styles.sheetHint}>Only people on this one-on-one expense can be selected.</Text>
              ) : null}
              {payerChoices.map((mem) => {
                const sel = mem.userId === paidByUserId;
                return (
                  <Pressable
                    key={mem.userId}
                    style={styles.sheetRow}
                    onPress={() => {
                      setPaidByUserId(mem.userId);
                      setPayerSheetOpen(false);
                    }}
                  >
                    <View style={styles.avatarSm}>
                      <Text style={styles.avatarSmText}>{initials(mem.userName)}</Text>
                    </View>
                    <Text style={styles.sheetRowName} numberOfLines={2}>
                      {mem.userName || mem.userEmail || "Member"}
                    </Text>
                    {sel ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
              <Pressable style={styles.sheetClose} onPress={() => setPayerSheetOpen(false)}>
                <Text style={styles.headerAction}>Close</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerAction: { ...typography.bodyMedium, color: colors.primary, fontWeight: "600" },
  headerTitle: { ...typography.subtitle, color: colors.text },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  warnBanner: {
    ...typography.small,
    color: colors.textSecondary,
    backgroundColor: colors.primaryMuted,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.lg,
    overflow: "hidden",
  },
  sectionLabel: { ...typography.caption, color: colors.textSecondary, fontWeight: "700", marginBottom: spacing.sm },
  sectionSpaced: { marginTop: spacing.xl },
  sectionHint: { ...typography.small, color: colors.textMuted, marginBottom: spacing.md, lineHeight: 18 },
  paidByRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  paidByText: { flex: 1, marginLeft: spacing.md, ...typography.body, color: colors.text },
  paidByBold: { fontWeight: "700" },
  avatarStrip: { marginBottom: spacing.lg },
  avatarStripInner: { gap: spacing.md, paddingVertical: spacing.xs },
  avatarStripItem: { alignItems: "center", width: 64 },
  avatarMd: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMdText: { ...typography.subtitle, color: colors.primaryDark, fontWeight: "700" },
  avatarStripName: { ...typography.small, color: colors.textSecondary, marginTop: 4, textAlign: "center" },
  presetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  presetRowOn: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
  presetRowLeft: { flex: 1, paddingRight: spacing.md },
  presetTitle: { ...typography.bodyMedium, color: colors.text, fontWeight: "600" },
  presetSub: { ...typography.small, color: colors.positive, marginTop: 4 },
  presetSubOwe: { color: colors.negative },
  methodTitleCard: {
    backgroundColor: colors.primaryMuted,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
  },
  methodTitleText: { ...typography.bodyMedium, color: colors.text, fontWeight: "700" },
  methodTitleHint: { ...typography.small, color: colors.textSecondary, marginTop: 4, lineHeight: 18 },
  methodsWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.lg },
  methodBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  methodBtnOn: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
  methodBtnText: { ...typography.caption, color: colors.textSecondary, fontWeight: "600" },
  methodBtnTextOn: { color: colors.primaryDark },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  personName: { flex: 1, marginLeft: spacing.md, ...typography.body, color: colors.text },
  avatarSm: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarSmText: { ...typography.caption, color: colors.primaryDark, fontWeight: "700" },
  customBlock: { marginTop: spacing.md },
  shareRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  shareRowLeft: { flex: 1 },
  shareName: { ...typography.body, color: colors.text },
  shareHint: { ...typography.small, color: colors.textMuted, marginTop: 2 },
  dollarTiny: { ...typography.body, color: colors.textMuted },
  shareInput: {
    minWidth: 88,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.primary,
    paddingVertical: spacing.xs,
    ...typography.bodyMedium,
    color: colors.text,
    textAlign: "right",
  },
  footerSum: { ...typography.bodyMedium, fontWeight: "700", color: colors.text, marginTop: spacing.sm },
  bottomPad: { height: spacing.section },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  sheetTitle: { ...typography.title, marginBottom: spacing.xs },
  sheetHint: { ...typography.small, color: colors.textSecondary, marginBottom: spacing.md, lineHeight: 18 },
  sheetRow: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md },
  sheetRowName: { flex: 1, marginLeft: spacing.md, ...typography.body },
  sheetClose: { alignItems: "center", paddingTop: spacing.md },
});
