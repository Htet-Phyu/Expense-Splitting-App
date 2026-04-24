package com.split.expense.service;

import com.split.expense.entity.Expense;
import com.split.expense.entity.ExpenseComment;
import com.split.expense.entity.User;
import com.split.expense.mapper.DtoMapper;
import com.split.expense.repository.ExpenseCommentRepository;
import com.split.expense.repository.UserRepository;
import com.split.expense.dto.ApiDtos.ExpenseCommentResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ExpenseCommentService {

    private final ExpenseCommentRepository commentRepository;
    private final ExpenseService expenseService;
    private final UserRepository userRepository;

    public List<ExpenseCommentResponse> listForExpense(UUID expenseId, UUID currentUserId) {
        Expense expense = expenseService.getExpense(expenseId);
        ensureExpenseAccess(expense, currentUserId);
        return commentRepository.findByExpenseOrderByCreatedAtAsc(expense).stream()
                .map(DtoMapper::toExpenseComment)
                .toList();
    }

    @Transactional
    public ExpenseCommentResponse add(UUID expenseId, UUID authorUserId, String body) {
        if (body == null || body.isBlank()) {
            throw new IllegalArgumentException("Comment cannot be empty.");
        }
        String trimmed = body.trim();
        if (trimmed.length() > 2000) {
            throw new IllegalArgumentException("Comment is too long.");
        }
        Expense expense = expenseService.getExpense(expenseId);
        ensureExpenseAccess(expense, authorUserId);
        User author = userRepository.findById(authorUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        ExpenseComment saved = commentRepository.save(ExpenseComment.builder()
                .expense(expense)
                .author(author)
                .body(trimmed)
                .build());
        return DtoMapper.toExpenseComment(saved);
    }

    private void ensureExpenseAccess(Expense expense, UUID userId) {
        if (!expenseService.canUserAccessExpense(expense, userId)) {
            throw new IllegalArgumentException("You do not have access to this expense.");
        }
    }
}
