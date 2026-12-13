package com.freshguard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AnalyticsResponse {

    private long totalItemsAdded;
    private long consumedItems;
    private long wastedItems;
    private long activeItems;
    private Double wastePercentage;
    private Double estimatedMoneySaved;
    private long expiredItems;
    private long expiringToday;
    private long expiringWithin3Days;
    private long expiringWithin7Days;
    private List<MetricPoint> usageOverview;
    private List<MetricPoint> wasteTrend;
    private List<MetricPoint> categoryWaste;
    private List<MetricPoint> categoryDistribution;
    private List<MetricPoint> statusDistribution;
    private List<RecentItem> recentItems;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MetricPoint {
        private String label;
        private long value;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecentItem {
        private Long id;
        private String name;
        private Integer quantity;
        private String category;
        private LocalDate expiryDate;
        private String status;
    }
}