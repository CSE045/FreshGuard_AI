package com.freshguard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

/**
 * Structured response returned by the recipe recommendation endpoint.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecipeResponse {

    /** Generated recipes (empty when the pantry is empty or generation failed). */
    private List<Recipe> recipes;

    /** Human-readable status/error message (safe to show in the UI). */
    private String message;

    /** True when the user has no active pantry items. */
    private boolean pantryEmpty;

    /** True when the AI provider is not configured (e.g. missing API key). */
    private boolean aiUnavailable;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Recipe {

        private String name;

        private String description;

        @Builder.Default
        private List<Ingredient> ingredients = new ArrayList<>();

        @Builder.Default
        private List<String> steps = new ArrayList<>();

        private Integer cookingTimeMinutes;

        private String difficulty;

        @Builder.Default
        private List<String> pantryIngredientsUsed = new ArrayList<>();

        @Builder.Default
        private List<String> expiringIngredientsUsed = new ArrayList<>();

        /** True when the recipe makes use of items that are expiring today/soon. */
        private boolean usesExpiringItems;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Ingredient {

        private String name;

        private String quantity;

    }
}