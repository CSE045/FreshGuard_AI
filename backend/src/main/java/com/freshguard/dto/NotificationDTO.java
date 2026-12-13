package com.freshguard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NotificationDTO {
    private Long id;
    private String title;
    private String message;
    private String notificationType;
    @JsonProperty("isRead")
    private boolean isRead;
    private LocalDateTime createdAt;
    private Long itemId;
    private String itemName;
}
