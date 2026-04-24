package com.split.expense.service;

import com.split.expense.entity.*;
import com.split.expense.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final ExpenseParticipantRepository participantRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final GroupService groupService;
    private final UserRepository userRepository;
    private final BalanceRepository balanceRepository;
    private final ActivityLogRepository activityLogRepository;

    /**
     * @param groupId non-null for a group expense; null for a direct (friend-only) expense — no group is created or linked.
     */
    @Transactional
    public Expense addEqualExpense(UUID actingUserId, UUID groupId, UUID paidByUserId,
                                   String description, BigDecimal amount,
                                   LocalDate expenseDate, List<UUID> participantIds,
                                   String notes, String receiptImageBase64) {
        validateAmount(amount);
        User paidBy = findUser(paidByUserId);
        Group group = null;
        if (groupId != null) {
            group = findGroup(groupId);
            validateGroupMembership(group, paidByUserId, participantIds);
        } else {
            validateDirectTwoPerson(actingUserId, paidByUserId, participantIds);
        }

        Expense expense = expenseRepository.save(Expense.builder()
                .group(group).paidBy(paidBy).description(description.trim())
                .amount(amount).expenseDate(expenseDate).splitType("EQUAL")
                .notes(trimToNull(notes))
                .receiptImageBase64(trimToNull(receiptImageBase64))
                .build());

        List<BigDecimal> shares = splitEqualWithRounding(amount, participantIds.size());

        for (int i = 0; i < participantIds.size(); i++) {
            UUID uid = participantIds.get(i);
            User participant = findUser(uid);
            BigDecimal share = shares.get(i);
            BigDecimal paid = uid.equals(paidByUserId) ? amount : BigDecimal.ZERO;
            participantRepository.save(ExpenseParticipant.builder()
                    .expense(expense).user(participant)
                    .shareAmount(share).paidAmount(paid).build());
            if (!uid.equals(paidByUserId)) {
                adjustBalance(group, participant, paidBy, share);
            }
        }

        log(paidBy, group, expense, "EXPENSE_ADDED",
                "Added '" + description + "' $" + amount + " paid by " + paidBy.getName());
        return expense;
    }

    @Transactional
    public Expense addUnequalExpense(UUID actingUserId, UUID groupId, UUID paidByUserId,
                                     String description, BigDecimal amount,
                                     LocalDate expenseDate, Map<UUID, BigDecimal> shares,
                                     String notes, String receiptImageBase64) {
        validateAmount(amount);
        User paidBy = findUser(paidByUserId);
        validateShares(shares, amount);
        Group group = null;
        if (groupId != null) {
            group = findGroup(groupId);
            validateGroupMembership(group, paidByUserId, shares.keySet().stream().toList());
        } else {
            validateDirectTwoPerson(actingUserId, paidByUserId, shares.keySet().stream().toList());
        }

        Expense expense = expenseRepository.save(Expense.builder()
                .group(group).paidBy(paidBy).description(description.trim())
                .amount(amount).expenseDate(expenseDate).splitType("UNEQUAL")
                .notes(trimToNull(notes))
                .receiptImageBase64(trimToNull(receiptImageBase64))
                .build());

        for (Map.Entry<UUID, BigDecimal> entry : shares.entrySet()) {
            UUID uid = entry.getKey();
            User participant = findUser(uid);
            BigDecimal paid = uid.equals(paidByUserId) ? amount : BigDecimal.ZERO;
            participantRepository.save(ExpenseParticipant.builder()
                    .expense(expense).user(participant)
                    .shareAmount(entry.getValue()).paidAmount(paid).build());
            if (!uid.equals(paidByUserId) && entry.getValue().compareTo(BigDecimal.ZERO) > 0) {
                adjustBalance(group, participant, paidBy, entry.getValue());
            }
        }

        log(paidBy, group, expense, "EXPENSE_ADDED",
                "Added '" + description + "' $" + amount + " (unequal split)");
        return expense;
    }

    public boolean canUserAccessExpense(Expense expense, UUID userId) {
        if (expense.getGroup() != null) {
            return groupMemberRepository.existsByGroupAndUser(expense.getGroup(), findUser(userId));
        }
        if (expense.getPaidBy().getId().equals(userId)) {
            return true;
        }
        return participantRepository.findByExpense(expense).stream()
                .anyMatch(p -> p.getUser().getId().equals(userId));
    }

    public List<Expense> getExpensesByGroup(UUID groupId) {
        return expenseRepository.findByGroup(findGroup(groupId));
    }

    public List<Expense> getExpensesForUser(UUID userId) {
        User user = findUser(userId);
        Set<Expense> expenses = new LinkedHashSet<>(expenseRepository.findByPaidBy(user));
        participantRepository.findByUser(user).forEach(p -> expenses.add(p.getExpense()));
        return expenses.stream().toList();
    }

    public Expense getExpense(UUID expenseId) {
        return expenseRepository.findById(expenseId)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found: " + expenseId));
    }

    public List<ExpenseParticipant> getParticipantsByExpense(Expense expense) {
        return participantRepository.findByExpense(expense);
    }

    private void validateDirectTwoPerson(UUID actingUserId, UUID paidByUserId, List<UUID> participantIds) {
        if (participantIds == null || new HashSet<>(participantIds).size() != 2) {
            throw new IllegalArgumentException("Direct expense requires exactly two participants.");
        }
        if (!participantIds.contains(actingUserId)) {
            throw new IllegalArgumentException("You must be included in a direct expense.");
        }
        if (!participantIds.contains(paidByUserId)) {
            throw new IllegalArgumentException("Payer must be included in participants.");
        }
        UUID other = participantIds.stream().filter(id -> !id.equals(actingUserId)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Direct expense requires a second participant."));
        if (!groupService.mayShareDirectExpense(actingUserId, other)) {
            throw new IllegalArgumentException(
                    "Direct expenses are only allowed with someone on your friends list (including open requests).");
        }
    }

    private void adjustBalance(Group groupOrNull, User owedBy, User owedTo, BigDecimal amount) {
        if (groupOrNull == null) {
            adjustDirectBalance(owedBy, owedTo, amount);
            return;
        }
        balanceRepository.findByGroupAndOwedByAndOwedTo(groupOrNull, owedTo, owedBy).ifPresentOrElse(
                reverse -> {
                    BigDecimal remaining = reverse.getAmount().subtract(amount);
                    if (remaining.compareTo(BigDecimal.ZERO) > 0) {
                        reverse.setAmount(remaining);
                        balanceRepository.save(reverse);
                    } else if (remaining.compareTo(BigDecimal.ZERO) < 0) {
                        balanceRepository.delete(reverse);
                        balanceRepository.save(Balance.builder()
                                .group(groupOrNull).owedBy(owedBy).owedTo(owedTo)
                                .amount(remaining.abs()).build());
                    } else {
                        balanceRepository.delete(reverse);
                    }
                },
                () -> balanceRepository.findByGroupAndOwedByAndOwedTo(groupOrNull, owedBy, owedTo)
                        .ifPresentOrElse(
                                existing -> {
                                    existing.setAmount(existing.getAmount().add(amount));
                                    balanceRepository.save(existing);
                                },
                                () -> balanceRepository.save(Balance.builder()
                                        .group(groupOrNull).owedBy(owedBy).owedTo(owedTo)
                                        .amount(amount).build())
                        )
        );
    }

    private void adjustDirectBalance(User owedBy, User owedTo, BigDecimal amount) {
        balanceRepository.findDirectByOwedByAndOwedTo(owedTo, owedBy).ifPresentOrElse(
                reverse -> {
                    BigDecimal remaining = reverse.getAmount().subtract(amount);
                    if (remaining.compareTo(BigDecimal.ZERO) > 0) {
                        reverse.setAmount(remaining);
                        balanceRepository.save(reverse);
                    } else if (remaining.compareTo(BigDecimal.ZERO) < 0) {
                        balanceRepository.delete(reverse);
                        balanceRepository.save(Balance.builder()
                                .group(null).owedBy(owedBy).owedTo(owedTo)
                                .amount(remaining.abs()).build());
                    } else {
                        balanceRepository.delete(reverse);
                    }
                },
                () -> balanceRepository.findDirectByOwedByAndOwedTo(owedBy, owedTo)
                        .ifPresentOrElse(
                                existing -> {
                                    existing.setAmount(existing.getAmount().add(amount));
                                    balanceRepository.save(existing);
                                },
                                () -> balanceRepository.save(Balance.builder()
                                        .group(null).owedBy(owedBy).owedTo(owedTo)
                                        .amount(amount).build())
                        )
        );
    }

    private void log(User actor, Group groupOrNull, Expense expense, String action, String details) {
        activityLogRepository.save(ActivityLog.builder()
                .actorUser(actor).group(groupOrNull).expense(expense)
                .action(action).details(details).build());
    }

    private static String trimToNull(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private void validateAmount(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Expense amount must be positive.");
        }
    }

    private List<BigDecimal> splitEqualWithRounding(BigDecimal amount, int count) {
        BigDecimal base = amount.divide(BigDecimal.valueOf(count), 2, RoundingMode.DOWN);
        BigDecimal remainder = amount.subtract(base.multiply(BigDecimal.valueOf(count)));
        int cents = remainder.multiply(new BigDecimal("100")).intValue();
        List<BigDecimal> shares = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            shares.add(base.add(i < cents ? new BigDecimal("0.01") : BigDecimal.ZERO));
        }
        return shares;
    }

    private void validateShares(Map<UUID, BigDecimal> shares, BigDecimal amount) {
        if (shares == null || shares.isEmpty()) {
            throw new IllegalArgumentException("Participants are required.");
        }
        BigDecimal total = BigDecimal.ZERO;
        boolean anyPositive = false;
        for (BigDecimal share : shares.values()) {
            if (share == null || share.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("Share amounts cannot be negative.");
            }
            if (share.compareTo(BigDecimal.ZERO) > 0) {
                anyPositive = true;
            }
            total = total.add(share);
        }
        if (!anyPositive) {
            throw new IllegalArgumentException("At least one participant must have a positive share.");
        }
        if (total.setScale(2, RoundingMode.HALF_UP).compareTo(amount.setScale(2, RoundingMode.HALF_UP)) != 0) {
            throw new IllegalArgumentException("Sum of shares must equal total amount.");
        }
    }

    private void validateGroupMembership(Group group, UUID paidByUserId, List<UUID> participantIds) {
        if (participantIds == null || participantIds.isEmpty()) {
            throw new IllegalArgumentException("At least one participant is required.");
        }
        if (!participantIds.contains(paidByUserId)) {
            throw new IllegalArgumentException("Payer must be included in participants.");
        }
        for (UUID userId : participantIds) {
            User user = findUser(userId);
            if (!groupMemberRepository.existsByGroupAndUser(group, user)) {
                throw new IllegalArgumentException("Participant is not a member of this group: " + userId);
            }
        }
    }

    private Group findGroup(UUID id) {
        return groupRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + id));
    }

    private User findUser(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));
    }
}
