package com.freshguard.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "items")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Item {

    public enum ExpirySource { ACTUAL, ESTIMATED, USER_ENTERED }
    
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @NotBlank(message = "Item name is required")
    @Column(nullable = false)
    private String name;
    
    @Column
    private String category;
    
    @Column
    private String brand;
    
    @Column
    private String barcode;
    
    @NotNull(message = "Quantity is required")
    @Column(nullable = false)
    private Integer quantity;
    
    @Column
    private String unit;
    
    @NotNull(message = "Purchase date is required")
    @Column(nullable = false)
    private LocalDate purchaseDate;
    
    @NotNull(message = "Expiry date is required")
    @Column(nullable = false)
    private LocalDate expiryDate;
    
    @Column
    private Double price;
    
    @Column
    private String location;
    
    @Column(nullable = false)
    private Long userId;
    
    @Column
    private Boolean consumed = false;
    
    @Column
    private Boolean wasted = false;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private ExpirySource expirySource = ExpirySource.ACTUAL;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    public Long getDaysRemaining() {
        if (expiryDate == null) return null;
        return ChronoUnit.DAYS.between(LocalDate.now(), expiryDate);
    }

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    public String getExpiryStatus() {
        if (expiryDate == null) return null;

        LocalDate today = LocalDate.now();
        if (expiryDate.isBefore(today)) return "EXPIRED";
        if (expiryDate.isEqual(today)) return "EXPIRING_TODAY";
        if (!expiryDate.isAfter(today.plusDays(3))) return "EXPIRING_SOON";
        return "FRESH";
    }
}
