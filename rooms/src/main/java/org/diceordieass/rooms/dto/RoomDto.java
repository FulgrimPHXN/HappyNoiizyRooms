package org.diceordieass.rooms.dto;

import org.diceordieass.rooms.entity.Room;
import org.diceordieass.rooms.entity.RoomRole;

import java.util.Map;
import java.util.UUID;

public record RoomDto(UUID roomId, String roomName, String inviteCode,
                      UUID ownerId, Map<UUID, RoomRole> players) {
    public static RoomDto from(Room room) {
        return new RoomDto(room.getId(), room.getName(), room.getInviteCode(),
                room.getOwnerId(), Map.copyOf(room.getPlayers()));
    }
}
