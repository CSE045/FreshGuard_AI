package com.freshguard.service;

import com.freshguard.dto.AnalyticsResponse;
import com.freshguard.entity.Item;
import com.freshguard.entity.ItemHistory;
import com.freshguard.repository.ItemHistoryRepository;
import com.freshguard.repository.ItemRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class AnalyticsService {

    private static final DateTimeFormatter MONTH_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM");

    private final ItemRepository itemRepository;
    private final ItemHistoryRepository itemHistoryRepository;

    public AnalyticsService(ItemRepository itemRepository, ItemHistoryRepository itemHistoryRepository) {
        this.itemRepository = itemRepository;
        this.itemHistoryRepository = itemHistoryRepository;
    }

    public AnalyticsResponse getAnalytics(Long userId) {
        List<Item> items = itemRepository.findByUserId(userId);
        List<Item> activeItems = items.stream()
                .filter(item -> !Boolean.TRUE.equals(item.getConsumed()) && !Boolean.TRUE.equals(item.getWasted()))
                .toList();
        List<ItemHistory> history = itemHistoryRepository.findByUserIdOrderByEventDateAsc(userId);
        Set<Long> addedItemIds = eventItemIds(history, ItemHistory.EventType.ADDED);
        Set<Long> consumedItemIds = eventItemIds(history, ItemHistory.EventType.CONSUMED);
        Set<Long> wastedItemIds = eventItemIds(history, ItemHistory.EventType.WASTED);
        long totalItems = addedItemIds.size() + items.stream()
            .filter(item -> item.getId() == null || !addedItemIds.contains(item.getId()))
            .count();
        long consumedItems = consumedItemIds.size() + items.stream()
            .filter(item -> Boolean.TRUE.equals(item.getConsumed())
                && (item.getId() == null || !consumedItemIds.contains(item.getId())))
            .count();
        long wastedItems = wastedItemIds.size() + items.stream()
            .filter(item -> Boolean.TRUE.equals(item.getWasted())
                && (item.getId() == null || !wastedItemIds.contains(item.getId())))
            .count();

        Map<Long, Item> itemsById = items.stream()
                .filter(item -> item.getId() != null)
                .collect(Collectors.toMap(Item::getId, Function.identity()));

        return AnalyticsResponse.builder()
                .totalItemsAdded(totalItems)
                .consumedItems(consumedItems)
                .wastedItems(wastedItems)
                .activeItems(activeItems.size())
                .wastePercentage(totalItems == 0 ? null : percentage(wastedItems, totalItems))
                .estimatedMoneySaved(calculateMoneySaved(history, itemsById))
                .expiredItems(countExpired(activeItems))
                .expiringToday(countExpiringToday(activeItems))
                .expiringWithin3Days(countExpiringWithin(activeItems, 3))
                .expiringWithin7Days(countExpiringWithin(activeItems, 7))
                .usageOverview(List.of(
                        point("Consumed", consumedItems),
                        point("Wasted", wastedItems),
                        point("Active", activeItems.size())
                ))
                .wasteTrend(buildWasteTrend(history))
                .categoryWaste(buildCategoryWaste(items))
                .categoryDistribution(buildCategoryDistribution(items))
                .statusDistribution(buildStatusDistribution(activeItems, consumedItems, wastedItems))
                .recentItems(buildRecentItems(items, history))
                .build();
    }

    private Set<Long> eventItemIds(List<ItemHistory> history, ItemHistory.EventType eventType) {
        Set<Long> itemIds = new HashSet<>();
        for (ItemHistory event : history) {
            if (event.getEventType() == eventType && event.getItemId() != null) {
                itemIds.add(event.getItemId());
            }
        }
        return itemIds;
    }

    private Double calculateMoneySaved(List<ItemHistory> history, Map<Long, Item> itemsById) {
        double total = 0;
        boolean hasPricedConsumedItem = false;

        for (ItemHistory event : history) {
            if (event.getEventType() != ItemHistory.EventType.CONSUMED) continue;
            Item item = itemsById.get(event.getItemId());
            if (item == null || item.getPrice() == null || item.getExpiryDate() == null) continue;
            if (!event.getEventDate().toLocalDate().isAfter(item.getExpiryDate())) {
                total += item.getPrice();
                hasPricedConsumedItem = true;
            }
        }

        return hasPricedConsumedItem ? total : null;
    }

    private List<AnalyticsResponse.MetricPoint> buildWasteTrend(List<ItemHistory> history) {
        Map<YearMonth, Long> grouped = new HashMap<>();
        for (ItemHistory event : history) {
            if (event.getEventType() == ItemHistory.EventType.WASTED) {
                YearMonth month = YearMonth.from(event.getEventDate());
                grouped.merge(month, 1L, Long::sum);
            }
        }

        return grouped.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> point(entry.getKey().format(MONTH_FORMAT), entry.getValue()))
                .toList();
    }

    private List<AnalyticsResponse.MetricPoint> buildCategoryWaste(List<Item> items) {
        Map<String, Long> grouped = new HashMap<>();
        for (Item item : items) {
            if (!Boolean.TRUE.equals(item.getWasted())) continue;
            String category = item.getCategory() == null || item.getCategory().isBlank()
                    ? "Other"
                    : item.getCategory();
            grouped.merge(category, 1L, Long::sum);
        }

        return grouped.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> point(entry.getKey(), entry.getValue()))
                .toList();
    }

            private List<AnalyticsResponse.MetricPoint> buildCategoryDistribution(List<Item> items) {
            Map<String, Long> grouped = new HashMap<>();
            for (Item item : items) {
                String category = item.getCategory() == null || item.getCategory().isBlank()
                    ? "Other"
                    : item.getCategory();
                grouped.merge(category, 1L, Long::sum);
            }

            return grouped.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> point(entry.getKey(), entry.getValue()))
                .toList();
            }

            private List<AnalyticsResponse.MetricPoint> buildStatusDistribution(
                List<Item> activeItems, long consumedItems, long wastedItems) {
            long expiredItems = countExpired(activeItems);
            return List.of(
                point("Active", activeItems.size() - expiredItems),
                point("Consumed", consumedItems),
                point("Wasted", wastedItems),
                point("Expired", expiredItems)
            );
            }

            private List<AnalyticsResponse.RecentItem> buildRecentItems(
                List<Item> items, List<ItemHistory> history) {
            Map<Long, LocalDateTime> addedDates = history.stream()
                .filter(event -> event.getEventType() == ItemHistory.EventType.ADDED)
                .collect(Collectors.toMap(
                    ItemHistory::getItemId,
                    ItemHistory::getEventDate,
                    (first, second) -> first));

            return items.stream()
                .sorted(Comparator.comparing(
                    (Item item) -> addedDates.getOrDefault(item.getId(),
                        item.getPurchaseDate() == null
                            ? LocalDateTime.MIN
                            : item.getPurchaseDate().atStartOfDay()))
                    .reversed())
                .limit(5)
                .map(this::toRecentItem)
                .toList();
            }

            private AnalyticsResponse.RecentItem toRecentItem(Item item) {
            String status = Boolean.TRUE.equals(item.getConsumed())
                ? "CONSUMED"
                : Boolean.TRUE.equals(item.getWasted())
                    ? "WASTED"
                    : item.getExpiryStatus();
            return AnalyticsResponse.RecentItem.builder()
                .id(item.getId())
                .name(item.getName())
                .quantity(item.getQuantity())
                .category(item.getCategory())
                .expiryDate(item.getExpiryDate())
                .status(status)
                .build();
            }

    private long countExpired(List<Item> items) {
        return items.stream().filter(item -> "EXPIRED".equals(item.getExpiryStatus())).count();
    }

    private long countExpiringToday(List<Item> items) {
        return items.stream().filter(item -> "EXPIRING_TODAY".equals(item.getExpiryStatus())).count();
    }

    private long countExpiringWithin(List<Item> items, int days) {
        LocalDate today = LocalDate.now();
        LocalDate endDate = today.plusDays(days);
        return items.stream()
                .filter(item -> item.getExpiryDate() != null
                        && item.getExpiryDate().isAfter(today)
                        && !item.getExpiryDate().isAfter(endDate))
                .count();
    }

    private double percentage(long numerator, long denominator) {
        return Math.round((numerator * 10000.0 / denominator)) / 100.0;
    }

    private AnalyticsResponse.MetricPoint point(String label, long value) {
        return AnalyticsResponse.MetricPoint.builder().label(label).value(value).build();
    }
}