package com.split.expense.mapper;

import com.split.expense.dto.ApiDtos.*;
import com.split.expense.entity.*;

import java.util.List;
import java.util.UUID;

public final class DtoMapper {
    private DtoMapper() {}

    public static UserResponse toUser(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getPhone(), user.getCreatedAt());
    }

    public static FriendResponse toFriend(Friend friend) {
        return new FriendResponse(
                friend.getId(),
                friend.getOwnerUser().getId(),
                friend.getFriendUser() == null ? null : friend.getFriendUser().getId(),
                friend.getOwnerUser().getName(),
                friend.getFriendUser() == null ? null : friend.getFriendUser().getName(),
                friend.getName(),
                friend.getEmail(),
                friend.getPhone(),
                friend.getStatus(),
                friend.getCreatedAt()
        );
    }

    /** Prefer {@link com.split.expense.service.GroupService#toGroupResponse(Group)} for API responses. */
    public static GroupResponse toGroup(Group group) {
        return new GroupResponse(
                group.getId(), group.getName(), group.getName(), null, 0, group.getCreatedBy().getId(), group.getCreatedAt());
    }

    public static GroupMemberResponse toGroupMember(GroupMember member) {
        User u = member.getUser();
        return new GroupMemberResponse(
                member.getId(),
                member.getGroup().getId(),
                u.getId(),
                u.getName(),
                u.getEmail(),
                member.getRole(),
                member.getJoinedAt()
        );
    }

    public static ExpenseResponse toExpense(Expense expense, List<ExpenseParticipant> participants) {
        List<ExpenseParticipantResponse> participantResponses = participants.stream()
                .map(p -> new ExpenseParticipantResponse(p.getUser().getId(), p.getShareAmount(), p.getPaidAmount()))
                .toList();
        UUID gid = expense.getGroup() == null ? null : expense.getGroup().getId();
        return new ExpenseResponse(
                expense.getId(), gid, expense.getPaidBy().getId(), expense.getDescription(), expense.getAmount(),
                expense.getExpenseDate(), expense.getSplitType(), expense.getCreatedAt(),
                expense.getNotes(), expense.getReceiptImageBase64(), participantResponses
        );
    }

    public static ExpenseCommentResponse toExpenseComment(ExpenseComment c) {
        return new ExpenseCommentResponse(
                c.getId(), c.getAuthor().getId(), c.getAuthor().getName(), c.getBody(), c.getCreatedAt());
    }

    public static BalanceResponse toBalance(Balance balance) {
        User by = balance.getOwedBy();
        User to = balance.getOwedTo();
        UUID balanceGroupId = balance.getGroup() == null ? null : balance.getGroup().getId();
        return new BalanceResponse(
                balance.getId(),
                balanceGroupId,
                by.getId(),
                to.getId(),
                by.getName(),
                to.getName(),
                balance.getAmount(),
                balance.getUpdatedAt());
    }

    public static SettlementResponse toSettlement(Settlement settlement) {
        return new SettlementResponse(
                settlement.getId(), settlement.getGroup().getId(), settlement.getPayer().getId(), settlement.getPayee().getId(),
                settlement.getAmount(), settlement.getCreatedAt()
        );
    }

    public static ActivityLogResponse toActivity(ActivityLog log) {
        return new ActivityLogResponse(
                log.getId(),
                log.getActorUser().getId(),
                log.getActorUser().getName(),
                log.getGroup() == null ? null : log.getGroup().getId(),
                log.getExpense() == null ? null : log.getExpense().getId(),
                log.getAction(),
                log.getDetails(),
                log.getCreatedAt()
        );
    }
}
