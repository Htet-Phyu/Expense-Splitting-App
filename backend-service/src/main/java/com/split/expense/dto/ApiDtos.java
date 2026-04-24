package com.split.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public class ApiDtos {
    @Schema(description = "User registration payload")
    public record RegisterRequest(@NotBlank String name, @Email @NotBlank String email, @NotBlank String password, String phone) {}
    @Schema(description = "User login payload")
    public record LoginRequest(@Email @NotBlank String email, @NotBlank String password) {}
    @Schema(description = "Authentication response with JWT and user profile")
    public record AuthResponse(String token, UserResponse user) {}

    public record UserResponse(UUID id, String name, String email, String phone, LocalDateTime createdAt) {}
    public record CreateUserRequest(@NotBlank String name, @Email @NotBlank String email, String phone) {}
    public record UpdateUserRequest(@NotBlank String name, String phone) {}

    public record FriendResponse(
            UUID id,
            UUID ownerUserId,
            UUID friendUserId,
            @Schema(description = "Display name of the user who sent the request") String ownerName,
            @Schema(description = "Display name of the user who receives the request") String friendName,
            @Schema(description = "Denormalized snapshot at creation time") String name,
            String email,
            String phone,
            String status,
            LocalDateTime createdAt
    ) {}

    @Schema(description = "Identify the person to invite using their registered email or phone number")
    public record CreateFriendRequest(
            @NotBlank(message = "Email or phone is required")
            @Schema(
                    description = "Friend's email (e.g. alex@example.com) or phone. For phone, only digits are compared; formatting is ignored.",
                    example = "alex@example.com",
                    requiredMode = Schema.RequiredMode.REQUIRED)
            String emailOrPhone
    ) {}

    public record GroupResponse(
            UUID id,
            @Schema(description = "Stored group name (as entered or auto-generated for pairs)") String name,
            @Schema(description = "Same as name; kept for backward compatibility with older clients") String displayName,
            @Schema(description = "Comma-separated member names for secondary labels in lists (null if unknown)")
                    String membersPreview,
            @Schema(description = "Number of members in the group") int memberCount,
            UUID createdByUserId,
            LocalDateTime createdAt) {}
    public record CreateGroupRequest(@NotBlank String name) {}

    @Schema(description = "Create or return a two-person group for splitting with one other user")
    public record PairGroupRequest(@NotNull UUID otherUserId) {}
    public record UpdateGroupRequest(@NotBlank String name) {}
    public record GroupMemberResponse(
            UUID id,
            UUID groupId,
            UUID userId,
            @Schema(description = "Member display name") String userName,
            @Schema(description = "Member email") String userEmail,
            String role,
            LocalDateTime joinedAt
    ) {}

    @Schema(description = "Invite someone who already has an account, using their registered email or phone")
    public record AddGroupMemberRequest(
            @NotBlank(message = "Email or phone is required")
            @Schema(
                    description = "Member's email or phone (same as their login profile).",
                    example = "alex@example.com",
                    requiredMode = Schema.RequiredMode.REQUIRED)
            String emailOrPhone
    ) {}

    public record ShareItem(@NotNull UUID userId, @DecimalMin(value = "0.0", inclusive = true) BigDecimal shareAmount) {}
    @Schema(description = "Create expense payload")
    public record CreateExpenseRequest(
            @Schema(description = "GROUP: required. DIRECT: must be null (no group is created or linked).")
            UUID groupId,
            @Schema(description = "Optional explicit mode: GROUP or DIRECT. When set, must match groupId presence.")
            String ledgerType,
            @NotNull UUID paidByUserId,
            @NotBlank String description,
            @DecimalMin(value = "0.0", inclusive = false) BigDecimal amount,
            @NotNull LocalDate expenseDate,
            @NotBlank String splitType,
            @NotEmpty List<@Valid ShareItem> participants,
            @Size(max = 4000) String notes,
            String receiptImageBase64
    ) {}
    public record ExpenseParticipantResponse(UUID userId, BigDecimal shareAmount, BigDecimal paidAmount) {}
    public record ExpenseResponse(
            UUID id, UUID groupId, UUID paidByUserId, String description, BigDecimal amount,
            LocalDate expenseDate, String splitType, LocalDateTime createdAt,
            String notes, String receiptImageBase64,
            List<ExpenseParticipantResponse> participants
    ) {}

    public record CreateExpenseCommentRequest(@NotBlank @Size(max = 2000) String body) {}
    public record ExpenseCommentResponse(UUID id, UUID authorUserId, String authorName, String body, LocalDateTime createdAt) {}

    public record BalanceResponse(
            UUID id,
            UUID groupId,
            UUID owedByUserId,
            UUID owedToUserId,
            @Schema(description = "Display name of the user who owes") String owedByName,
            @Schema(description = "Display name of the user who is owed") String owedToName,
            BigDecimal amount,
            LocalDateTime updatedAt) {}

    public record CreateSettlementRequest(
            @NotNull UUID groupId,
            @NotNull UUID payerUserId,
            @NotNull UUID payeeUserId,
            @DecimalMin(value = "0.0", inclusive = false) BigDecimal amount
    ) {}
    public record CreateFriendSettlementRequest(
            @NotNull UUID payerUserId,
            @NotNull UUID payeeUserId,
            @DecimalMin(value = "0.0", inclusive = false) BigDecimal amount
    ) {}
    public record SettlementResponse(UUID id, UUID groupId, UUID payerUserId, UUID payeeUserId, BigDecimal amount, LocalDateTime createdAt) {}

    public record ActivityLogResponse(UUID id, UUID actorUserId, String actorName, UUID groupId, UUID expenseId, String action, String details, LocalDateTime createdAt) {}
}
