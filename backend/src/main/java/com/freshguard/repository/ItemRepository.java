package com.freshguard.repository;

import com.freshguard.entity.Item;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface ItemRepository extends JpaRepository<Item, Long> {
    
    List<Item> findByUserId(Long userId);
    
    List<Item> findByUserIdAndExpiryDateBefore(Long userId, LocalDate date);
    
    List<Item> findByUserIdAndExpiryDateBetween(Long userId, LocalDate startDate, LocalDate endDate);
    
    List<Item> findByUserIdAndConsumedFalseAndWastedFalse(Long userId);
}
