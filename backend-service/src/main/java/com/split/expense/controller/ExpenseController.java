package com.split.expense.controller;

import com.split.expense.dto.ApiDtos.CreateExpenseCommentRequest;
import com.split.expense.dto.ApiDtos.CreateExpenseRequest;
import com.split.expense.dto.ApiDtos.ExpenseCommentResponse;
import com.split.expense.dto.ApiDtos.ExpenseResponse;
import com.split.expense.entity.Expense;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.split.expense.mapper.DtoMapper;
import com.split.expense.service.ExpenseCommentService;
import com.split.expense.service.ExpenseService;
import com.split.expense.service.GroupService;
import com.split.expense.util.AuthContext;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/expenses")
@RequiredArgsConstructor
@Tag(name = "Expenses", description = "Expense creation and retrieval APIs")
public class ExpenseController {
    private final ExpenseService expenseService;
    private final ExpenseCommentService expenseCommentService;
    private final GroupService groupService;
    private final AuthContext authContext;

    @PostMapping
    @Operation(summary = "Create expense")
    public ExpenseResponse create(@Valid @RequestBody CreateExpenseRequest request) {
        UUID me = authContext.currentUser().getId();
        validateLedgerCreateRequest(me, request);
        Expense expense;
        if ("EQUAL".equalsIgnoreCase(request.splitType())) {
            List<UUID> participants = request.participants().stream().map(p -> p.userId()).toList();
            expense = expenseService.addEqualExpense(
                    me, request.groupId(), request.paidByUserId(), request.description(), request.amount(), request.expenseDate(), participants,
                    request.notes(), request.receiptImageBase64()
            );
        } else if ("UNEQUAL".equalsIgnoreCase(request.splitType())) {
            Map<UUID, java.math.BigDecimal> shares = new LinkedHashMap<>();
            request.participants().forEach(s -> shares.put(s.userId(), s.shareAmount()));
            expense = expenseService.addUnequalExpense(
                    me, request.groupId(), request.paidByUserId(), request.description(), request.amount(), request.expenseDate(), shares,
                    request.notes(), request.receiptImageBase64()
            );
        } else {
            throw new IllegalArgumentException("splitType must be EQUAL or UNEQUAL.");
        }
        return DtoMapper.toExpense(expense, expenseService.getParticipantsByExpense(expense));
    }

    /**
     * GROUP: {@code groupId} required; no auto pair group.
     * DIRECT: {@code groupId} must be null; exactly two participants (caller + friend); no group row is created or linked.
     */
    private void validateLedgerCreateRequest(UUID me, CreateExpenseRequest request) {
        String lt = request.ledgerType() == null ? null : request.ledgerType().trim();
        if (lt != null && !lt.isEmpty()) {
            String u = lt.toUpperCase();
            if ("DIRECT".equals(u)) {
                if (request.groupId() != null) {
                    throw new IllegalArgumentException("Direct expenses must not include groupId.");
                }
            } else if ("GROUP".equals(u)) {
                if (request.groupId() == null) {
                    throw new IllegalArgumentException("Group expenses require groupId.");
                }
            } else {
                throw new IllegalArgumentException("ledgerType must be DIRECT or GROUP when provided.");
            }
        }
        if (request.groupId() != null) {
            if (!groupService.isMember(request.groupId(), me)) {
                throw new IllegalArgumentException("You are not a member of this group.");
            }
        }
    }

    @GetMapping("/group/{groupId}")
    @Operation(summary = "List expenses by group")
    public List<ExpenseResponse> listByGroup(@PathVariable UUID groupId) {
        if (!groupService.isMember(groupId, authContext.currentUser().getId())) {
            throw new IllegalArgumentException("You do not have access to this group.");
        }
        return expenseService.getExpensesByGroup(groupId).stream()
                .map(expense -> DtoMapper.toExpense(expense, expenseService.getParticipantsByExpense(expense)))
                .toList();
    }

    @GetMapping
    @Operation(summary = "List my expenses")
    public List<ExpenseResponse> listMine() {
        return expenseService.getExpensesForUser(authContext.currentUser().getId()).stream()
                .map(expense -> DtoMapper.toExpense(expense, expenseService.getParticipantsByExpense(expense)))
                .toList();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get expense by id")
    public ExpenseResponse getById(@PathVariable UUID id) {
        Expense expense = expenseService.getExpense(id);
        UUID me = authContext.currentUser().getId();
        if (!expenseService.canUserAccessExpense(expense, me)) {
            throw new IllegalArgumentException("You do not have access to this expense.");
        }
        return DtoMapper.toExpense(expense, expenseService.getParticipantsByExpense(expense));
    }

    @GetMapping("/{id}/comments")
    @Operation(summary = "List comments on an expense")
    public List<ExpenseCommentResponse> listComments(@PathVariable UUID id) {
        return expenseCommentService.listForExpense(id, authContext.currentUser().getId());
    }

    @PostMapping("/{id}/comments")
    @Operation(summary = "Add a comment on an expense")
    public ExpenseCommentResponse addComment(@PathVariable UUID id, @Valid @RequestBody CreateExpenseCommentRequest request) {
        return expenseCommentService.add(id, authContext.currentUser().getId(), request.body());
    }
}
