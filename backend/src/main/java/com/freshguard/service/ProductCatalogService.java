package com.freshguard.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.freshguard.dto.ProductLookupResponse;
import com.freshguard.entity.ProductCatalog;
import com.freshguard.repository.ProductCatalogRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.util.Optional;

@Service
public class ProductCatalogService {

    private static final String OFF_URL =
            "https://world.openfoodfacts.org/api/v0/product/{barcode}.json";

    @Autowired
    private ProductCatalogRepository productCatalogRepository;

    private final RestClient restClient = RestClient.builder()
            .defaultHeader("User-Agent", "FreshGuardAI/1.0 (contact@freshguard.app)")
            .build();

    private final ObjectMapper objectMapper = new ObjectMapper();

    public ProductLookupResponse lookupByBarcode(String barcode) {
        // 1. Check local cache first
        Optional<ProductCatalog> cached = productCatalogRepository.findByBarcode(barcode);
        if (cached.isPresent()) {
            return toResponse(cached.get(), true);
        }

        // 2. Call Open Food Facts
        try {
            ResponseEntity<String> response = restClient.get()
                    .uri(OFF_URL, barcode)
                    .retrieve()
                    .toEntity(String.class);

            String body = response.getBody();
            if (body == null) {
                return notFound(barcode);
            }

            JsonNode root = objectMapper.readTree(body);
            int status = root.path("status").asInt(0);

            if (status != 1) {
                return notFound(barcode);
            }

            JsonNode product = root.path("product");
            if (product.isMissingNode()) {
                return notFound(barcode);
            }

            ProductCatalog catalog = ProductCatalog.builder()
                    .barcode(barcode)
                    .productName(text(product, "product_name", "product_name_en", "generic_name"))
                    .brand(text(product, "brands"))
                    .category(parseCategory(product))
                    .quantity(text(product, "quantity"))
                    .imageUrl(text(product, "image_front_url", "image_url"))
                    .build();

            if (catalog.getProductName() == null || catalog.getProductName().isBlank()) {
                return notFound(barcode);
            }

            // 3. Cache in DB for future lookups
            productCatalogRepository.save(catalog);

            return toResponse(catalog, false);

        } catch (ResourceAccessException e) {
            return error(barcode, "Open Food Facts is currently unreachable. Please enter product details manually.");
        } catch (Exception e) {
            return error(barcode, "Failed to retrieve product information. Please enter details manually.");
        }
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private String text(JsonNode node, String... fields) {
        for (String field : fields) {
            JsonNode n = node.path(field);
            if (!n.isMissingNode() && !n.isNull() && !n.asText().isBlank()) {
                return n.asText().trim();
            }
        }
        return null;
    }

    private String parseCategory(JsonNode product) {
        // Try categories_tags first (e.g. "en:dairy"), then categories
        JsonNode tags = product.path("categories_tags");
        if (tags.isArray() && tags.size() > 0) {
            String raw = tags.get(0).asText();
            // Strip language prefix "en:" and capitalise
            if (raw.contains(":")) raw = raw.substring(raw.indexOf(':') + 1);
            return capitalise(raw.replace("-", " "));
        }
        String cats = text(product, "categories");
        if (cats != null && !cats.isBlank()) {
            // Take first comma-separated value
            return cats.split(",")[0].trim();
        }
        return null;
    }

    private String capitalise(String s) {
        if (s == null || s.isBlank()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private ProductLookupResponse toResponse(ProductCatalog c, boolean fromCache) {
        return ProductLookupResponse.builder()
                .barcode(c.getBarcode())
                .productName(c.getProductName())
                .brand(c.getBrand())
                .category(c.getCategory())
                .quantity(c.getQuantity())
                .imageUrl(c.getImageUrl())
                .foundInCache(fromCache)
                .message("Product found. Please enter quantity, purchase date, and expiry date.")
                .build();
    }

    private ProductLookupResponse notFound(String barcode) {
        return ProductLookupResponse.builder()
                .barcode(barcode)
                .message("Product not found. Please enter the product details manually.")
                .build();
    }

    private ProductLookupResponse error(String barcode, String msg) {
        return ProductLookupResponse.builder()
                .barcode(barcode)
                .message(msg)
                .build();
    }
}
