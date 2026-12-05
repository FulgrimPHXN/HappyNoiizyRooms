package org.diceordieass.items.dto;
import java.util.UUID;
import org.diceordieass.items.entity.ItemTemplate;
public record ItemResponse(UUID id, UUID ownerId, String name, String description, String category) {
    public static ItemResponse from(ItemTemplate item) {
        return new ItemResponse(item.getId(), item.getOwnerId(), item.getName(), item.getDescription(), item.getCategory());
    }
}
