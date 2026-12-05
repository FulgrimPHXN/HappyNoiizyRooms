package org.diceordieass.items.service;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
class RecentItemsTest {
    @Test void revisitingMovesToFrontAndLeastRecentIsEvicted() {
        var cache = new RecentItems();
        var user = UUID.randomUUID();
        var ids = new ArrayList<UUID>();
        for (int i=0;i<20;i++) { var id=UUID.randomUUID(); ids.add(id); cache.record(user,id); }
        cache.record(user,ids.getFirst());
        var newest = UUID.randomUUID(); cache.record(user,newest);
        assertThat(cache.ids(user)).hasSize(20).startsWith(newest,ids.getFirst()).doesNotContain(ids.get(1));
        assertThat(cache.ids(UUID.randomUUID())).isEmpty();
    }
    @Test void userHistoriesAreBounded() {
        var cache = new RecentItems();
        UUID first = UUID.randomUUID(); cache.record(first,UUID.randomUUID());
        for (int i=0;i<1000;i++) cache.record(UUID.randomUUID(),UUID.randomUUID());
        assertThat(cache.ids(first)).isEmpty();
    }
    @Test void genericLookupPreservesOrderAndSkipsMissingValues() {
        List<Number> ids = List.of(3,1,2);
        assertThat(RecentItems.mapPresent(ids, n -> n.intValue()==1 ? Optional.empty() : Optional.of(n.toString())))
            .containsExactly("3","2");
    }
}
