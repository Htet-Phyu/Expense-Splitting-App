import { API_BASE_URL } from "../constants/config";

let authToken = null;
export function setAuthToken(token) {
  authToken = token;
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers,
      ...options,
    });
  } catch (e) {
    const raw = e?.message || "";
    if (/network|failed to fetch|load failed/i.test(raw)) {
      throw new Error("Could not reach the server. Check your connection and API URL (use your computer's IP on a physical device).");
    }
    throw new Error(raw || "Something went wrong. Please try again.");
  }
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    let msg = errorBody.message || "";
    if (Array.isArray(errorBody.details) && errorBody.details.length) {
      const detailStr = errorBody.details.filter(Boolean).join(" ");
      if (detailStr) msg = msg ? `${msg} ${detailStr}` : detailStr;
    }
    if (!msg) {
      if (response.status === 401) msg = "Your session expired or is invalid. Please sign in again.";
      else if (response.status === 403) msg = "You do not have permission to do that.";
      else if (response.status >= 500) msg = "The server had a problem. Please try again in a moment.";
      else msg = `Request failed (${response.status})`;
    }
    throw new Error(msg);
  }
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const api = {
  register: (payload) => request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  me: () => request("/auth/me"),
  getUser: (id) => request(`/users/${id}`),
  updateUser: (id, payload) => request(`/users/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  getFriends: () => request("/friends"),
  getFriendsAccepted: () => request("/friends/accepted"),
  getFriendsIncoming: () => request("/friends/requests/incoming"),
  getFriendsOutgoing: () => request("/friends/requests/outgoing"),
  requestFriend: (payload) => request("/friends/request", { method: "POST", body: JSON.stringify(payload) }),
  acceptFriend: (id) => request(`/friends/${id}/accept`, { method: "POST" }),
  rejectFriend: (id) => request(`/friends/${id}/reject`, { method: "POST" }),
  cancelFriendRequest: (id) => request(`/friends/${id}/cancel`, { method: "POST" }),
  deleteFriend: (id) => request(`/friends/${id}`, { method: "DELETE" }),
  getGroups: () => request("/groups"),
  createGroup: (payload) => request("/groups", { method: "POST", body: JSON.stringify(payload) }),
  ensurePairGroup: (otherUserId) =>
    request("/groups/pair", { method: "POST", body: JSON.stringify({ otherUserId }) }),
  getGroup: (id) => request(`/groups/${id}`),
  updateGroup: (id, payload) => request(`/groups/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteGroup: (id) => request(`/groups/${id}`, { method: "DELETE" }),
  addMember: (groupId, payload) => request(`/groups/${groupId}/members`, { method: "POST", body: JSON.stringify(payload) }),
  removeMember: (groupId, userId) => request(`/groups/${groupId}/members/${userId}`, { method: "DELETE" }),
  getGroupMembers: (groupId) => request(`/groups/${groupId}/members`),
  getGroupExpenses: (groupId) => request(`/groups/${groupId}/expenses`),
  addExpense: (payload) => request("/expenses", { method: "POST", body: JSON.stringify(payload) }),
  getExpenses: () => request("/expenses"),
  getExpensesByGroup: (groupId) => request(`/groups/${groupId}/expenses`),
  getExpense: (id) => request(`/expenses/${id}`),
  getExpenseComments: (expenseId) => request(`/expenses/${expenseId}/comments`),
  postExpenseComment: (expenseId, body) =>
    request(`/expenses/${expenseId}/comments`, { method: "POST", body: JSON.stringify({ body }) }),
  getBalances: () => request("/balances"),
  getBalancesByGroup: (groupId) => request(`/balances/group/${groupId}`),
  settleFriendPayment: (payload) => request("/balances/friend/settle", { method: "POST", body: JSON.stringify(payload) }),
  getActivity: () => request("/activity"),
  getActivityByGroup: (groupId) => request(`/activity/group/${groupId}`),
};
