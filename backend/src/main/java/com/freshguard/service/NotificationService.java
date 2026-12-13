package com.freshguard.service;

import com.freshguard.dto.NotificationDTO;
import com.freshguard.entity.Item;
import com.freshguard.entity.Notification;
import com.freshguard.entity.Notification.NotificationType;
import com.freshguard.entity.User;
import com.freshguard.repository.ItemRepository;
import com.freshguard.repository.NotificationRepository;
import com.freshguard.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class NotificationService {

    @Autowired private NotificationRepository notificationRepository;
    @Autowired private ItemRepository itemRepository;
    @Autowired private UserRepository userRepository;

    // ── Scheduled daily check at 08:00 (once per day) ────────────────────────

    @Scheduled(cron = "0 0 8 * * *")
    public void runDailyExpiryCheck() {
        LocalDate today = LocalDate.now();
        List<Item> allActive = itemRepository.findAll().stream()
                .filter(i -> !Boolean.TRUE.equals(i.getConsumed()) && !Boolean.TRUE.equals(i.getWasted()))
                .collect(Collectors.toList());

        for (Item item : allActive) {
            if (item.getUserId() == null) continue;
            User user = userRepository.findById(item.getUserId()).orElse(null);
            if (user == null) continue;
            generateForItem(user, item, today);
        }
    }

    // ── Manual trigger (called when user loads notifications page) ────────────

    public void checkExpiryForUser(Long userId) {
        LocalDate today = LocalDate.now();
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) return;

        List<Item> items = itemRepository.findByUserIdAndConsumedFalseAndWastedFalse(userId);
        for (Item item : items) {
            generateForItem(user, item, today);
        }
    }

    // ─ Core generation (reuses Item expiry status logic) ─────────────────────

    private void generateForItem(User user, Item item, LocalDate today) {
        if (item.getId() == null) return;

        // Reuse the existing dynamic expiry status instead of recalculating.
        String status = item.getExpiryStatus();
        if (status == null) return; // null expiry date → nothing to notify

        boolean estimated = item.getExpirySource() == Item.ExpirySource.ESTIMATED;
        String estimatedNote = estimated ? " (estimated expiry — please verify)" : "";
        String name = item.getName();

        if ("EXPIRED".equals(status)) {
            createIfAbsent(user, item, NotificationType.EXPIRED, today,
                    "Expired: " + name,
                    name + " has expired." + estimatedNote);
            return;
        }

        if ("EXPIRING_TODAY".equals(status)) {
            createIfAbsent(user, item, NotificationType.EXPIRING_TODAY, today,
                    "Expires Today: " + name,
                    name + " expires today." + estimatedNote);
            return;
        }

        if ("EXPIRING_SOON".equals(status)) {
            long days = item.getDaysRemaining() == null ? 0 : item.getDaysRemaining();
            if (days < 1) days = 1;
            createIfAbsent(user, item, NotificationType.EXPIRING_SOON, today,
                    "Expiring Soon: " + name,
                    name + " expires in " + days + " day" + (days == 1 ? "" : "s") + "." + estimatedNote);
        }
        // FRESH → no notification
    }

    // ── Queries ───────────────────────────────────────────────────────────────

    public List<NotificationDTO> getNotificationsForUser(Long userId) {
        checkExpiryForUser(userId);
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().map(this::toDTO).collect(Collectors.toList());
    }

    public List<NotificationDTO> getUnreadForUser(Long userId) {
        checkExpiryForUser(userId);
        return notificationRepository.findByUserIdAndIsReadFalseOrderByCreatedAtDesc(userId)
                .stream().map(this::toDTO).collect(Collectors.toList());
    }

    public long getUnreadCount(Long userId) {
        checkExpiryForUser(userId);
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    public NotificationDTO markRead(Long notificationId, Long userId) {
        Notification n = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new RuntimeException("Notification not found"));
        if (n.getUser() == null || !n.getUser().getId().equals(userId))
            throw new RuntimeException("Access denied");
        n.setRead(true);
        return toDTO(notificationRepository.save(n));
    }

    public void markAllRead(Long userId) {
        List<Notification> unread = notificationRepository
                .findByUserIdAndIsReadFalseOrderByCreatedAtDesc(userId);
        unread.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(unread);
    }

    // ─ Helpers ───────────────────────────────────────────────────────────────

    private void createIfAbsent(User user, Item item, NotificationType type,
                                LocalDate triggerDate, String title, String message) {
        if (notificationRepository.existsByItemIdAndNotificationTypeAndTriggerDate(
                item.getId(), type, triggerDate)) return;

        notificationRepository.save(Notification.builder()
                .user(user)
                .item(item)
                .title(title)
                .message(message)
                .notificationType(type)
                .triggerDate(triggerDate)
                .isRead(false)
                .build());
    }

    private NotificationDTO toDTO(Notification n) {
        return NotificationDTO.builder()
                .id(n.getId())
                .title(n.getTitle())
                .message(n.getMessage())
                .notificationType(n.getNotificationType().name())
                .isRead(n.isRead())
                .createdAt(n.getCreatedAt())
                .itemId(n.getItem() != null ? n.getItem().getId() : null)
                .itemName(n.getItem() != null ? n.getItem().getName() : null)
                .build();
    }
}