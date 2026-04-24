const ACTION_LABELS = {
  EXPENSE_ADDED: "Expense added",
  EXPENSE_UPDATED: "Expense updated",
  EXPENSE_DELETED: "Expense removed",
  EXPENSE_CREATED: "Expense added",
  SETTLEMENT_ADDED: "Payment recorded",
  SETTLEMENT_CREATED: "Payment recorded",
  SETTLEMENT_MADE: "Payment sent",
  SETTLEMENT_RECEIVED: "Payment received",
  GROUP_CREATED: "Group created",
  GROUP_UPDATED: "Group updated",
  MEMBER_ADDED: "Member added",
  FRIEND_REQUEST: "Friend request",
  FRIEND_ACCEPTED: "Friend connected",
};

export function humanizeActivityAction(action) {
  if (!action) return "Activity";
  const key = String(action).toUpperCase().trim();
  if (ACTION_LABELS[key]) return ACTION_LABELS[key];
  return String(action)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Main line for lists: prefer API details, else a readable action label. */
export function activityListPrimaryLine(item) {
  const d = (item?.details || "").trim();
  if (d) return d;
  return humanizeActivityAction(item?.action);
}

/** Smaller subtitle when details already carry the story. */
export function activityListSecondaryLine(item) {
  const d = (item?.details || "").trim();
  if (!d || !item?.action) return null;
  return humanizeActivityAction(item.action);
}

/** Replace logged-in user's name with "You" in activity details */
export function formatActivityDetailsForUser(details, userName) {
  if (!details || !userName) return details;
  // Replace "paid by {userName}" with "paid by You"
  const paidByPattern = new RegExp(`paid by ${userName}\\b`, "gi");
  return details.replace(paidByPattern, "paid by You");
}
