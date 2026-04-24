package com.split.expense.controller;

import com.split.expense.dto.ApiDtos.CreateFriendRequest;
import com.split.expense.dto.ApiDtos.FriendResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.split.expense.mapper.DtoMapper;
import com.split.expense.service.FriendService;
import com.split.expense.util.AuthContext;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/friends")
@RequiredArgsConstructor
@Tag(name = "Friends", description = "Friend request and friendship APIs")
public class FriendController {
    private final FriendService friendService;
    private final AuthContext authContext;

    @GetMapping
    @Operation(summary = "List all friend relationships for the current user (any status)")
    public List<FriendResponse> list() {
        return friendService.getFriendsOf(authContext.currentUser().getId()).stream().map(DtoMapper::toFriend).toList();
    }

    @GetMapping("/accepted")
    @Operation(summary = "List accepted friends only")
    public List<FriendResponse> listAccepted() {
        return friendService.getAcceptedFriendships(authContext.currentUser().getId()).stream().map(DtoMapper::toFriend).toList();
    }

    @GetMapping("/requests/incoming")
    @Operation(summary = "Incoming friend requests (pending, you are the recipient)")
    public List<FriendResponse> incoming() {
        return friendService.getIncomingRequests(authContext.currentUser().getId()).stream().map(DtoMapper::toFriend).toList();
    }

    @GetMapping("/requests/outgoing")
    @Operation(summary = "Outgoing friend requests (pending, you are the sender)")
    public List<FriendResponse> outgoing() {
        return friendService.getOutgoingRequests(authContext.currentUser().getId()).stream().map(DtoMapper::toFriend).toList();
    }

    @PostMapping("/request")
    @Operation(
            summary = "Send friend request",
            description = "Looks up the other user by email or by phone (digits matched after stripping formatting). "
                    + "Cannot target yourself; duplicate pending or accepted friendships are rejected.")
    public FriendResponse request(@Valid @RequestBody CreateFriendRequest request) {
        return DtoMapper.toFriend(
                friendService.sendRequestByContact(authContext.currentUser().getId(), request.emailOrPhone()));
    }

    @PostMapping("/{id}/accept")
    @Operation(summary = "Accept friend request")
    public FriendResponse accept(@PathVariable UUID id) {
        return DtoMapper.toFriend(friendService.accept(id, authContext.currentUser().getId()));
    }

    @PostMapping("/{id}/reject")
    @Operation(summary = "Reject friend request")
    public FriendResponse reject(@PathVariable UUID id) {
        return DtoMapper.toFriend(friendService.reject(id, authContext.currentUser().getId()));
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel an outgoing pending friend request")
    public void cancel(@PathVariable UUID id) {
        friendService.cancelOutgoingRequest(id, authContext.currentUser().getId());
    }

    @DeleteMapping("/{friendId}")
    @Operation(summary = "Delete friendship or remove a rejected/cancelled entry")
    public void delete(@PathVariable UUID friendId) {
        friendService.removeFriend(friendId, authContext.currentUser().getId());
    }
}
