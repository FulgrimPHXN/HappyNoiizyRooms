package org.diceordieass.items.repository;
import org.diceordieass.items.entity.ItemTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.*;
import java.util.UUID;
public interface ItemTemplateRepository extends JpaRepository<ItemTemplate, UUID> {
    Page<ItemTemplate> findByNameContainingIgnoreCase(String name, Pageable pageable);
}
