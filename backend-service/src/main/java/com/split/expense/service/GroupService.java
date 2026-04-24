package com.split.expense.service;

import com.split.expense.dto.ApiDtos.GroupResponse;
import com.split.expense.entity.Group;
import com.split.expense.entity.GroupMember;
import com.split.expense.entity.User;
import com.split.expense.repository.BalanceRepository;
import com.split.expense.repository.FriendRepository;
import com.split.expense.repository.GroupMemberRepository;
import com.split.expense.repository.GroupRepository;
import com.split.expense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class GroupService {

    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final UserRepository userRepository;
    private final BalanceRepository balanceRepository;
    private final FriendRepository friendRepository;
    private final UserLookupService userLookupService;

    @Transactional
    public Group createGroup(String name, UUID createdByUserId) {
        User creator = userRepository.findById(createdByUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + createdByUserId));

        Group group = groupRepository.save(Group.builder().name(name.trim()).createdBy(creator).build());

        groupMemberRepository.save(GroupMember.builder()
                .group(group).user(creator).role("OWNER").build());

        return group;
    }

    public List<Group> getAllGroups(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        return groupRepository.findByMember(user);
    }

    /** API projection with {@link #resolveDisplayName} for multi-member groups. */
    public GroupResponse toGroupResponse(Group group) {
        List<GroupMember> members = groupMemberRepository.findByGroup(group);
        String title = group.getName();
        return new GroupResponse(
                group.getId(),
                title,
                title,
                buildMembersPreview(members),
                members.size(),
                group.getCreatedBy().getId(),
                group.getCreatedAt());
    }

    /** Sorted member names for list subtitles; primary title is always {@link Group#getName()}. */
    private String buildMembersPreview(List<GroupMember> members) {
        if (members == null || members.isEmpty()) {
            return null;
        }
        List<String> names = new ArrayList<>();
        for (GroupMember m : members) {
            String n = m.getUser().getName();
            if (n != null && !n.isBlank()) {
                names.add(n.trim());
            }
        }
        names.sort(Comparator.naturalOrder());
        if (names.isEmpty()) {
            return null;
        }
        return String.join(", ", names);
    }

    public Group getGroup(UUID groupId) {
        return groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));
    }

    /** Adds a member by registered email or phone (must match an existing user account). */
    @Transactional
    public GroupMember addMemberByContact(UUID groupId, String emailOrPhone) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));
        User user = userLookupService.resolveRegisteredUser(emailOrPhone);
        return saveNewMember(group, user);
    }

    /** Adds a member by user id (internal / seed data). */
    @Transactional
    public GroupMember addMember(UUID groupId, UUID userId) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        return saveNewMember(group, user);
    }

    private GroupMember saveNewMember(Group group, User user) {
        if (groupMemberRepository.existsByGroupAndUser(group, user)) {
            throw new IllegalArgumentException("User is already a member of this group.");
        }

        return groupMemberRepository.save(GroupMember.builder()
                .group(group).user(user).role("MEMBER").build());
    }

    @Transactional
    public Group updateGroup(UUID groupId, String name) {
        Group group = getGroup(groupId);
        group.setName(name.trim());
        return groupRepository.save(group);
    }

    @Transactional
    public void removeMember(UUID groupId, UUID userId) {
        Group group = getGroup(groupId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        if (group.getCreatedBy().getId().equals(userId)) {
            throw new IllegalArgumentException("Cannot remove group owner.");
        }
        boolean unsettled = !balanceRepository.findByGroupAndOwedBy(group, user).isEmpty()
                || !balanceRepository.findByGroupAndOwedTo(group, user).isEmpty();
        if (unsettled) {
            throw new IllegalArgumentException("Cannot remove user with unsettled balances in this group.");
        }
        GroupMember member = groupMemberRepository.findByGroup(group).stream()
                .filter(m -> m.getUser().getId().equals(userId))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Member not found in group."));
        groupMemberRepository.delete(member);
    }

    @Transactional
    public void deleteGroup(UUID groupId) {
        Group group = getGroup(groupId);
        if (!balanceRepository.findByGroup(group).isEmpty()) {
            throw new IllegalArgumentException("Cannot delete group with unsettled balances.");
        }
        groupRepository.delete(group);
    }

    public List<GroupMember> getMembers(UUID groupId) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));
        return groupMemberRepository.findByGroup(group);
    }

    public boolean isMember(UUID groupId, UUID userId) {
        Group group = getGroup(groupId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        return groupMemberRepository.existsByGroupAndUser(group, user);
    }

    /**
     * Returns an existing two-member group shared only by these users, or creates one.
     * Allowed when there is a pending or accepted friend link between the two users.
     */
    @Transactional
    public Group ensurePairExpenseGroup(UUID currentUserId, UUID otherUserId) {
        if (currentUserId.equals(otherUserId)) {
            throw new IllegalArgumentException("You cannot open a shared ledger with yourself.");
        }
        if (!areLinkedForSharedLedger(currentUserId, otherUserId)) {
            throw new IllegalArgumentException(
                    "Shared ledgers are only available with people on your friends list (including open requests).");
        }
        User me = userRepository.findById(currentUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + currentUserId));
        User other = userRepository.findById(otherUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + otherUserId));

        Group existingTwo = null;
        for (Group g : groupRepository.findByMember(me)) {
            Set<UUID> ids = new HashSet<>();
            for (GroupMember m : groupMemberRepository.findByGroup(g)) {
                ids.add(m.getUser().getId());
            }
            if (!ids.contains(currentUserId) || !ids.contains(otherUserId)) {
                continue;
            }
            if (ids.size() == 2) {
                existingTwo = g;
                break;
            }
        }
        if (existingTwo != null) {
            return groupRepository.findById(existingTwo.getId()).orElseThrow();
        }

        String label = me.getName() + " · " + other.getName();
        Group created = createGroup(label, currentUserId);
        addMember(created.getId(), otherUserId);
        return groupRepository.findById(created.getId()).orElseThrow();
    }

    /** Pending or accepted friend link — used for direct (non-group) expenses only. */
    public boolean mayShareDirectExpense(UUID userIdA, UUID userIdB) {
        return areLinkedForSharedLedger(userIdA, userIdB);
    }

    private boolean areLinkedForSharedLedger(UUID userIdA, UUID userIdB) {
        User a = userRepository.findById(userIdA)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userIdA));
        return friendRepository.findByOwnerUserOrFriendUser(a, a).stream().anyMatch(f -> {
            if (!"PENDING".equals(f.getStatus()) && !"ACCEPTED".equals(f.getStatus())) {
                return false;
            }
            UUID o = f.getOwnerUser().getId();
            UUID p = f.getFriendUser().getId();
            return (o.equals(userIdA) && p.equals(userIdB)) || (o.equals(userIdB) && p.equals(userIdA));
        });
    }
}
