export function formatMoney(n) {
  const x = Number(n);
  if (Number.isNaN(x)) return "$0.00";
  return `$${x.toFixed(2)}`;
}

/** Net from current user's perspective with friendId (positive = friend owes you). */
export function netWithFriend(balances, myId, friendId) {
  let youOwe = 0;
  let owesYou = 0;
  for (const b of balances || []) {
    const amt = Number(b.amount);
    if (b.owedByUserId === myId && b.owedToUserId === friendId) youOwe += amt;
    if (b.owedByUserId === friendId && b.owedToUserId === myId) owesYou += amt;
  }
  return owesYou - youOwe;
}
