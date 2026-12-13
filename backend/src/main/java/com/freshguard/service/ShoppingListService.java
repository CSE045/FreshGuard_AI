package com.freshguard.service;

import com.freshguard.dto.ShoppingListItemRequest;
import com.freshguard.dto.ShoppingListItemResponse;
import com.freshguard.dto.ShoppingSuggestionResponse;
import com.freshguard.entity.Item;
import com.freshguard.entity.ShoppingListItem;
import com.freshguard.entity.User;
import com.freshguard.repository.ItemRepository;
import com.freshguard.repository.ShoppingListItemRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ShoppingListService {

    private final ShoppingListItemRepository shoppingListItemRepository;
    private final ItemRepository itemRepository;

    public ShoppingListService(
            ShoppingListItemRepository shoppingListItemRepository,
            ItemRepository itemRepository) {
        this.shoppingListItemRepository = shoppingListItemRepository;
        this.itemRepository = itemRepository;
    }

    public List<ShoppingListItemResponse> getItems(Long userId) {
        return shoppingListItemRepository.findByUserIdOrderByPurchasedAscCreatedAtDesc(userId)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public ShoppingListItemResponse create(Long userId, User user, ShoppingListItemRequest request) {
        ShoppingListItem item = new ShoppingListItem();
        item.setUser(user);
        applyRequest(item, request);
        return toResponse(shoppingListItemRepository.save(item));
    }

    @Transactional
    public ShoppingListItemResponse update(Long userId, Long id, ShoppingListItemRequest request) {
        ShoppingListItem item = getOwnedItem(userId, id);
        applyRequest(item, request);
        return toResponse(shoppingListItemRepository.save(item));
    }

    @Transactional
    public ShoppingListItemResponse setPurchased(Long userId, Long id, boolean purchased) {
        ShoppingListItem item = getOwnedItem(userId, id);
        item.setPurchased(purchased);
        return toResponse(shoppingListItemRepository.save(item));
    }

    @Transactional
    public void delete(Long userId, Long id) {
        shoppingListItemRepository.delete(getOwnedItem(userId, id));
    }

    public List<ShoppingSuggestionResponse> getSuggestions(Long userId) {
        Set<String> pendingNames = shoppingListItemRepository.findByUserIdAndPurchasedFalse(userId)
                .stream()
                .map(ShoppingListItem::getItemName)
                .map(this::normalize)
                .collect(Collectors.toSet());
        Set<String> suggestedNames = new HashSet<>();
        List<ShoppingSuggestionResponse> suggestions = new ArrayList<>();

        for (Item pantryItem : itemRepository.findByUserId(userId)) {
            if (pantryItem.getName() == null) continue;
            String normalizedName = normalize(pantryItem.getName());
            if (pendingNames.contains(normalizedName) || !suggestedNames.add(normalizedName)) continue;

            String reason = suggestionReason(pantryItem);
            if (reason == null) continue;

            suggestions.add(ShoppingSuggestionResponse.builder()
                    .itemName(pantryItem.getName())
                    .category(pantryItem.getCategory())
                    .quantity(Math.max(1, pantryItem.getQuantity() == null ? 1 : pantryItem.getQuantity()))
                    .unit(pantryItem.getUnit())
                    .reason(reason)
                    .build());
        }
        return suggestions;
    }

    private String suggestionReason(Item item) {
        if (Boolean.TRUE.equals(item.getConsumed())) return "Consumed item needs replenishment";
        if (Boolean.TRUE.equals(item.getWasted())) return "Wasted item needs replenishment";
        if (item.getQuantity() != null && item.getQuantity() <= 1) return "Running low in your pantry";
        if (item.getExpiryDate() != null && item.getExpiryDate().isBefore(LocalDate.now())) return "Expired item needs replenishment";
        return null;
    }

    private ShoppingListItem getOwnedItem(Long userId, Long id) {
        ShoppingListItem item = shoppingListItemRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Shopping item not found"));
        if (item.getUser() == null || !userId.equals(item.getUser().getId())) {
            throw new SecurityException("Shopping item does not belong to the authenticated user");
        }
        return item;
    }

    private void applyRequest(ShoppingListItem item, ShoppingListItemRequest request) {
        item.setItemName(request.getItemName().trim());
        item.setCategory(blankToNull(request.getCategory()));
        item.setQuantity(request.getQuantity());
        item.setUnit(blankToNull(request.getUnit()));
    }

    private ShoppingListItemResponse toResponse(ShoppingListItem item) {
        return ShoppingListItemResponse.builder()
                .id(item.getId())
                .itemName(item.getItemName())
                .category(item.getCategory())
                .quantity(item.getQuantity())
                .unit(item.getUnit())
                .purchased(item.isPurchased())
                .createdAt(item.getCreatedAt())
                .updatedAt(item.getUpdatedAt())
                .build();
    }

    private String normalize(String value) {
        return value.trim().toLowerCase(Locale.ROOT);
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
