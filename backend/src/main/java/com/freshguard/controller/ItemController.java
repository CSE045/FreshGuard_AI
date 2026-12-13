package com.freshguard.controller;

import com.freshguard.entity.Item;
import com.freshguard.service.ItemService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/items")
@CrossOrigin(origins = "http://localhost:5173")
public class ItemController {
    
    @Autowired
    private ItemService itemService;
    
    @PostMapping
    public ResponseEntity<Item> createItem(@RequestBody Item item) {
        Item createdItem = itemService.createItem(item);
        return ResponseEntity.ok(createdItem);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<Item> getItemById(@PathVariable Long id) {
        Item item = itemService.getItemById(id);
        return ResponseEntity.ok(item);
    }
    
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<Item>> getItemsByUserId(@PathVariable Long userId) {
        List<Item> items = itemService.getItemsByUserId(userId);
        return ResponseEntity.ok(items);
    }
    
    @GetMapping("/user/{userId}/active")
    public ResponseEntity<List<Item>> getActiveItems(@PathVariable Long userId) {
        List<Item> items = itemService.getActiveItems(userId);
        return ResponseEntity.ok(items);
    }
    
    @GetMapping("/user/{userId}/expiring/{days}")
    public ResponseEntity<List<Item>> getExpiringItems(
            @PathVariable Long userId,
            @PathVariable int days) {
        List<Item> items = itemService.getExpiringItems(userId, days);
        return ResponseEntity.ok(items);
    }
    
    @GetMapping("/user/{userId}/expired")
    public ResponseEntity<List<Item>> getExpiredItems(@PathVariable Long userId) {
        List<Item> items = itemService.getExpiredItems(userId);
        return ResponseEntity.ok(items);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<Item> updateItem(@PathVariable Long id, @RequestBody Item itemDetails) {
        Item updatedItem = itemService.updateItem(id, itemDetails);
        return ResponseEntity.ok(updatedItem);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteItem(@PathVariable Long id) {
        itemService.deleteItem(id);
        return ResponseEntity.noContent().build();
    }
    
    @PatchMapping("/{id}/consume")
    public ResponseEntity<Item> markAsConsumed(@PathVariable Long id) {
        Item item = itemService.markAsConsumed(id);
        return ResponseEntity.ok(item);
    }
    
    @PatchMapping("/{id}/waste")
    public ResponseEntity<Item> markAsWasted(@PathVariable Long id) {
        Item item = itemService.markAsWasted(id);
        return ResponseEntity.ok(item);
    }
}
