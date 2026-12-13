package com.freshguard.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.freshguard.dto.RecipeRequest;
import com.freshguard.dto.RecipeResponse;
import com.freshguard.entity.Item;
import com.freshguard.repository.ItemRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.client.HttpStatusCodeException;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Service
public class RecipeService {

    private static final Logger logger = LoggerFactory.getLogger(RecipeService.class);

    private final ItemRepository itemRepository;
    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;

    // Deduplication map to prevent concurrent requests for the same user
    private final Map<Long, Boolean> inFlightRequests = new ConcurrentHashMap<>();

    @Value("${openrouter.api.key:}")
    private String openRouterApiKey;

    @Value("${openrouter.api.url}")
    private String openRouterApiUrl;

    @Value("${openrouter.model:openrouter/free}")
    private String openRouterModel;

    public RecipeService(ItemRepository itemRepository, ObjectMapper objectMapper) {
        this.itemRepository = itemRepository;
        this.objectMapper = objectMapper;
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(10_000);
        requestFactory.setReadTimeout(30_000);
        this.restTemplate = new RestTemplate(requestFactory);
    }

    public RecipeResponse generateRecipes(Long userId, RecipeRequest request) {
        // Deduplication: prevent concurrent requests for the same user
        if (inFlightRequests.putIfAbsent(userId, true) != null) {
            logger.info("Recipe request already in progress for user {}, skipping duplicate request", userId);
            return RecipeResponse.builder()
                    .recipes(new ArrayList<>())
                    .message("Recipe generation already in progress. Please wait.")
                    .build();
        }

        try {
            List<Item> pantryItems = itemRepository.findByUserIdAndConsumedFalseAndWastedFalse(userId)
                    .stream()
                .filter(item -> item.getName() != null && item.getQuantity() != null && !isExpired(item))
                .sorted(Comparator.comparingInt(this::expiryPriority)
                    .thenComparing(Item::getExpiryDate, Comparator.nullsLast(Comparator.naturalOrder())))
                    .collect(Collectors.toList());

            logger.info("Recipe request for user {} found {} usable pantry items", userId, pantryItems.size());

            if (pantryItems.isEmpty()) {
                return RecipeResponse.builder()
                        .recipes(new ArrayList<>())
                        .pantryEmpty(true)
                        .message("Add groceries to your pantry to get personalized recipe recommendations.")
                        .build();
            }

            try {
                logger.info("Preparing OpenRouter request");
                boolean apiKeyConfigured = openRouterApiKey != null && !openRouterApiKey.isBlank();
                logger.info("OpenRouter API key configured: {}", apiKeyConfigured ? "YES" : "NO");
                if (!apiKeyConfigured) {
                    throw new IllegalStateException("OpenRouter API is not configured");
                }

                String prompt = buildPrompt(pantryItems, request == null ? null : request.getPreference());
                JsonNode response = callOpenRouter(prompt);
                RecipeResponse parsed = parseAndValidate(response, pantryItems);
                if (parsed.getRecipes() == null || parsed.getRecipes().isEmpty()) {
                    throw new IllegalStateException("OpenRouter returned no valid pantry recipes");
                }
                parsed.setPantryEmpty(false);
                parsed.setMessage(null);
                return parsed;
            } catch (Exception exception) {
                logger.error("Recipe generation failed: {}", rootCauseMessage(exception));
                throw new IllegalStateException("Recipe generation failed", exception);
            }
        } finally {
            inFlightRequests.remove(userId);
        }
    }

    private JsonNode callOpenRouter(String prompt) {
        logger.info("Calling OpenRouter at {} with model {}", openRouterApiUrl, openRouterModel);

        Map<String, Object> message = Map.of("role", "user", "content", prompt);
        Map<String, Object> body = Map.of(
                "model", openRouterModel,
                "messages", List.of(message),
                "temperature", 0.2
        );

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(openRouterApiKey);

        try {
            ResponseEntity<JsonNode> httpResponse = restTemplate.postForEntity(
                    openRouterApiUrl, new HttpEntity<>(body, headers), JsonNode.class);
            logger.info("OpenRouter response status: {}", httpResponse.getStatusCode().value());
            logger.info("OpenRouter response received");
            JsonNode response = httpResponse.getBody();
            JsonNode choices = response == null ? null : response.path("choices");
            if (choices == null || !choices.isArray() || choices.isEmpty()) {
                throw new IllegalStateException("OpenRouter returned no choices");
            }
            logger.info("Parsing OpenRouter response choices[0].message.content");
            JsonNode content = choices.get(0).path("message").path("content");
            String text = content.isTextual() ? content.asText() : content.toString();
            if (text.isBlank()) throw new IllegalStateException("OpenRouter returned empty recipe JSON");
            text = stripMarkdownFence(text);
            JsonNode parsed = objectMapper.readTree(text);
            logger.info("OpenRouter recipe JSON parsed successfully");
            return parsed;
        } catch (HttpStatusCodeException exception) {
            logger.warn("OpenRouter response status: {}", exception.getStatusCode().value());
            throw new IllegalStateException("OpenRouter request failed: " + exception.getStatusText(), exception);
        } catch (Exception exception) {
            throw new IllegalStateException("OpenRouter processing failed: " + rootCauseMessage(exception), exception);
        }
    }

