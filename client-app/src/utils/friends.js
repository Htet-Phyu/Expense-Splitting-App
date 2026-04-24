/** Name of the other person in a friendship row (accepted or pending). */
export function counterpartyName(friend, myUserId) {
  if (!friend || !myUserId) return friend?.name || "Friend";
  if (friend.ownerUserId === myUserId) return friend.friendName || friend.name || "Friend";
  return friend.ownerName || friend.name || "Friend";
}

/** The other user's id in a friendship row (accepted or pending). */
export function otherUserIdFromFriend(friend, myUserId) {
  if (!friend || !myUserId) return null;
  return friend.ownerUserId === myUserId ? friend.friendUserId : friend.ownerUserId;
}
