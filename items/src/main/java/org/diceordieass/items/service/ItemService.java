package org.diceordieass.items.service;

import lombok.RequiredArgsConstructor;
import org.diceordieass.items.entity.ItemTemplate;
import org.diceordieass.items.repository.ItemTemplateRepository;
import org.springframework.data.domain.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ItemService {
    private final ItemTemplateRepository repository;
    private final RecentItems recentItems;

    public Page<ItemTemplate> list(String query, int page, int size, String sort, String direction) {
        if (page < 0 || size < 1 || size > 100 || !Set.of("name", "category", "id").contains(sort)
                || !Set.of("asc", "desc").contains(direction)) {
            throw new IllegalArgumentException("Некорректная пагинация или сортировка");
        }
        Sort order = Sort.by(Sort.Direction.fromString(direction), sort);
        if (!sort.equals("id")) order = order.and(Sort.by("id"));
        return repository.findByNameContainingIgnoreCase(query, PageRequest.of(page, size, order));
    }
    public ItemTemplate get(UUID id, UUID viewer) {
        ItemTemplate item = require(id);
        recentItems.record(viewer, id);
        return item;
    }
    public List<ItemTemplate> recent(UUID viewer) {
        return RecentItems.mapPresent(recentItems.ids(viewer), repository::findById);
    }
    @Transactional
    public ItemTemplate create(UUID owner, String name, String description, String category) {
        return repository.save(new ItemTemplate(owner, name, description, category));
    }
    @Transactional
    public ItemTemplate update(UUID id, UUID owner, String name, String description, String category) {
        ItemTemplate item = owned(id, owner);
        item.update(name, description, category);
        return item;
    }
    @Transactional
    public void delete(UUID id, UUID owner) { repository.delete(owned(id, owner)); }
    private ItemTemplate require(UUID id) {
        return repository.findById(id).orElseThrow(() -> new NoSuchElementException("Предмет не найден"));
    }
    private ItemTemplate owned(UUID id, UUID owner) {
        ItemTemplate item = require(id);
        if (!item.getOwnerId().equals(owner)) throw new AccessDeniedException("Изменять предмет может только автор");
        return item;
    }
}
