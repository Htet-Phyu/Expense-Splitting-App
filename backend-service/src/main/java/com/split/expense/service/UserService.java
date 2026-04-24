package com.split.expense.service;

import com.split.expense.entity.User;
import com.split.expense.entity.Friend;
import com.split.expense.repository.BalanceRepository;
import com.split.expense.repository.FriendRepository;
import com.split.expense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final BalanceRepository balanceRepository;
    private final FriendRepository friendRepository;

    @Transactional
    public User createUser(String name, String email, String phone) {
        String normalizedEmail = email.trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException("User with email '" + normalizedEmail + "' already exists.");
        }
        return userRepository.save(
                User.builder().name(name.trim()).email(normalizedEmail).phone(phone).passwordHash("NO_LOGIN").build());
    }

    @Transactional
    public User createUserWithPasswordHash(String name, String email, String phone, String passwordHash) {
        String normalizedEmail = email.trim().toLowerCase();
        var existingUser = userRepository.findByEmail(normalizedEmail);
        
        if (existingUser.isPresent()) {
            User user = existingUser.get();
            // If placeholder user (empty password), upgrade them to full user
            if (user.getPasswordHash() == null || user.getPasswordHash().isEmpty() || user.getPasswordHash().equals("")) {
                user.setName(name.trim());
                user.setPhone(phone);
                user.setPasswordHash(passwordHash);
                userRepository.save(user);
                
                // Auto-accept any pending friend invitations for this newly registered user
                List<Friend> pendingInvites = friendRepository.findByFriendUserAndStatusOrderByCreatedAtDesc(user, "PENDING");
                for (Friend invite : pendingInvites) {
                    invite.setStatus("ACCEPTED");
                    friendRepository.save(invite);
                }
                
                return user;
            } else {
                // User already registered with password
                throw new IllegalArgumentException("User with email '" + normalizedEmail + "' already exists.");
            }
        }
        
        return userRepository.save(
                User.builder().name(name.trim()).email(normalizedEmail).phone(phone).passwordHash(passwordHash).build());
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public Optional<User> getUserById(UUID id) {
        return userRepository.findById(id);
    }

    public Optional<User> getUserByEmail(String email) {
        return userRepository.findByEmail(email);
    }

    @Transactional
    public User updateUser(UUID id, String name, String phone) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));
        user.setName(name.trim());
        user.setPhone(phone);
        return userRepository.save(user);
    }

    @Transactional
    public void deleteUser(UUID id) {
        if (!userRepository.existsById(id)) {
            throw new IllegalArgumentException("User not found: " + id);
        }
        User user = userRepository.getReferenceById(id);
        boolean hasUnsettled = !balanceRepository.findByOwedBy(user).isEmpty() || !balanceRepository.findByOwedTo(user).isEmpty();
        if (hasUnsettled) {
            throw new IllegalArgumentException("Cannot remove user with unsettled balances.");
        }
        userRepository.deleteById(id);
    }
}
