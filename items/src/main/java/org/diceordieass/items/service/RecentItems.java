package org.diceordieass.items.service;

import org.springframework.stereotype.Component;
import java.util.*;
import java.util.function.Function;

/** Учебный LRU: храним только ID, актуальные данные всегда читаем из БД.
 * Ограничены и история пользователя, и число историй в памяти процесса. */
@Component
public class RecentItems {
    private static final int HISTORY_SIZE = 20;
    private static final int MAX_USERS = 1000;
    private final LinkedHashMap<UUID, LinkedHashMap<UUID, Boolean>> users = new LinkedHashMap<>(16, .75f, true);

    public synchronized void record(UUID userId, UUID itemId) {
        var history = users.computeIfAbsent(userId, _ -> new LinkedHashMap<>(16, .75f, true));
        history.put(itemId, true);
        if (history.size() > HISTORY_SIZE) history.pollFirstEntry();
        if (users.size() > MAX_USERS) users.pollFirstEntry();
    }
    public synchronized List<UUID> ids(UUID userId) {
        var history = users.get(userId);
        return history == null ? List.of() : List.copyOf(history.reversed().keySet());
    }
    /** Ковариантный результат и контравариантный аргумент функции (PECS). */
    public static <T, R> List<R> mapPresent(Collection<? extends T> ids,
            Function<? super T, Optional<R>> lookup) {
        return ids.stream().map(lookup).flatMap(Optional::stream).toList();
    }
}
