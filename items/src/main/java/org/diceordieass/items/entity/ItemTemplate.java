package org.diceordieass.items.entity;

import com.github.f4b6a3.uuid.UuidCreator;
import jakarta.persistence.*;
import lombok.*;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "item_templates")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ItemTemplate {
    @Id private UUID id;
    @Version private Long version;
    @Column(name = "owner_id", nullable = false) private UUID ownerId;
    @Column(nullable = false, length = 120) private String name;
    @Column(nullable = false, length = 4000) private String description;
    @Column(nullable = false, length = 60) private String category;

    public ItemTemplate(UUID ownerId, String name, String description, String category) {
        this.id = UuidCreator.getTimeOrderedEpoch();
        this.ownerId = Objects.requireNonNull(ownerId);
        update(name, description, category);
    }
    public void update(String name, String description, String category) {
        this.name = Objects.requireNonNull(name);
        this.description = Objects.requireNonNull(description);
        this.category = Objects.requireNonNull(category);
    }
    @Override public boolean equals(Object o) {
        return this == o || o instanceof ItemTemplate other && id.equals(other.getId());
    }
    @Override public int hashCode() { return id.hashCode(); }
}
