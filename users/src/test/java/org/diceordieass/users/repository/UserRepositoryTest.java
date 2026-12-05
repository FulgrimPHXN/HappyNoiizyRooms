package org.diceordieass.users.repository;
import org.diceordieass.users.PostgresTest;
import org.diceordieass.users.entity.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.dao.DataIntegrityViolationException;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import static org.assertj.core.api.Assertions.*;
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class UserRepositoryTest extends PostgresTest {
    @Autowired UserRepository users;
    @Autowired RefreshTokenRepository tokens;
    @Autowired EntityManager em;
    @Test void roundTripAndProxyEquality() {
        User user = users.saveAndFlush(new User("repo-alice", "hash"));
        var id = user.getId();
        em.clear();
        var proxy = users.getReferenceById(id);
        assertThat(user.equals(proxy)).isTrue();
        assertThat(users.findByUserName("repo-alice")).get().extracting(User::getId).isEqualTo(id);
        assertThat(users.findByUserName("absent")).isEmpty();
    }
    @Test void databaseEnforcesUniqueName() {
        users.saveAndFlush(new User("repo-alice", "hash"));
        assertThatThrownBy(() -> users.saveAndFlush(new User("repo-alice", "hash")))
            .isInstanceOf(DataIntegrityViolationException.class);
    }
    @Test void refreshQueriesExcludeRevokedAndOtherOwners() {
        User alice = users.saveAndFlush(new User("repo-alice", "hash"));
        User bob = users.saveAndFlush(new User("repo-bob", "hash"));
        var live = tokens.save(new RefreshToken(alice.getId(), "live", Instant.now().plusSeconds(600)));
        var revoked = new RefreshToken(alice.getId(), "revoked", Instant.now()); revoked.revoke();
        tokens.save(revoked);
        tokens.save(new RefreshToken(bob.getId(), "other", Instant.now()));
        tokens.flush(); em.clear();
        assertThat(tokens.findAllByUserIdAndRevokedFalse(alice.getId())).extracting(RefreshToken::getId).containsExactly(live.getId());
        assertThat(tokens.findByTokenHash("revoked")).get().extracting(RefreshToken::isRevoked).isEqualTo(true);
    }
}
