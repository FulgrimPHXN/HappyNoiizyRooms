package org.diceordieass.users.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.diceordieass.users.config.SecurityConfig;
import org.diceordieass.users.security.*;
import org.diceordieass.users.service.*;
import org.diceordieass.users.entity.User;
import org.diceordieass.users.exception.UserAlreadyExistsException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.UserDetailsService;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

@WebMvcTest({AuthController.class, UserController.class})
@Import({SecurityConfig.class, JwtAuthenticationFilter.class, RestAuthenticationEntryPoint.class})
class UsersWebTest {
    @Autowired MockMvc mvc;
    @MockitoBean AuthService auth;
    @MockitoBean UserService users;
    @MockitoBean JwtService jwt;
    @MockitoBean CustomUserDetailsService details;
    @Test void registersWithoutTokenAndHidesPassword() throws Exception {
        when(auth.createUser(any())).thenReturn(new User("alice", "secret-hash"));
        mvc.perform(post("/api/auth/register").contentType("application/json")
                .content("{\"userName\":\"alice\",\"rawPassword\":\"password\"}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.userName").value("alice"))
            .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }
    @Test void validationRejectsEmptyFieldsBeforeService() throws Exception {
        mvc.perform(post("/api/auth/register").contentType("application/json")
                .content("{\"userName\":\"\",\"rawPassword\":\"\"}"))
            .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.userName").exists())
            .andExpect(jsonPath("$.errors.rawPassword").exists());
        verifyNoInteractions(auth);
    }
    @Test void malformedJsonIsBadRequest() throws Exception {
        mvc.perform(post("/api/auth/login").contentType("application/json").content("{"))
            .andExpect(status().isBadRequest());
    }
    @Test void duplicateIsConflict() throws Exception {
        when(auth.createUser(any())).thenThrow(new UserAlreadyExistsException("alice"));
        mvc.perform(post("/api/auth/register").contentType("application/json")
            .content("{\"userName\":\"alice\",\"rawPassword\":\"password\"}"))
            .andExpect(status().isConflict());
    }
    @Test void badCredentialsAreUnauthorized() throws Exception {
        when(auth.login(any())).thenThrow(new BadCredentialsException("bad"));
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"userName\":\"alice\",\"rawPassword\":\"wrong\"}"))
            .andExpect(status().isUnauthorized());
    }
    @Test void protectedEndpointRejectsMissingAndInvalidToken() throws Exception {
        mvc.perform(patch("/api/users/username").contentType("application/json").content("{\"userName\":\"bob\"}"))
            .andExpect(status().isUnauthorized());
        when(jwt.extractUserId("bad")).thenThrow(new io.jsonwebtoken.MalformedJwtException("bad"));
        mvc.perform(patch("/api/users/username").header("Authorization", "Bearer bad")
            .contentType("application/json").content("{\"userName\":\"bob\"}"))
            .andExpect(status().isUnauthorized());
        verifyNoInteractions(users);
    }
    @Test void authenticatedRenameReturnsResponse() throws Exception {
        when(users.changeUserName(any(), any())).thenReturn(new User("bob", "hash"));
        mvc.perform(patch("/api/users/username").with(user("alice"))
            .contentType("application/json").content("{\"userName\":\"bob\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.userName").value("bob"));
    }
    @Test void refreshRequiresTokenAndLogoutReturnsNoContent() throws Exception {
        mvc.perform(post("/api/auth/refresh").contentType("application/json").content("{\"refreshToken\":\"\"}"))
            .andExpect(status().isBadRequest());
        mvc.perform(post("/api/auth/logout").contentType("application/json").content("{\"refreshToken\":\"token\"}"))
            .andExpect(status().isNoContent());
        verify(auth).logout("token");
    }
}
