package com.freshguard.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProfileResponse {
    private Long id;
    private String name;
    private String email;
    private String phone;
    private boolean expiryNotifications;
    private boolean emailNotifications;
    private boolean recipeSuggestions;
    private String profileImage;
}
