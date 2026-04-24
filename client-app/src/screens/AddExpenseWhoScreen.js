import { useCallback, useMemo, useState } from "react";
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
import SearchBarRow from "../components/SearchBarRow";
import { screenStyles } from "../styles/screenStyles";
import { colors, radius, shadows, spacing, typography } from "../theme/theme";
import { counterpartyName, otherUserIdFromFriend } from "../utils/friends";

function buildFriendChoices(accepted, incoming, outgoing, userId) {
  const byOther = new Map();

  for (const f of accepted || []) {
    const oid = otherUserIdFromFriend(f, userId);
    if (!oid) continue;
    byOther.set(String(oid), {
      key: `f-${f.id}`,
      otherUserId: oid,
      label: counterpartyName(f, userId),
      invitePending: false,
      statusText: "Direct expense",
    });
  }

  for (const f of outgoing || []) {
    const oid = f.friendUserId;
    if (!oid || byOther.has(String(oid))) continue;
    byOther.set(String(oid), {
      key: `fo-${f.id}`,
      otherUserId: oid,
      label: f.friendName || f.name || "Friend",
      invitePending: true,
      statusText: "Request pending",
    });
  }

  for (const f of incoming || []) {
    const oid = f.ownerUserId;
    if (!oid || byOther.has(String(oid))) continue;
    byOther.set(String(oid), {
      key: `fi-${f.id}`,
      otherUserId: oid,
      label: f.ownerName || "Friend",
      invitePending: true,
      statusText: "Request pending",
    });
  }

  return [...byOther.values()];
}

function initialsFromLabel(label) {
  if (!label) return "?";
  const parts = String(label).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return String(label).trim().slice(0, 2).toUpperCase() || "?";
}

// Generate consistent color for a friend based on their label
function getAvatarColor(label) {
  const colors_list = [
    "#FFE0E6", // Pink
    "#E0F2FE", // Blue
    "#DCFCE7", // Green
    "#FEF3C7", // Amber
    "#F3E8FF", // Purple
    "#DBEAFE", // Light Blue
  ];
  return colors_list[String(label).charCodeAt(0) % colors_list.length];
}

function SectionHeader({ title, subtitle }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
    </View>
  );
}

