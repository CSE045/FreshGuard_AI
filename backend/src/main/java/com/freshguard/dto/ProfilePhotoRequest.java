package com.freshguard.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class ProfilePhotoRequest {
    @NotBlank(message = "Profile image is required")
    private String profileImage;
}
