package org.diceordieass.items;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.diceordieass.items.repository.ItemTemplateRepository;
import tools.jackson.databind.ObjectMapper;
import java.util.*;
import java.time.Instant;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class ItemIntegrationTest extends PostgresTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ItemTemplateRepository repository;
    final UUID owner = UUID.randomUUID();
    String token(UUID user) {
        return "Bearer " + Jwts.builder().subject(user.toString())
            .expiration(Date.from(Instant.now().plusSeconds(600)))
            .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode("v2YSr9p15LCrvF1ftR8X7mC0jfWSdy8nOk95s6WZAvI="))).compact();
    }
    @BeforeEach void clean() { repository.deleteAll(); }
    String body(String name) { return "{\"name\":\""+name+"\",\"description\":\"custom rules\",\"category\":\"weapon\"}"; }
    String create(String name) throws Exception {
        String response = mvc.perform(post("/api/items").header("Authorization", token(owner))
                .contentType("application/json").content(body(name)))
            .andExpect(status().isCreated()).andExpect(header().exists("Location"))
            .andExpect(jsonPath("$.ownerId").value(owner.toString())).andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("id").asText();
    }
    @Test void crudOwnershipAndRecentHistory() throws Exception {
        String id = create("Sword");
        mvc.perform(get("/api/items/"+id).header("Authorization", token(owner)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Sword"));
        mvc.perform(get("/api/items/recent").header("Authorization", token(owner)))
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(id));
        UUID other = UUID.randomUUID();
        mvc.perform(get("/api/items/recent").header("Authorization", token(other)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/items/"+id).header("Authorization", token(other))).andExpect(status().isOk());
        mvc.perform(put("/api/items/"+id).header("Authorization", token(other))
            .contentType("application/json").content(body("Stolen"))).andExpect(status().isForbidden());
        mvc.perform(delete("/api/items/"+id).header("Authorization", token(other))).andExpect(status().isForbidden());
        mvc.perform(put("/api/items/"+id).header("Authorization", token(owner))
            .contentType("application/json").content(body("Axe")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Axe"));
        mvc.perform(delete("/api/items/"+id).header("Authorization", token(owner))).andExpect(status().isNoContent());
        mvc.perform(get("/api/items/"+id).header("Authorization", token(owner))).andExpect(status().isNotFound());
        mvc.perform(get("/api/items/recent").header("Authorization", token(owner)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }
    @Test void searchPaginationAndSort() throws Exception {
        create("Sword B"); create("Axe"); create("Sword A");
        mvc.perform(get("/api/items").header("Authorization", token(owner))
            .param("query", "sWoRd").param("size", "1").param("page", "1").param("direction", "desc"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2))
            .andExpect(jsonPath("$.totalPages").value(2)).andExpect(jsonPath("$.content[0].name").value("Sword A"));
        for (String[] param : new String[][]{{"page","-1"},{"size","0"},{"size","101"},{"sort","ownerId"},{"direction","bad"},{"page","bad"}}) {
            mvc.perform(get("/api/items").header("Authorization", token(owner)).param(param[0],param[1]))
                .andExpect(status().isBadRequest());
        }
    }
    @Test void authenticationAndRequestErrors() throws Exception {
        mvc.perform(get("/api/items")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/items").header("Authorization", "Bearer bad")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/items").header("Authorization", token(owner)).contentType("application/json")
            .content(body(""))).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.name").exists());
        mvc.perform(post("/api/items").header("Authorization", token(owner)).contentType("application/json")
            .content("{")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/items/not-a-uuid").header("Authorization", token(owner))).andExpect(status().isBadRequest());
    }
}
