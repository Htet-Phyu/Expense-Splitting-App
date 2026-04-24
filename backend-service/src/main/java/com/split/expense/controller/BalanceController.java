package com.split.expense.controller;

import com.split.expense.dto.ApiDtos.BalanceResponse;
import com.split.expense.dto.ApiDtos.CreateFriendSettlementRequest;
import com.split.expense.dto.ApiDtos.SettlementResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.split.expense.mapper.DtoMapper;
import com.split.expense.service.GroupService;
import com.split.expense.service.SettlementService;
import com.split.expense.util.AuthContext;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/balances")
@RequiredArgsConstructor
@Tag(name = "Balances", description = "Balance query APIs")
public class BalanceController {
    private final SettlementService settlementService;
    private final GroupService groupService;
    private final AuthContext authContext;

    @GetMapping
    @Operation(summary = "List my balances")
    public List<BalanceResponse> listMine() {
        return settlementService.getBalancesForUser(authContext.currentUser().getId()).stream().map(DtoMapper::toBalance).toList();
    }

    @GetMapping("/group/{groupId}")
    @Operation(summary = "List balances for group")
    public List<BalanceResponse> listByGroup(@PathVariable UUID groupId) {
        if (!groupService.isMember(groupId, authContext.currentUser().getId())) {
            throw new IllegalArgumentException("You do not have access to this group.");
        }
        return settlementService.getBalancesForGroup(groupId).stream().map(DtoMapper::toBalance).toList();
    }

    @PostMapping("/friend/settle")
    @Operation(summary = "Record a payment settlement between friends")
    public SettlementResponse settleFriend(@Valid @RequestBody CreateFriendSettlementRequest request) {
        UUID currentUserId = authContext.currentUser().getId();
        if (!request.payerUserId().equals(currentUserId) && !request.payeeUserId().equals(currentUserId)) {
            throw new IllegalArgumentException("You must be either the payer or payee.");
        }
        return DtoMapper.toSettlement(settlementService.settleFriend(request.payerUserId(), request.payeeUserId(), request.amount()));
    }
}
