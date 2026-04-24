package com.split.expense.service;

import com.split.expense.entity.ActivityLog;
import com.split.expense.entity.Group;
import com.split.expense.repository.ActivityLogRepository;
import com.split.expense.repository.GroupRepository;
import com.split.expense.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ActivityLogService {

    private final ActivityLogRepository activityLogRepository;
    private final GroupRepository groupRepository;
    private final UserRepository userRepository;

    public List<ActivityLog> getByGroup(UUID groupId) {
        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));
        return activityLogRepository.findByGroupOrderByCreatedAtDesc(group);
    }

    public List<ActivityLog> getMine(UUID userId) {
        userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        return activityLogRepository.findFeedForUser(userId);
    }
}
