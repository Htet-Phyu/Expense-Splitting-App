package com.split.expense.controller;

import com.split.expense.dto.ApiDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.split.expense.mapper.DtoMapper;
import com.split.expense.service.ExpenseService;
import com.split.expense.service.GroupService;
import com.split.expense.util.AuthContext;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/groups")
@RequiredArgsConstructor
@Tag(name = "Groups", description = "Group and group-member APIs")
public class GroupController {
    private final GroupService groupService;
    private final ExpenseService expenseService;
    private final AuthContext authContext;

    @PostMapping
    @Operation(summary = "Create group")
    public GroupResponse create(@Valid @RequestBody CreateGroupRequest request) {
        return groupService.toGroupResponse(groupService.createGroup(request.name(), authContext.currentUser().getId()));
    }

    @PostMapping("/pair")
    @Operation(
            summary = "Get or create a two-person expense group",
            description = "For splitting costs with one other person who is already on your friends list (accepted or pending request).")
    public GroupResponse ensurePair(@Valid @RequestBody PairGroupRequest request) {
        return groupService.toGroupResponse(
                groupService.ensurePairExpenseGroup(authContext.currentUser().getId(), request.otherUserId()));
    }

    @GetMapping
    @Operation(summary = "List my groups")
    public List<GroupResponse> list() {
        return groupService.getAllGroups(authContext.currentUser().getId()).stream().map(groupService::toGroupResponse).toList();
    }

    @GetMapping("/{groupId}")
    @Operation(summary = "Get group details")
    public GroupResponse get(@PathVariable UUID groupId) {
        ensureGroupMember(groupId);
        return groupService.toGroupResponse(groupService.getGroup(groupId));
    }

    @PutMapping("/{groupId}")
    @Operation(summary = "Update group")
    public GroupResponse update(@PathVariable UUID groupId, @Valid @RequestBody UpdateGroupRequest request) {
        ensureGroupMember(groupId);
        return groupService.toGroupResponse(groupService.updateGroup(groupId, request.name()));
    }

    @DeleteMapping("/{groupId}")
    @Operation(summary = "Delete group")
    public void delete(@PathVariable UUID groupId) {
        ensureGroupMember(groupId);
        groupService.deleteGroup(groupId);
    }

    @GetMapping("/{groupId}/members")
    @Operation(summary = "List group members")
    public List<GroupMemberResponse> members(@PathVariable UUID groupId) {
        ensureGroupMember(groupId);
        return groupService.getMembers(groupId).stream().map(DtoMapper::toGroupMember).toList();
    }

    @PostMapping("/{groupId}/members")
    @Operation(summary = "Add group member", description = "Invite a registered user by email or phone (same as their account).")
    public GroupMemberResponse addMember(@PathVariable UUID groupId, @Valid @RequestBody AddGroupMemberRequest request) {
        ensureGroupMember(groupId);
        return DtoMapper.toGroupMember(groupService.addMemberByContact(groupId, request.emailOrPhone()));
    }

    @DeleteMapping("/{groupId}/members/{userId}")
    @Operation(summary = "Remove group member")
    public void removeMember(@PathVariable UUID groupId, @PathVariable UUID userId) {
        ensureGroupMember(groupId);
        groupService.removeMember(groupId, userId);
    }

    @GetMapping("/{groupId}/expenses")
    @Operation(summary = "List expenses in group")
    public List<ExpenseResponse> expenses(@PathVariable UUID groupId) {
        ensureGroupMember(groupId);
        return expenseService.getExpensesByGroup(groupId).stream()
                .map(expense -> DtoMapper.toExpense(expense, expenseService.getParticipantsByExpense(expense)))
                .toList();
    }

    private void ensureGroupMember(UUID groupId) {
        if (!groupService.isMember(groupId, authContext.currentUser().getId())) {
            throw new IllegalArgumentException("You do not have access to this group.");
        }
    }
}
