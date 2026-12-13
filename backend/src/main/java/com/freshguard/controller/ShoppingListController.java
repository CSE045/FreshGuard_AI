package com.freshguard.controller;

import com.freshguard.dto.ShoppingListItemRequest;
import com.freshguard.dto.ShoppingListItemResponse;
import com.freshguard.dto.ShoppingSuggestionResponse;
import com.freshguard.entity.User;
import com.freshguard.repository.UserRepository;
import com.freshguard.service.ShoppingListService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/shopping-list")
public class ShoppingListController {

    private final ShoppingListService shoppingListService;
    private final UserRepository userRepository;

    public ShoppingListController(ShoppingListService shoppingListService, UserRepository userRepository) {
        this.shoppingListService = shoppingListService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<List<ShoppingListItemResponse>> getItems() {
        return ResponseEntity.ok(shoppingListService.getItems(currentUser().getId()));
    }

    @PostMapping
    public ResponseEntity<ShoppingListItemResponse> createItem(
            @Valid @RequestBody ShoppingListItemRequest request) {
        User user = currentUser();
        return ResponseEntity.ok(shoppingListService.create(user.getId(), user, request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ShoppingListItemResponse> updateItem(
            @PathVariable Long id,
            @Valid @RequestBody ShoppingListItemRequest request) {
        return ResponseEntity.ok(shoppingListService.update(currentUser().getId(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteItem(@PathVariable Long id) {
        shoppingListService.delete(currentUser().getId(), id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/purchased")
    public ResponseEntity<ShoppingListItemResponse> setPurchased(
            @PathVariable Long id,
            @RequestParam boolean purchased) {
        return ResponseEntity.ok(shoppingListService.setPurchased(currentUser().getId(), id, purchased));
    }

    @GetMapping("/suggestions")
    public ResponseEntity<List<ShoppingSuggestionResponse>> getSuggestions() {
        return ResponseEntity.ok(shoppingListService.getSuggestions(currentUser().getId()));
    }

    private User currentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || authentication.getName() == null) {
            throw new IllegalStateException("Unauthenticated");
        }
        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new IllegalStateException("User not found"));
    }
}
