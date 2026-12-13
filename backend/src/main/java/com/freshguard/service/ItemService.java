package com.freshguard.service;

import com.freshguard.entity.Item;
import com.freshguard.entity.ItemHistory;
import com.freshguard.repository.ItemRepository;
import com.freshguard.repository.ItemHistoryRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
public class ItemService {
    
    @Autowired
    private ItemRepository itemRepository;

    @Autowired
    private ItemHistoryRepository itemHistoryRepository;
    
    public Item createItem(Item item) {
        if (item.getExpirySource() == null) {
            item.setExpirySource(Item.ExpirySource.ACTUAL);
        }
        Item savedItem = itemRepository.save(item);
        recordHistory(savedItem, ItemHistory.EventType.ADDED);
        return savedItem;
    }
    
    public Item getItemById(Long id) {
        return itemRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Item not found"));
    }
    
    public List<Item> getItemsByUserId(Long userId) {
        return itemRepository.findByUserId(userId);
    }
    
    public Item updateItem(Long id, Item itemDetails) {
        Item item = getItemById(id);
        boolean expiryDateChanged = !Objects.equals(item.getExpiryDate(), itemDetails.getExpiryDate());
        
        item.setName(itemDetails.getName());
        item.setCategory(itemDetails.getCategory());
        item.setBrand(itemDetails.getBrand());
        item.setBarcode(itemDetails.getBarcode());
        item.setQuantity(itemDetails.getQuantity());
        item.setUnit(itemDetails.getUnit());
        item.setPurchaseDate(itemDetails.getPurchaseDate());
        item.setExpiryDate(itemDetails.getExpiryDate());
        item.setPrice(itemDetails.getPrice());
        item.setLocation(itemDetails.getLocation());

        if (expiryDateChanged) {
            item.setExpirySource(Item.ExpirySource.USER_ENTERED);
        }
        
        return itemRepository.save(item);
    }
    
    public void deleteItem(Long id) {
        Item item = getItemById(id);
        itemRepository.delete(item);
    }
    
    public List<Item> getExpiringItems(Long userId, int days) {
        LocalDate today = LocalDate.now();
        LocalDate expiryDate = today.plusDays(days);
        return itemRepository.findByUserIdAndExpiryDateBetween(userId, today, expiryDate);
    }
    
    public List<Item> getExpiredItems(Long userId) {
        return itemRepository.findByUserIdAndExpiryDateBefore(userId, LocalDate.now());
    }
    
    public List<Item> getActiveItems(Long userId) {
        return itemRepository.findByUserIdAndConsumedFalseAndWastedFalse(userId);
    }
    
    public Item markAsConsumed(Long id) {
        Item item = getItemById(id);
        boolean wasConsumed = Boolean.TRUE.equals(item.getConsumed());
        item.setConsumed(true);
        Item savedItem = itemRepository.save(item);
        if (!wasConsumed) {
            recordHistory(savedItem, ItemHistory.EventType.CONSUMED);
        }
        return savedItem;
    }
    
    public Item markAsWasted(Long id) {
        Item item = getItemById(id);
        boolean wasWasted = Boolean.TRUE.equals(item.getWasted());
        item.setWasted(true);
        Item savedItem = itemRepository.save(item);
        if (!wasWasted) {
            recordHistory(savedItem, ItemHistory.EventType.WASTED);
        }
        return savedItem;
    }

    private void recordHistory(Item item, ItemHistory.EventType eventType) {
        itemHistoryRepository.save(new ItemHistory(
                null,
                item.getId(),
                item.getUserId(),
                eventType,
                LocalDateTime.now()
        ));
    }
}
