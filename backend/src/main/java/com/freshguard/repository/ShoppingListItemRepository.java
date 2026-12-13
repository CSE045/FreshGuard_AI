package com.freshguard.repository;

import com.freshguard.entity.ShoppingListItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ShoppingListItemRepository extends JpaRepository<ShoppingListItem, Long> {

    List<ShoppingListItem> findByUserIdOrderByPurchasedAscCreatedAtDesc(Long userId);

    List<ShoppingListItem> findByUserIdAndPurchasedFalse(Long userId);
}
