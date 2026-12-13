package com.freshguard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductLookupResponse {
    private String barcode;
    private String productName;
    private String brand;
    private String category;
    private String quantity;
    private String imageUrl;
    private boolean foundInCache;
    private String message;
}
