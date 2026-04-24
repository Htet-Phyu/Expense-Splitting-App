package com.split.expense.controller;

import com.split.expense.dto.ApiDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.split.expense.mapper.DtoMapper;
import com.split.expense.service.UserService;
import com.split.expense.util.AuthContext;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@Tag(name = "Users", description = "User profile APIs")
public class UserController {
    private final UserService userService;
    private final AuthContext authContext;

    @GetMapping("/{id}")
    @Operation(summary = "Get user profile by id")
    public UserResponse getById(@PathVariable UUID id) {
        if (!authContext.currentUser().getId().equals(id)) {
            throw new IllegalArgumentException("You can only access your own profile.");
        }
        return userService.getUserById(id).map(DtoMapper::toUser)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update user profile by id")
    public UserResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateUserRequest request) {
        if (!authContext.currentUser().getId().equals(id)) {
            throw new IllegalArgumentException("You can only update your own profile.");
        }
        return DtoMapper.toUser(userService.updateUser(id, request.name(), request.phone()));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete user profile by id")
    public void delete(@PathVariable UUID id) {
        if (!authContext.currentUser().getId().equals(id)) {
            throw new IllegalArgumentException("You can only delete your own profile.");
        }
        userService.deleteUser(id);
    }
}
