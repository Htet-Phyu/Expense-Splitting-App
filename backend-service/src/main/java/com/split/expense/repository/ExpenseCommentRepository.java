package com.split.expense.repository;

import com.split.expense.entity.Expense;
import com.split.expense.entity.ExpenseComment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ExpenseCommentRepository extends JpaRepository<ExpenseComment, UUID> {
    List<ExpenseComment> findByExpenseOrderByCreatedAtAsc(Expense expense);
}
