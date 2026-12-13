package com.freshguard.dto;

import lombok.Builder;
import lombok.Value;

import java.time.LocalDateTime;

@Value
@Builder
public class ShoppingListItemResponse {
    Long id;
    String itemName;
    String category;
    Integer quantity;
    String unit;
    boolean purchased;
    LocalDateTime createdAt;
    LocalDateTime updatedAt;
}
