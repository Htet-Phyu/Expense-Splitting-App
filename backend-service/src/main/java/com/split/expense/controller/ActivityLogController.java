package com.split.expense.controller;

import com.split.expense.dto.ApiDtos.ActivityLogResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.split.expense.mapper.DtoMapper;
import com.split.expense.service.ActivityLogService;
import com.split.expense.service.GroupService;
import com.split.expense.util.AuthContext;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/activity")
@RequiredArgsConstructor
@Tag(name = "Activity", description = "Activity feed APIs")
public class ActivityLogController {
    private final ActivityLogService activityLogService;
    private final GroupService groupService;
    private final AuthContext authContext;

    @GetMapping
    @Operation(
            summary = "Activity feed for the current user",
            description = "Expenses and settlements only from groups you are a member of, newest first.")
    public List<ActivityLogResponse> mine() {
        return activityLogService.getMine(authContext.currentUser().getId()).stream().map(DtoMapper::toActivity).toList();
    }

    @GetMapping("/group/{groupId}")
    @Operation(summary = "List group activity")
    public List<ActivityLogResponse> listByGroup(@PathVariable UUID groupId) {
        if (!groupService.isMember(groupId, authContext.currentUser().getId())) {
            throw new IllegalArgumentException("You do not have access to this group.");
        }
        return activityLogService.getByGroup(groupId).stream().map(DtoMapper::toActivity).toList();
    }
}