    private String rootCauseMessage(Throwable exception) {
        Throwable root = exception;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        String message = root.getMessage();
        return root.getClass().getSimpleName() + (message == null || message.isBlank() ? "" : ": " + message);
    }

    private String stripMarkdownFence(String text) {
        String cleaned = text.trim();
        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceFirst("^```(?:json)?\\s*", "");
            cleaned = cleaned.replaceFirst("\\s*```$", "");
        }
        return cleaned.trim();
    }

    private RecipeResponse parseAndValidate(JsonNode response, List<Item> pantryItems) {
        try {
            RecipeResponse parsed = objectMapper.treeToValue(response, RecipeResponse.class);
            Set<String> pantryNames = pantryItems.stream()
                    .map(Item::getName)
                    .map(this::normalize)
                    .collect(Collectors.toSet());
            Set<String> expiringNames = pantryItems.stream()
                    .filter(item -> item.getExpiryDate() != null
                        && !isExpired(item)
                        && !item.getExpiryDate().isAfter(LocalDate.now().plusDays(3)))
                    .map(Item::getName)
                    .map(this::normalize)
                    .collect(Collectors.toSet());

            List<RecipeResponse.Recipe> validRecipes = new ArrayList<>();
            for (RecipeResponse.Recipe recipe : parsed.getRecipes() == null ? List.<RecipeResponse.Recipe>of() : parsed.getRecipes()) {
                if (recipe == null || recipe.getName() == null || recipe.getIngredients() == null || recipe.getIngredients().isEmpty()) continue;
                List<String> used = new ArrayList<>();
                boolean valid = true;
                for (RecipeResponse.Ingredient ingredient : recipe.getIngredients()) {
                    if (ingredient == null || ingredient.getName() == null || !pantryNames.contains(normalize(ingredient.getName()))) {
                        valid = false;
                        break;
                    }
                    ingredient.setQuantity(ingredient.getQuantity() == null ? "As needed" : ingredient.getQuantity());
                    used.add(ingredient.getName());
                }
                if (!valid) continue;
                List<String> expiringUsed = used.stream()
                        .filter(name -> expiringNames.contains(normalize(name)))
                        .distinct()
                        .collect(Collectors.toList());
                recipe.setPantryIngredientsUsed(used.stream().distinct().collect(Collectors.toList()));
                recipe.setExpiringIngredientsUsed(expiringUsed);
                recipe.setUsesExpiringItems(!expiringUsed.isEmpty());
                validRecipes.add(recipe);
            }
            parsed.setRecipes(validRecipes.stream().limit(6).collect(Collectors.toList()));
            return parsed;
        } catch (Exception exception) {
            throw new IllegalStateException("Could not validate recipe response", exception);
        }
    }

    private String buildPrompt(List<Item> pantryItems, String preference) {
        String pantry = pantryItems.stream().map(item -> {
            long days = item.getExpiryDate() == null ? Long.MAX_VALUE : ChronoUnit.DAYS.between(LocalDate.now(), item.getExpiryDate());
            return "- " + item.getName() + " | quantity: " + item.getQuantity() + " " + (item.getUnit() == null ? "" : item.getUnit()) + " | expiry in: " + (days == Long.MAX_VALUE ? "unknown" : days + " days");
        }).collect(Collectors.joining("\n"));
        String preferenceText = preference == null || preference.isBlank() ? "No additional preference." : preference.substring(0, Math.min(preference.length(), 200));
        return "You are a careful pantry recipe assistant. Recommend 3 to 5 practical household recipes using ONLY the exact ingredient names in the pantry list below. Do not use expired food. Minimize additional ingredients and do not add salt, oil, spices, water, or any other ingredient unless it is listed. Prioritize ingredients expiring today, then within 3 days, then earliest expiry. Every ingredient name in the JSON must exactly match a pantry name. Return JSON only in this schema: {\"recipes\":[{\"name\":\"\",\"description\":\"\",\"ingredients\":[{\"name\":\"exact pantry name\",\"quantity\":\"\"}],\"steps\":[\"\"],\"cookingTimeMinutes\":0,\"difficulty\":\"Easy\",\"pantryIngredientsUsed\":[],\"expiringIngredientsUsed\":[],\"usesExpiringItems\":false}]}\nPreference: " + preferenceText + "\nPantry:\n" + pantry;
    }

    private boolean isExpired(Item item) {
        return item.getExpiryDate() != null && item.getExpiryDate().isBefore(LocalDate.now());
    }

    private int expiryPriority(Item item) {
        if (item.getExpiryDate() == null) return 2;
        if (item.getExpiryDate().isEqual(LocalDate.now())) return 0;
        if (!item.getExpiryDate().isAfter(LocalDate.now().plusDays(3))) return 1;
        return 2;
    }

    private String normalize(String value) {
        return value.trim().toLowerCase(Locale.ROOT);
    }
}