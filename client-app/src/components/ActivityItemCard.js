import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import { colors, radius, spacing, typography } from "../theme/theme";
import { formatMoney } from "../utils/money";
import { activityListPrimaryLine, activityListSecondaryLine, formatActivityDetailsForUser } from "../utils/activityFormat";

function formatWhen(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const now = new Date();
    const diff = now - d;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return String(iso);
  }
}

function activityIcon(action) {
  const a = (action || "").toUpperCase();
  if (a.includes("SETTLEMENT")) return { name: "swap-horizontal", color: colors.primaryDark };
  if (a.includes("EXPENSE")) return { name: "receipt-outline", color: colors.primary };
  return { name: "ellipse-outline", color: colors.textSecondary };
}

/**
 * @param {{ item, onPress, expenseCache, onCacheUpdate }}
 */
export default function ActivityItemCard({ item, onPress, expenseCache = {}, onCacheUpdate }) {
  const { user } = useAuth();
  const [shareInfo, setShareInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!item?.expenseId || !user?.id) return;

    // Check cache first
    if (expenseCache[item.expenseId]) {
      setShareInfo(expenseCache[item.expenseId]);
      return;
    }

    // Fetch expense details
    const fetchData = async () => {
      setLoading(true);
      try {
        const expense = await api.getExpense(item.expenseId);
        if (!expense || !expense.participants) return;

        const userParticipant = expense.participants.find(p => p.userId === user.id);
        if (!userParticipant) return;

        const userShare = parseFloat(userParticipant.shareAmount) || 0;
        const userPaid = parseFloat(userParticipant.paidAmount) || 0;
        const paidByCurrentUser = expense.paidByUserId === user.id;

        const result = {
          userShare,
          userPaid,
          paidByCurrentUser,
        };

        setShareInfo(result);
        onCacheUpdate?.(item.expenseId, result);
      } catch (e) {
        console.log("Error fetching expense for activity:", e);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [item?.expenseId, user?.id, expenseCache, onCacheUpdate]);

  const icon = activityIcon(item.action);
  let primary = activityListPrimaryLine(item);
  // Replace logged-in user's name with "You"
  if (user?.name) {
    primary = formatActivityDetailsForUser(primary, user.name);
  }
  const secondary = activityListSecondaryLine(item);
  
  // Get actor name - show "You" if current user is the actor
  let actorDisplayName = item.actorName || "Someone";
  if (user?.id === item.actorUserId) {
    actorDisplayName = "You";
  }

  // Calculate if user borrowed or lent
  let amountText = null;
  let amountColor = colors.textSecondary;
  
  if (shareInfo) {
    const userOwes = shareInfo.userShare - shareInfo.userPaid;
    
    if (userOwes > 0.01) {
      // User owes money (borrowed)
      amountText = `you borrowed ${formatMoney(userOwes)}`;
      amountColor = colors.negative;
    } else if (userOwes < -0.01) {
      // Others owe user (lent)
      amountText = `you lent ${formatMoney(Math.abs(userOwes))}`;
      amountColor = colors.positive;
    }
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
    >
      <View style={styles.cardContent}>
        {/* Icon */}
        <View style={styles.iconWrap}>
          <Ionicons name={icon.name} size={22} color={icon.color} />
        </View>

        {/* Content Section */}
        <View style={styles.midSection}>
          <Text style={styles.title} numberOfLines={1}>
            {primary}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>{actorDisplayName}</Text>
            <Text style={styles.dot}>•</Text>
            <Text style={styles.meta}>{formatWhen(item.createdAt)}</Text>
          </View>
        </View>

        {/* Amount Section */}
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginHorizontal: spacing.sm,
    marginBottom: spacing.md,
    overflow: "hidden",
  },
  cardPressed: { opacity: 0.7 },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    gap: spacing.md,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  midSection: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...typography.bodyMedium,
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
  meta: {
    ...typography.small,
    fontSize: 11,
    color: colors.textMuted,
  },
  dot: {
    ...typography.small,
    fontSize: 9,
    color: colors.textMuted,
  },
});
