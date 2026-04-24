package com.split.expense.repository;

import com.split.expense.entity.Balance;
import com.split.expense.entity.Group;
import com.split.expense.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

@Repository
public interface BalanceRepository extends JpaRepository<Balance, UUID> {
    List<Balance> findByGroup(Group group);
    List<Balance> findByOwedBy(User owedBy);
    List<Balance> findByOwedTo(User owedTo);
    List<Balance> findByGroupAndOwedBy(Group group, User owedBy);
    List<Balance> findByGroupAndOwedTo(Group group, User owedTo);
    Optional<Balance> findByGroupAndOwedByAndOwedTo(Group group, User owedBy, User owedTo);

    @Query("select b from Balance b where b.group is null and b.owedBy = :owedBy and b.owedTo = :owedTo")
    Optional<Balance> findDirectByOwedByAndOwedTo(@Param("owedBy") User owedBy, @Param("owedTo") User owedTo);
}
