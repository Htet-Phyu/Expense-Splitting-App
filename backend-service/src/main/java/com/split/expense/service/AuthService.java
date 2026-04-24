package com.split.expense.service;

import com.split.expense.dto.ApiDtos.*;
import com.split.expense.mapper.DtoMapper;
import com.split.expense.repository.UserRepository;
import com.split.expense.security.JwtService;
import com.split.expense.util.AuthContext;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserService userService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final AuthContext authContext;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        var user = userService.createUserWithPasswordHash(
                request.name(), request.email(), request.phone(), passwordEncoder.encode(request.password())
        );
        return new AuthResponse(jwtService.generateToken(user.getEmail()), DtoMapper.toUser(user));
    }

    public AuthResponse login(LoginRequest request) {
        String email = request.email().toLowerCase().trim();
        
        // Check if user exists first
        var user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found. Please check your email or register a new account."));
        
        // Check if user has a password (not a placeholder user)
        if (user.getPasswordHash() == null || user.getPasswordHash().isEmpty()) {
            throw new IllegalArgumentException("This account has no password set. Please complete your registration first.");
        }
        
        // Authenticate with the provided credentials
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, request.password())
            );
        } catch (org.springframework.security.authentication.BadCredentialsException e) {
            throw new IllegalArgumentException("Invalid password. Please try again.");
        }
        
        return new AuthResponse(jwtService.generateToken(user.getEmail()), DtoMapper.toUser(user));
    }

    public UserResponse me() {
        return DtoMapper.toUser(authContext.currentUser());
    }
}
