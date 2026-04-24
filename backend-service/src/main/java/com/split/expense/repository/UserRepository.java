package com.split.expense.repository;

import com.split.expense.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    Optional<User> findByPhone(String phone);

    @Query(
            value = """
                    SELECT * FROM users u
                    WHERE u.phone IS NOT NULL
                      AND regexp_replace(COALESCE(u.phone, ''), '[^0-9]', '', 'g') = :digits
                    LIMIT 1
                    """,
            nativeQuery = true)
    Optional<User> findByPhoneDigits(@Param("digits") String digits);
}
