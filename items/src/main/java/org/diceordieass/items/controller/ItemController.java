package org.diceordieass.items.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.diceordieass.items.dto.*;
import org.diceordieass.items.service.ItemService;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.net.URI;
import java.util.*;

@RestController
@RequestMapping("/api/items")
@RequiredArgsConstructor
public class ItemController {
    private final ItemService service;
    @GetMapping
    public PageResponse<ItemResponse> list(@RequestParam(defaultValue="") String query,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size,
            @RequestParam(defaultValue="name") String sort, @RequestParam(defaultValue="asc") String direction) {
        return PageResponse.from(service.list(query, page, size, sort, direction).map(ItemResponse::from));
    }
    @GetMapping("/recent")
    public List<ItemResponse> recent(@AuthenticationPrincipal UUID user) {
        return service.recent(user).stream().map(ItemResponse::from).toList();
    }
    @GetMapping("/{id}")
    public ItemResponse get(@PathVariable UUID id, @AuthenticationPrincipal UUID user) {
        return ItemResponse.from(service.get(id, user));
    }
    @PostMapping
    public ResponseEntity<ItemResponse> create(@AuthenticationPrincipal UUID user, @Valid @RequestBody ItemRequest request) {
        var item = service.create(user, request.name(), request.description(), request.category());
        return ResponseEntity.created(URI.create("/api/items/" + item.getId())).body(ItemResponse.from(item));
    }
    @PutMapping("/{id}")
    public ItemResponse update(@PathVariable UUID id, @AuthenticationPrincipal UUID user, @Valid @RequestBody ItemRequest request) {
        return ItemResponse.from(service.update(id, user, request.name(), request.description(), request.category()));
    }
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, @AuthenticationPrincipal UUID user) { service.delete(id, user); }
}
