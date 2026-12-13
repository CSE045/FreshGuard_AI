package com.freshguard.controller;

import com.freshguard.dto.RecipeRequest;
import com.freshguard.dto.RecipeResponse;
import com.freshguard.entity.User;
import com.freshguard.repository.UserRepository;
import com.freshguard.service.RecipeService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@RestController
@RequestMapping("/api/recipes")
@CrossOrigin(origins = "http://localhost:5173")
public class RecipeController {

    private static final Logger logger = LoggerFactory.getLogger(RecipeController.class);

    private final RecipeService recipeService;
    private final UserRepository userRepository;

    public RecipeController(RecipeService recipeService, UserRepository userRepository) {
        this.recipeService = recipeService;
        this.userRepository = userRepository;
    }

    @PostMapping("/recommendations")
    public ResponseEntity<RecipeResponse> generateRecommendations(@RequestBody(required = false) RecipeRequest request) {
        try {
            return ResponseEntity.ok(recipeService.generateRecipes(currentUser().getId(), request));
        } catch (IllegalStateException exception) {
            logger.error("Recipe recommendation request failed: {}", exception.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(RecipeResponse.builder().recipes(new java.util.ArrayList<>()).message("Recipe generation failed").aiUnavailable(true).build());
        }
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