package com.freshguard.controller;

import com.freshguard.dto.PasswordUpdateRequest;
import com.freshguard.dto.PreferenceUpdateRequest;
import com.freshguard.dto.ProfilePhotoRequest;
import com.freshguard.dto.ProfileResponse;
import com.freshguard.dto.ProfileUpdateRequest;
import com.freshguard.service.ProfileService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
@CrossOrigin(origins = "http://localhost:5173")
public class ProfileController {
    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping
    public ResponseEntity<ProfileResponse> getProfile(Authentication authentication) {
        return ResponseEntity.ok(profileService.getProfile(authentication.getName()));
    }

    @PutMapping
    public ResponseEntity<ProfileResponse> updateProfile(
            Authentication authentication, @Valid @RequestBody ProfileUpdateRequest request) {
        return ResponseEntity.ok(profileService.updateProfile(authentication.getName(), request));
    }

    @PutMapping("/preferences")
    public ResponseEntity<ProfileResponse> updatePreferences(
            Authentication authentication, @RequestBody PreferenceUpdateRequest request) {
        return ResponseEntity.ok(profileService.updatePreferences(authentication.getName(), request));
    }

    @PutMapping("/password")
    public ResponseEntity<Void> updatePassword(
            Authentication authentication, @Valid @RequestBody PasswordUpdateRequest request) {
        profileService.updatePassword(authentication.getName(), request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/photo")
    public ResponseEntity<ProfileResponse> updatePhoto(
            Authentication authentication, @Valid @RequestBody ProfilePhotoRequest request) {
        return ResponseEntity.ok(profileService.updatePhoto(authentication.getName(), request));
    }
}
