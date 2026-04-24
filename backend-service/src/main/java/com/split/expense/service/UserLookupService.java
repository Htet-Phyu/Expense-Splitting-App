package com.split.expense.service;

import com.split.expense.entity.User;
import com.split.expense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Resolves a registered {@link User} by email or phone for friend requests and group invites.
 */
@Service
@RequiredArgsConstructor
public class UserLookupService {

    private static final Pattern SIMPLE_EMAIL =
            Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9][A-Za-z0-9.-]*\\.[A-Za-z]{2,}$");

    private final UserRepository userRepository;

    /** Looks up a user by email (if input contains @) or by phone (digits matched flexibly). 
     * If no registered user is found for an email, creates a placeholder user entry. */
    public User resolveRegisteredUser(String emailOrPhone) {
        if (emailOrPhone == null || emailOrPhone.isBlank()) {
            throw new IllegalArgumentException("Email or phone is required.");
        }
        String trimmed = emailOrPhone.trim();
        if (trimmed.contains("@")) {
            String email = trimmed.toLowerCase();
            if (!SIMPLE_EMAIL.matcher(email).matches()) {
                throw new IllegalArgumentException("Enter a valid email address.");
            }
            Optional<User> existing = userRepository.findByEmail(email);
            if (existing.isPresent()) {
                return existing.get();
            }
            // Create placeholder user for unregistered email
            User placeholder = User.builder()
                    .email(email)
                    .name(email.split("@")[0])  // Use email prefix as name
                    .passwordHash("")  // Placeholder users have no password (can't login)
                    .phone(null)
                    .build();
            return userRepository.save(placeholder);
        }
        return resolveByPhone(trimmed);
    }

    private User resolveByPhone(String trimmed) {
        Optional<User> exact = userRepository.findByPhone(trimmed);
        if (exact.isPresent()) {
            return exact.get();
        }
        String digits = trimmed.replaceAll("\\D", "");
        if (digits.isEmpty()) {
            throw new IllegalArgumentException("Enter a valid phone number (include digits).");
        }
        return userRepository.findByPhoneDigits(digits)
                .orElseThrow(() -> new IllegalArgumentException("No user is registered with that phone number."));
    }
}
