package com.split.expense.repository;

import com.split.expense.entity.ActivityLog;
import com.split.expense.entity.Group;
import com.split.expense.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ActivityLogRepository extends JpaRepository<ActivityLog, UUID> {
    List<ActivityLog> findByActorUser(User actorUser);

    List<ActivityLog> findByGroupOrderByCreatedAtDesc(Group group);

    /**
     * Personal activity feed only: entries the user directly performed or participated in.
     */
    @Query(
            """
                    select a from ActivityLog a
                    left join a.expense e
                    where a.actorUser.id = :userId
                       or (
                            e is not null
                            and (
                                e.paidBy.id = :userId
                                or exists (
                                    select 1
                                    from ExpenseParticipant ep
                                    where ep.expense = e and ep.user.id = :userId
                                )
                            )
                       )
                    order by a.createdAt desc
                    """)
    List<ActivityLog> findFeedForUser(@Param("userId") UUID userId);
}
