package com.freshguard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Optional, non-authoritative request parameters for recipe generation.
 * The authenticated user is always resolved from the JWT on the server side,
 * so no user id is ever accepted from the client.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecipeRequest {

    /** Optional free-text preference, e.g. "vegetarian" or "quick lunch". */
    private String preference;
}