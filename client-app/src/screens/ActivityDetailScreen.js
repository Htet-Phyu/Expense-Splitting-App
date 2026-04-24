import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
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
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, spacing, typography } from "../theme/theme";
import { activityListPrimaryLine } from "../utils/activityFormat";
import { formatMoney } from "../utils/money";

function formatWhen(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return String(iso);
  }
}

function receiptUri(base64Field) {
  if (!base64Field) return null;
  if (base64Field.startsWith("data:")) return base64Field;
  return `data:image/jpeg;base64,${base64Field}`;
}

export default function ActivityDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { user } = useAuth();
  const { showToast } = useToast();
  const activity = route.params?.activity;
  const expenseIdParam = route.params?.expenseId;
  const resolvedExpenseId = expenseIdParam || activity?.expenseId;

  const [expense, setExpense] = useState(null);
  const [members, setMembers] = useState([]);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(!!resolvedExpenseId);
  const [error, setError] = useState("");
  const [commentText, setCommentText] = useState("");
  const [posting, setPosting] = useState(false);
  const [receiptFullscreen, setReceiptFullscreen] = useState(false);

  const { width: previewWinW, height: previewWinH } = Dimensions.get("window");

  const nameByUserId = useMemo(() => {
    const m = {};
    for (const mem of members) {
      m[mem.userId] = mem.userName || mem.userEmail || mem.userId;
    }
    return m;
  }, [members]);

  const loadExpenseDetail = useCallback(async () => {
    if (!resolvedExpenseId) return;
    setError("");
    setLoading(true);
    setExpense(null);
    try {
      const ex = await api.getExpense(resolvedExpenseId);
      setExpense(ex);
      if (ex.groupId) {
        const mem = await api.getGroupMembers(ex.groupId);
        setMembers(mem || []);
      } else {
        const parts = ex.participants || [];
        setMembers(
          parts.map((p) => ({
            userId: p.userId,
            userName: p.userId === user?.id ? "You" : "Participant",
            userEmail: "",
          }))
        );
      }
      const cm = await api.getExpenseComments(resolvedExpenseId);
      setComments(cm || []);
    } catch (e) {
      setError(e.message || "Could not load");
    } finally {
      setLoading(false);
    }
  }, [resolvedExpenseId, user?.id, user?.name]);

  useFocusEffect(
    useCallback(() => {
      if (resolvedExpenseId) loadExpenseDetail();
      else {
        setLoading(false);
        setExpense(null);
        setMembers([]);
        setComments([]);
      }
    }, [resolvedExpenseId, loadExpenseDetail])
  );

  useEffect(() => {
    setReceiptFullscreen(false);
  }, [resolvedExpenseId]);

  useLayoutEffect(() => {
    let title = "Expense";
    if (expense?.description) {
      title =
        expense.description.length > 28 ? `${expense.description.slice(0, 26)}…` : expense.description;
    } else if (!resolvedExpenseId && activity) {
      title = "Activity";
    }
    navigation.setOptions({ title });
  }, [navigation, expense?.description, resolvedExpenseId, activity]);

  const submitComment = async () => {
    const t = commentText.trim();
    if (!t || !resolvedExpenseId) return;
    setPosting(true);
    setError("");
    try {
      await api.postExpenseComment(resolvedExpenseId, t);
      setCommentText("");
      const cm = await api.getExpenseComments(resolvedExpenseId);
      setComments(cm || []);
      showToast("Comment posted.", "success");
    } catch (e) {
      const msg = e.message || "Could not post comment.";
      setError(msg);
      showToast(msg, "error", 4000);
    } finally {
      setPosting(false);
    }
  };

  if (!activity && !resolvedExpenseId) {
    return (
      <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
        <Text style={screenStyles.error}>Nothing to show.</Text>
      </SafeAreaView>
    );
  }

  if (!resolvedExpenseId && activity) {
    return (
      <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.title}>Activity</Text>
          <Text style={styles.body}>{activityListPrimaryLine(activity)}</Text>
          <Text style={styles.meta}>{formatWhen(activity.createdAt)}</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (resolvedExpenseId && loading && !expense) {
    return (
      <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (resolvedExpenseId && !loading && !expense) {
    return (
      <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
        <Text style={screenStyles.error}>{error || "Missing expense."}</Text>
      </SafeAreaView>
    );
  }

  const addedByYou = expense.paidByUserId === user?.id;
  const payerName = addedByYou ? "you" : nameByUserId[expense.paidByUserId] || "Someone";
  const imgUri = receiptUri(expense.receiptImageBase64);

  return (
      <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={88}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustContentInsets={false}>
          {!!error && <Text style={screenStyles.error}>{error}</Text>}

          <View style={styles.headRow}>
            <View style={styles.iconBox}>
              <Ionicons name="receipt-outline" size={28} color={colors.primary} />
            </View>
            {imgUri ? (
              <Pressable
                onPress={() => setReceiptFullscreen(true)}
                accessibilityRole="button"
                accessibilityLabel="View receipt full screen"
              >
                <Image source={{ uri: imgUri }} style={styles.receiptThumb} resizeMode="cover" />
              </Pressable>
            ) : (
              <View style={styles.receiptPlaceholder}>
                <Ionicons name="image-outline" size={28} color={colors.textMuted} />
              </View>
            )}
          </View>

          <Text style={styles.expenseTitle}>{expense.description}</Text>
          <Text style={styles.amount}>{formatMoney(expense.amount)}</Text>
          <Text style={styles.meta}>
            Recorded {addedByYou ? "by You" : `by ${payerName}`} on {formatWhen(expense.createdAt)}
          </Text>
          <Text style={styles.dateLine}>Expense date: {String(expense.expenseDate)}</Text>

          {!!expense.notes && (
            <View style={styles.noteBox}>
              <Text style={styles.noteLabel}>Note</Text>
              <Text style={styles.noteText}>{expense.notes}</Text>
            </View>
          )}

          <Text style={styles.section}>Split</Text>
          <Text style={styles.splitLead}>
            {payerName === "you" ? "You" : nameByUserId[expense.paidByUserId] || "Payer"} paid {formatMoney(expense.amount)}
          </Text>
          {(expense.participants || []).map((p) => (
            <View key={p.userId} style={styles.partRow}>
              <Text style={styles.partName}>{nameByUserId[p.userId] || p.userId}</Text>
              <Text style={styles.partAmt}>Share {formatMoney(p.shareAmount)}</Text>
            </View>
          ))}

          <Text style={styles.section}>Comments</Text>
          {comments.length === 0 ? (
            <Text style={styles.noComments}>No comments yet.</Text>
          ) : (
            comments.map((c) => (
              <View key={c.id} style={styles.commentCard}>
                <Text style={styles.commentAuthor}>{c.authorName}</Text>
                <Text style={styles.commentBody}>{c.body}</Text>
                <Text style={styles.commentTime}>{formatWhen(c.createdAt)}</Text>
              </View>
            ))
          )}

          <View style={styles.composer}>
            <TextInput
              style={styles.commentInput}
              value={commentText}
              onChangeText={setCommentText}
              placeholder="Write a comment…"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={2000}
            />
            <Pressable
              onPress={submitComment}
              disabled={posting || !commentText.trim()}
              style={[styles.sendBtn, (!commentText.trim() || posting) && styles.sendBtnOff]}
              accessibilityLabel="Send comment"
            >
              <Ionicons name="send" size={22} color={commentText.trim() && !posting ? colors.primary : colors.textMuted} />
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={receiptFullscreen && !!imgUri}
        animationType="fade"
        transparent
        onRequestClose={() => setReceiptFullscreen(false)}
      >
        <View style={styles.receiptModalRoot}>
          <Pressable
            style={styles.receiptModalImageWrap}
            onPress={() => setReceiptFullscreen(false)}
            activeOpacity={0.95}
          >
            <Image
              source={{ uri: imgUri }}
              style={{ width: previewWinW, height: previewWinH * 0.82 }}
              resizeMode="contain"
              pointerEvents="none"
            />
          </Pressable>
          <SafeAreaView style={styles.receiptModalHeader} edges={["top"]} pointerEvents="box-none">
            <Pressable
              onPress={() => setReceiptFullscreen(false)}
              hitSlop={22}
              style={({ pressed }) => [styles.receiptModalClose, pressed && styles.receiptModalClosePressed]}
              accessibilityRole="button"
              accessibilityLabel="Close receipt"
            >
              <Ionicons name="close" size={28} color="#fff" />
            </Pressable>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { ...typography.title, color: colors.text, marginBottom: spacing.md },
  body: { ...typography.body, color: colors.text, lineHeight: 24 },
  meta: { ...typography.small, color: colors.textMuted, marginTop: 6, fontSize: 12, lineHeight: 18 },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.lg, gap: spacing.md },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  receiptThumb: { width: 68, height: 68, borderRadius: radius.sm, backgroundColor: colors.border, opacity: 0.9 },
  receiptPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.6,
  },
  expenseTitle: { ...typography.subtitle, color: colors.text, marginTop: 6, fontSize: 20, fontWeight: "700", lineHeight: 28 },
  amount: { ...typography.hero, color: colors.text, marginTop: 10, fontSize: 40, fontWeight: "700", letterSpacing: -0.5 },
  dateLine: { ...typography.small, color: colors.textSecondary, marginTop: 8, fontSize: 12 },
  noteBox: {
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.primaryMuted,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  noteLabel: { ...typography.caption, color: colors.textSecondary, fontWeight: "700", marginBottom: 6, fontSize: 11 },
  noteText: { ...typography.body, color: colors.text, lineHeight: 24, fontSize: 14 },
  section: { ...typography.caption, color: colors.textSecondary, fontWeight: "700", marginTop: spacing.lg, marginBottom: spacing.md, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 },
  splitLead: { ...typography.bodyMedium, color: colors.text, marginBottom: spacing.md, fontSize: 15, fontWeight: "600" },
  partRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  partName: { ...typography.body, color: colors.text, flex: 1, fontSize: 14 },
  partAmt: { ...typography.small, color: colors.primary, fontSize: 13, fontWeight: "600" },
  noComments: { ...typography.small, color: colors.textMuted, marginBottom: spacing.lg, fontSize: 13, fontStyle: "italic" },
  commentCard: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 0,
    marginBottom: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: colors.primaryMuted,
  },
  commentAuthor: { ...typography.caption, fontWeight: "700", color: colors.primaryDark, fontSize: 12, marginBottom: 2 },
  commentBody: { ...typography.body, color: colors.text, marginTop: 6, lineHeight: 24, fontSize: 14 },
  commentTime: { ...typography.small, color: colors.textMuted, marginTop: 8, fontSize: 11 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginTop: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    backgroundColor: colors.surface,
  },
  commentInput: { flex: 1, ...typography.body, color: colors.text, maxHeight: 100, minHeight: 44, textAlignVertical: "top", fontSize: 14, paddingVertical: 8 },
  sendBtn: { padding: spacing.sm },
  sendBtnOff: { opacity: 0.5 },
  receiptModalRoot: { flex: 1, backgroundColor: "rgba(0,0,0,0.95)", justifyContent: "center" },
  receiptModalHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
  },
  receiptModalClose: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.md,
    marginRight: spacing.sm,
  },
  receiptModalClosePressed: {
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  receiptModalImageWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 52,
    paddingBottom: spacing.xl,
  },
  receiptModalImageWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 52,
    paddingBottom: spacing.xl,
  },
});
