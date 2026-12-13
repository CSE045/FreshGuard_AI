package com.freshguard.dto;

import lombok.Data;

@Data
public class PreferenceUpdateRequest {
    private Boolean expiryNotifications;
    private Boolean emailNotifications;
    private Boolean recipeSuggestions;
}
