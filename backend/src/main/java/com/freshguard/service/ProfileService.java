package com.freshguard.service;

import com.freshguard.dto.PasswordUpdateRequest;
import com.freshguard.dto.PreferenceUpdateRequest;
import com.freshguard.dto.ProfilePhotoRequest;
import com.freshguard.dto.ProfileResponse;
import com.freshguard.dto.ProfileUpdateRequest;
import com.freshguard.entity.User;
import com.freshguard.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProfileService {
    private static final int MAX_PROFILE_IMAGE_LENGTH = 7_000_000;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public ProfileService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getProfile(String email) {
        return toResponse(findUser(email));
    }

    @Transactional
    public ProfileResponse updateProfile(String email, ProfileUpdateRequest request) {
        User user = findUser(email);
        user.setName(request.getName().trim());
        user.setPhone(request.getPhone() == null ? null : request.getPhone().trim());
        return toResponse(userRepository.save(user));
    }

    @Transactional
    public ProfileResponse updatePreferences(String email, PreferenceUpdateRequest request) {
        User user = findUser(email);
        if (request.getExpiryNotifications() != null) {
            user.setExpiryNotifications(request.getExpiryNotifications());
        }
        if (request.getEmailNotifications() != null) {
            user.setEmailNotifications(request.getEmailNotifications());
        }
        if (request.getRecipeSuggestions() != null) {
            user.setRecipeSuggestions(request.getRecipeSuggestions());
        }
        return toResponse(userRepository.save(user));
    }

    @Transactional
    public void updatePassword(String email, PasswordUpdateRequest request) {
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New passwords do not match");
        }
        if (request.getNewPassword().length() < 8) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password must be at least 8 characters");
        }

        User user = findUser(email);
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }

    @Transactional
    public ProfileResponse updatePhoto(String email, ProfilePhotoRequest request) {
        if (request.getProfileImage().length() > MAX_PROFILE_IMAGE_LENGTH
                || !request.getProfileImage().startsWith("data:image/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid profile image");
        }
        User user = findUser(email);
        user.setProfileImage(request.getProfileImage());
        return toResponse(userRepository.save(user));
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private ProfileResponse toResponse(User user) {
        return new ProfileResponse(
                user.getId(), user.getName(), user.getEmail(), user.getPhone(),
                user.isExpiryNotifications(), user.isEmailNotifications(),
                user.isRecipeSuggestions(), user.getProfileImage());
    }
}
