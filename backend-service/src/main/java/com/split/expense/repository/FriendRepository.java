package com.split.expense.repository;

import com.split.expense.entity.Friend;
import com.split.expense.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FriendRepository extends JpaRepository<Friend, UUID> {
    List<Friend> findByOwnerUser(User ownerUser);

    List<Friend> findByOwnerUserOrFriendUser(User ownerUser, User friendUser);

    boolean existsByOwnerUserAndFriendUser(User ownerUser, User friendUser);

    boolean existsByOwnerUserAndFriendUserAndStatus(User ownerUser, User friendUser, String status);

    boolean existsByOwnerUserAndEmailIgnoreCase(User ownerUser, String email);

    Optional<Friend> findByIdAndFriendUser(UUID id, User friendUser);

    List<Friend> findByFriendUserAndStatusOrderByCreatedAtDesc(User friendUser, String status);

    List<Friend> findByOwnerUserAndStatusOrderByCreatedAtDesc(User ownerUser, String status);
}
