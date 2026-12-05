package org.diceordieass.users;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.diceordieass.users.repository.*;
import tools.jackson.databind.ObjectMapper;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class AuthIntegrationTest extends PostgresTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired RefreshTokenRepository tokens;
    @Autowired UserRepository users;
    @BeforeEach void clean() { tokens.deleteAll(); users.deleteAll(); }
    String postJson(String path, String body, int status) throws Exception {
        return mvc.perform(post(path).contentType("application/json").content(body))
            .andExpect(status().is(status)).andReturn().getResponse().getContentAsString();
    }
    String registerAndLogin() throws Exception {
        String body = "{\"userName\":\"alice\",\"rawPassword\":\"password\"}";
        postJson("/api/auth/register", body, 201);
        return postJson("/api/auth/login", body, 200);
    }
    @Test void registrationLoginJwtRenameRotationLogout() throws Exception {
        var login = json.readTree(registerAndLogin());
        String access = login.get("token").asText();
        String refresh = login.get("refreshToken").asText();
        mvc.perform(patch("/api/users/username").header("Authorization", "Bearer " + access)
            .contentType("application/json").content("{\"userName\":\"bob\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.userName").value("bob"));
        var rotated = json.readTree(postJson("/api/auth/refresh", "{\"refreshToken\":\"" + refresh + "\"}", 200));
        String next = rotated.get("refreshToken").asText();
        postJson("/api/auth/logout", "{\"refreshToken\":\"" + next + "\"}", 204);
        postJson("/api/auth/refresh", "{\"refreshToken\":\"" + next + "\"}", 400);
    }
    @Test void reuseRevokesAllRefreshTokensEvenWhenRequestFails() throws Exception {
        String old = json.readTree(registerAndLogin()).get("refreshToken").asText();
        String next = json.readTree(postJson("/api/auth/refresh", "{\"refreshToken\":\"" + old + "\"}", 200)).get("refreshToken").asText();
        postJson("/api/auth/refresh", "{\"refreshToken\":\"" + old + "\"}", 400);
        postJson("/api/auth/refresh", "{\"refreshToken\":\"" + next + "\"}", 400);
    }
    @Test void passwordChangeRevokesRefreshAndChangesCredentials() throws Exception {
        var login = json.readTree(registerAndLogin());
        mvc.perform(patch("/api/users/password").header("Authorization", "Bearer " + login.get("token").asText())
            .contentType("application/json").content("{\"oldPassword\":\"password\",\"newPassword\":\"newpassword\"}"))
            .andExpect(status().isNoContent());
        postJson("/api/auth/refresh", "{\"refreshToken\":\"" + login.get("refreshToken").asText() + "\"}", 400);
        postJson("/api/auth/login", "{\"userName\":\"alice\",\"rawPassword\":\"password\"}", 401);
        postJson("/api/auth/login", "{\"userName\":\"alice\",\"rawPassword\":\"newpassword\"}", 200);
    }
}
