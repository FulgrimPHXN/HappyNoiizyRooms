package org.diceordieass.items.dto;
import jakarta.validation.constraints.*;
public record ItemRequest(@NotBlank @Size(max=120) String name,
                          @NotNull @Size(max=4000) String description,
                          @NotBlank @Size(max=60) String category) {}
