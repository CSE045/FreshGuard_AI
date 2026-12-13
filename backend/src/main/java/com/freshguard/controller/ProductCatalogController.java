package com.freshguard.controller;

import com.freshguard.dto.ProductLookupResponse;
import com.freshguard.service.ProductCatalogService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/products")
@CrossOrigin(origins = "http://localhost:5173")
public class ProductCatalogController {

    @Autowired
    private ProductCatalogService productCatalogService;

    @GetMapping("/barcode/{barcode}")
    public ResponseEntity<ProductLookupResponse> lookupBarcode(@PathVariable String barcode) {
        if (barcode == null || barcode.isBlank()) {
            return ResponseEntity.badRequest()
                    .body(ProductLookupResponse.builder()
                            .message("Barcode must not be empty.")
                            .build());
        }

        ProductLookupResponse result = productCatalogService.lookupByBarcode(barcode.trim());

        // Return 404 when product genuinely not found so frontend can branch on status code
        if (result.getProductName() == null) {
            return ResponseEntity.status(404).body(result);
        }

        return ResponseEntity.ok(result);
    }
}
