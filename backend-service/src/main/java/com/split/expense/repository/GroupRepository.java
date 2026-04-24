package com.split.expense.repository;

import com.split.expense.entity.Group;
import com.split.expense.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface GroupRepository extends JpaRepository<Group, UUID> {
    List<Group> findByCreatedBy(User createdBy);
    @Query("select distinct g from Group g join g.members m where m.user = :user")
    List<Group> findByMember(User user);
}
