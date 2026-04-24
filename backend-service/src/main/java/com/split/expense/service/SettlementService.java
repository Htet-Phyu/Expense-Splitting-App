package com.split.expense.service;

import com.split.expense.entity.*;
import com.split.expense.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SettlementService {

    private final SettlementRepository settlementRepository;
    private final BalanceRepository balanceRepository;
    private final GroupRepository groupRepository;
    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;

    @Transactional
    public Settlement settle(UUID groupId, UUID payerUserId, UUID payeeUserId, BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Settlement amount must be positive.");
        }
        if (payerUserId.equals(payeeUserId)) {
            throw new IllegalArgumentException("Payer and payee must be different users.");
        }
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));
        User payer = userRepository.findById(payerUserId)
                .orElseThrow(() -> new IllegalArgumentException("Payer not found: " + payerUserId));
        User payee = userRepository.findById(payeeUserId)
                .orElseThrow(() -> new IllegalArgumentException("Payee not found: " + payeeUserId));

        Settlement settlement = settlementRepository.save(Settlement.builder()
                .group(group).payer(payer).payee(payee).amount(amount).build());

        Balance balance = balanceRepository.findByGroupAndOwedByAndOwedTo(group, payer, payee)
                .orElseThrow(() -> new IllegalArgumentException("No unsettled balance found for this payer/payee pair."));
        if (amount.compareTo(balance.getAmount()) > 0) {
            throw new IllegalArgumentException("Settlement amount cannot exceed current balance.");
        }
        BigDecimal remaining = balance.getAmount().subtract(amount);
        if (remaining.compareTo(BigDecimal.ZERO) == 0) {
            balanceRepository.delete(balance);
        } else {
            balance.setAmount(remaining);
            balanceRepository.save(balance);
        }

        activityLogRepository.save(ActivityLog.builder()
                .actorUser(payer).group(group)
                .action("SETTLEMENT_MADE")
                .details(payer.getName() + " paid " + payee.getName() + " $" + amount)
                .build());
        activityLogRepository.save(ActivityLog.builder()
                .actorUser(payee).group(group)
                .action("SETTLEMENT_RECEIVED")
                .details(payee.getName() + " received $" + amount + " from " + payer.getName())
                .build());

        return settlement;
    }

    @Transactional
    public Settlement settleFriend(UUID payerUserId, UUID payeeUserId, BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Settlement amount must be positive.");
        }
        if (payerUserId.equals(payeeUserId)) {
            throw new IllegalArgumentException("Payer and payee must be different users.");
        }
        User payer = userRepository.findById(payerUserId)
                .orElseThrow(() -> new IllegalArgumentException("Payer not found: " + payerUserId));
        User payee = userRepository.findById(payeeUserId)
                .orElseThrow(() -> new IllegalArgumentException("Payee not found: " + payeeUserId));

        Settlement settlement = settlementRepository.save(Settlement.builder()
                .group(null).payer(payer).payee(payee).amount(amount).build());

        Balance balance = balanceRepository.findByGroupAndOwedByAndOwedTo(null, payer, payee)
                .orElseThrow(() -> new IllegalArgumentException("No unsettled balance found for this payer/payee pair."));
        if (amount.compareTo(balance.getAmount()) > 0) {
            throw new IllegalArgumentException("Settlement amount cannot exceed current balance.");
        }
        BigDecimal remaining = balance.getAmount().subtract(amount);
        if (remaining.compareTo(BigDecimal.ZERO) == 0) {
            balanceRepository.delete(balance);
        } else {
            balance.setAmount(remaining);
            balanceRepository.save(balance);
        }

        activityLogRepository.save(ActivityLog.builder()
                .actorUser(payer)
                .action("SETTLEMENT_MADE")
                .details(payer.getName() + " paid " + payee.getName() + " $" + amount)
                .build());
        activityLogRepository.save(ActivityLog.builder()
                .actorUser(payee)
                .action("SETTLEMENT_RECEIVED")
                .details(payee.getName() + " received $" + amount + " from " + payer.getName())
                .build());

        return settlement;
    }

    public List<Balance> getBalancesForGroup(UUID groupId) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));
        return balanceRepository.findByGroup(group);
    }

    public List<Balance> getBalancesForUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        List<Balance> result = new ArrayList<>();
        result.addAll(balanceRepository.findByOwedBy(user));
        result.addAll(balanceRepository.findByOwedTo(user));
        return result;
    }

    public List<Settlement> getSettlementsForGroup(UUID groupId) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));
        return settlementRepository.findByGroupOrderByCreatedAtDesc(group);
    }

    public List<Settlement> getSettlementsForUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        List<Settlement> result = new ArrayList<>();
        result.addAll(settlementRepository.findByPayer(user));
        result.addAll(settlementRepository.findByPayee(user));
        return result;
    }
}
