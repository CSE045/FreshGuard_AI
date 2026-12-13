package com.freshguard.dto;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class ShoppingSuggestionResponse {
    String itemName;
    String category;
    Integer quantity;
    String unit;
    String reason;
}
