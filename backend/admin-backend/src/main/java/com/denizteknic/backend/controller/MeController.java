package com.denizteknic.backend.controller;

import com.denizteknic.backend.model.UserEntity;
import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.UserService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;

import java.util.Optional;

@RestController
@RequestMapping("/api/me")
public class MeController {

    private final JWTUtil jwtUtil;
    private final UserService userService;

    public MeController(JWTUtil jwtUtil, UserService userService) {
        this.jwtUtil = jwtUtil;
        this.userService = userService;
    }

    @GetMapping
    public Mono<ResponseEntity<?>> getCurrentUser(
            @CookieValue(name = "token", required = false) String token
    ) {
        if (token != null && jwtUtil.isTokenValid(token)) {
            String username = jwtUtil.extractUsername(token);
            Optional<UserEntity> userOpt = userService.findByUsername(username);

            return Mono.just(
                userOpt
                  .<ResponseEntity<?>>map(u -> ResponseEntity.ok(u))
                  .orElseGet(() -> ResponseEntity.status(404).body("Kullanıcı bulunamadı"))
            );
        }

        return Mono.just(ResponseEntity.status(401).body("Oturum geçersiz"));
    }
}
