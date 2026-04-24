package com.split.expense.service;

import com.split.expense.entity.Friend;
import com.split.expense.entity.User;
import com.split.expense.repository.BalanceRepository;
import com.split.expense.repository.FriendRepository;
import com.split.expense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FriendService {

    private final FriendRepository friendRepository;
    private final UserRepository userRepository;
    private final BalanceRepository balanceRepository;
    private final UserLookupService userLookupService;

    @Transactional
    public Friend sendRequestByContact(UUID ownerUserId, String emailOrPhone) {
        User owner = userRepository.findById(ownerUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        User friendUser = userLookupService.resolveRegisteredUser(emailOrPhone);
        return createPendingRequest(owner, friendUser);
    }

    private Friend createPendingRequest(User owner, User friendUser) {
        if (owner.getId().equals(friendUser.getId())) {
            throw new IllegalArgumentException("You cannot add yourself as a friend.");
        }
        if (friendRepository.existsByOwnerUserAndFriendUserAndStatus(owner, friendUser, "ACCEPTED")
                || friendRepository.existsByOwnerUserAndFriendUserAndStatus(friendUser, owner, "ACCEPTED")) {
            throw new IllegalArgumentException("You are already friends with this person.");
        }
        if (friendRepository.existsByOwnerUserAndFriendUserAndStatus(owner, friendUser, "PENDING")
                || friendRepository.existsByOwnerUserAndFriendUserAndStatus(friendUser, owner, "PENDING")) {
            throw new IllegalArgumentException("A friend request is already pending between you and this person.");
        }
        return friendRepository.save(Friend.builder()
                .ownerUser(owner)
                .friendUser(friendUser)
                .name(friendUser.getName())
                .email(friendUser.getEmail())
                .phone(friendUser.getPhone())
                .status("PENDING")
                .build());
    }

    /** All friend rows where the user is owner or counterparty (any status). */
    public List<Friend> getFriendsOf(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        return friendRepository.findByOwnerUserOrFriendUser(user, user);
    }

    public List<Friend> getAcceptedFriendships(UUID userId) {
        return getFriendsOf(userId).stream()
                .filter(f -> "ACCEPTED".equals(f.getStatus()))
                .toList();
    }

    public List<Friend> getIncomingRequests(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        return friendRepository.findByFriendUserAndStatusOrderByCreatedAtDesc(user, "PENDING");
    }

    public List<Friend> getOutgoingRequests(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        return friendRepository.findByOwnerUserAndStatusOrderByCreatedAtDesc(user, "PENDING");
    }

    @Transactional
    public Friend accept(UUID requestId, UUID currentUserId) {
        User current = userRepository.findById(currentUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + currentUserId));
        Friend request = friendRepository.findByIdAndFriendUser(requestId, current)
                .orElseThrow(() -> new IllegalArgumentException("Request not found."));
        if (!"PENDING".equals(request.getStatus())) {
            throw new IllegalArgumentException("Only pending requests can be accepted.");
        }
        request.setStatus("ACCEPTED");
        return friendRepository.save(request);
    }

    @Transactional
    public Friend reject(UUID requestId, UUID currentUserId) {
        User current = userRepository.findById(currentUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + currentUserId));
        Friend request = friendRepository.findByIdAndFriendUser(requestId, current)
                .orElseThrow(() -> new IllegalArgumentException("Request not found."));
        if (!"PENDING".equals(request.getStatus())) {
            throw new IllegalArgumentException("Only pending requests can be rejected.");
        }
        request.setStatus("REJECTED");
        return friendRepository.save(request);
    }

    @Transactional
    public void cancelOutgoingRequest(UUID requestId, UUID ownerUserId) {
        Friend request = friendRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found."));
        if (!request.getOwnerUser().getId().equals(ownerUserId)) {
            throw new IllegalArgumentException("You can only cancel friend requests you sent.");
        }
        if (!"PENDING".equals(request.getStatus())) {
            throw new IllegalArgumentException("Only pending outgoing requests can be cancelled.");
        }
        friendRepository.delete(request);
    }

    @Transactional
    public void removeFriend(UUID friendId, UUID currentUserId) {
        User current = userRepository.findById(currentUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + currentUserId));
        Friend friend = friendRepository.findById(friendId)
                .orElseThrow(() -> new IllegalArgumentException("Friend entry not found: " + friendId));
        boolean allowed = friend.getOwnerUser().getId().equals(current.getId()) || friend.getFriendUser().getId().equals(current.getId());
        if (!allowed) {
            throw new IllegalArgumentException("You cannot delete this friend entry.");
        }
        boolean unsettled = !balanceRepository.findByOwedBy(friend.getOwnerUser()).stream()
                .filter(b -> b.getOwedTo().getId().equals(friend.getFriendUser().getId())).toList().isEmpty()
                || !balanceRepository.findByOwedBy(friend.getFriendUser()).stream()
                .filter(b -> b.getOwedTo().getId().equals(friend.getOwnerUser().getId())).toList().isEmpty();
        if (unsettled) {
            throw new IllegalArgumentException("Cannot remove friend with unsettled balances.");
        }
        friendRepository.delete(friend);
    }
}