function EmptyHint({ icon, title, subtitle }) {
  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={18} color={colors.textMuted} />
      </View>
      <View style={styles.emptyText}>
        <Text style={styles.emptyTitle}>{title}</Text>
        {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

export default function AddExpenseWhoScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();

  const [groups, setGroups] = useState([]);
  const [friendChoices, setFriendChoices] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [g, acc, inc, out] = await Promise.all([
        api.getGroups(),
        api.getFriendsAccepted(),
        api.getFriendsIncoming(),
        api.getFriendsOutgoing(),
      ]);
      setGroups(g || []);
      setFriendChoices(buildFriendChoices(acc, inc, out, user.id));
    } catch (e) {
      setError(e.message || "Could not load lists");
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

  const q = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!q) return groups;
    return groups.filter((g) =>
      `${g.name || ""} ${g.displayName || ""} ${g.membersPreview || ""}`.toLowerCase().includes(q)
    );
  }, [groups, q]);

  const filteredFriends = useMemo(() => {
    if (!q) return friendChoices;
    return friendChoices.filter((f) => (f.label || "").toLowerCase().includes(q));
  }, [friendChoices, q]);

  const onPickGroup = useCallback(
    (g) => {
      navigation.replace("AddExpense", {
        ledgerType: "GROUP",
        groupId: g.id,
        groupName: g.name || g.displayName,
        prefillParticipants: true,
      });
    },
    [navigation]
  );

  const onPickFriend = useCallback(
    (f) => {
      setError("");
      navigation.replace("AddExpense", {
        ledgerType: "DIRECT",
        groupName: f.label,
        peerDisplayName: f.label,
        prefillParticipants: true,
        p2pPeerUserId: f.otherUserId,
      });
    },
    [navigation]
  );

  return (
    <SafeAreaView style={screenStyles.safe} edges={["bottom"]}>
      <View style={styles.searchWrap}>
        <SearchBarRow
          value={query}
          onChangeText={setQuery}
          placeholder="Search groups or friends"
          style={styles.searchRow}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {!!error ? <Text style={[screenStyles.error, styles.errorBanner]}>{error}</Text> : null}

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingText}>Loading ledgers…</Text>
          </View>
        ) : (
          <>
            <View style={styles.sectionBlock}>
              <SectionHeader title="Groups" subtitle="Shared household and trip expenses" />

              {filteredGroups.length === 0 ? (
                groups.length === 0 ? (
                  <EmptyHint
                    icon="people-outline"
                    title="No groups yet"
                    subtitle="Create one from the Groups tab, then come back here."
                  />
                ) : (
                  <EmptyHint
                    icon="search-outline"
                    title="No matching groups"
                    subtitle="Try a different search term."
                  />
                )
              ) : (
                <View style={styles.listCard}>
                  {filteredGroups.map((g, index) => {
                    const title = g.name || g.displayName || "Group";
                    const subtitle = g.membersPreview ? `You and ${g.membersPreview}` : `You and all of ${title}`;
                    return (
                      <Pressable
                        key={g.id}
                        onPress={() => onPickGroup(g)}
                        style={({ pressed }) => [
                          styles.itemRow,
                          index === filteredGroups.length - 1 && styles.itemRowLast,
                          pressed && styles.itemPressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Choose group ${title}`}
                      >
                        <View style={[styles.itemIcon, styles.groupIcon]}>
                          <Ionicons name="people" size={20} color={colors.primaryDark} />
                        </View>

                        <View style={styles.itemTextWrap}>
                          <Text style={styles.itemTitle} numberOfLines={1}>
                            {title}
                          </Text>
                          <Text style={styles.itemSub} numberOfLines={2}>
                            {subtitle}
                          </Text>
                        </View>

                        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.sectionBlock}>
              <SectionHeader title="Friends" subtitle="Direct expense with one person — no group required" />

              {filteredFriends.length === 0 ? (
                friendChoices.length === 0 ? (
                  <EmptyHint
                    icon="person-outline"
                    title="No friends found"
                    subtitle="Add a friend first from the Friends tab."
                  />
                ) : (
                  <EmptyHint
                    icon="search-outline"
                    title="No matching friends"
                    subtitle="Try a different search term."
                  />
                )
              ) : (
                <View style={styles.listCard}>
                  {filteredFriends.map((f, index) => (
                    <Pressable
                      key={f.key}
                      onPress={() => onPickFriend(f)}
                      style={({ pressed }) => [
                        styles.itemRow,
                        index === filteredFriends.length - 1 && styles.itemRowLast,
                        pressed && styles.itemPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Choose friend ${f.label}`}
                    >
                      <View
                        style={[
                          styles.itemIcon,
                          styles.friendIcon,
                          {
                            backgroundColor: f.invitePending
                              ? colors.border
                              : getAvatarColor(f.label),
                          },
                        ]}
                      >
                        {f.invitePending ? (
                          <Ionicons name="mail-outline" size={18} color={colors.textSecondary} />
                        ) : (
                          <Text style={styles.friendInitials}>{initialsFromLabel(f.label)}</Text>
                        )}
                      </View>

                      <View style={styles.itemTextWrap}>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {f.label}
                        </Text>
                        <Text
                          style={[styles.itemSub, f.invitePending && styles.itemSubPending]}
                          numberOfLines={1}
                        >
                          {f.invitePending ? "Friend request pending" : "Tap to split with this person"}
                        </Text>
                      </View>

                      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  /* Sticky search bar */
  searchWrap: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  searchRow: { marginBottom: spacing.xs },

  /* Scroll content */
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xl },

  errorBanner: { marginBottom: spacing.md },

  /* Loading */
  loadingWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: "400",
    color: colors.textSecondary,
    marginTop: spacing.md,
  },

  /* Section */
  sectionBlock: { marginBottom: spacing.lg },
  sectionHeader: { marginBottom: spacing.md },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.xs,
  },
  sectionSub: {
    fontSize: 13,
    fontWeight: "400",
    color: colors.textSecondary,
    lineHeight: 18,
  },

  /* List card */
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },

  /* Item row */
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemRowLast: { borderBottomWidth: 0 },
  itemPressed: { opacity: 0.85 },

  /* Avatar */
  itemIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
    flexShrink: 0,
  },
  groupIcon: {
    backgroundColor: colors.primaryMuted,
    borderRadius: 12,
  },
  friendIcon: {
    borderRadius: 22,
  },
  friendInitials: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primaryDark,
  },

  /* Text */
  itemTextWrap: {
    flex: 1,
    minWidth: 0,
    marginRight: spacing.md,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  itemSub: {
    fontSize: 13,
    fontWeight: "400",
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  itemSubPending: {
    color: colors.warning,
    fontWeight: "500",
  },

  /* Empty state */
  emptyCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
    flexShrink: 0,
  },
  emptyText: { flex: 1 },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  emptySub: {
    fontSize: 13,
    fontWeight: "400",
    color: colors.textSecondary,
    marginTop: spacing.xs,
    lineHeight: 18,
  },
});