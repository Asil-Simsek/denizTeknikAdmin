package com.denizteknic.backend.controller;

import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.RemindersService;
import com.denizteknic.backend.service.UserService;

import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/reminders")
@CrossOrigin(
    origins = { "http://localhost:5174" },
    allowCredentials = "true",
    allowedHeaders = "*",
    methods = {
      RequestMethod.GET, RequestMethod.POST,
      RequestMethod.PATCH, RequestMethod.DELETE,
      RequestMethod.OPTIONS
    }
)
public class RemindersController {

    private final RemindersService remindersService;
    private final JWTUtil jwtUtil;
    private final UserService userService;

    public RemindersController(
            RemindersService remindersService,
            JWTUtil jwtUtil,
            UserService userService
    ) {
        this.remindersService = remindersService;
        this.jwtUtil = jwtUtil;
        this.userService = userService;
    }

    // ► create
    @PostMapping
    public Mono<?> create(
            @RequestBody Map<String, String> body,
            @CookieValue(name = "token", required = false) String token
    ) {
        if (token == null || !jwtUtil.isTokenValid(token)) {
            return Mono.just(Map.of("error", "Yetkisiz erişim"));
        }

        final String username = jwtUtil.extractUsername(token);

        Long contactId = Optional.ofNullable(body.get("contactId"))
                .map(s -> {
                    try { return Long.valueOf(s); }
                    catch (NumberFormatException e) { return null; }
                })
                .orElse(null);

        if (contactId == null) {
            return Mono.just(Map.of("error", "contactId zorunlu"));
        }

        // FE ISO-8601 -> OffsetDateTime
        java.time.OffsetDateTime dueAt = Optional.ofNullable(body.get("dueAt"))
                .filter(s -> !s.isBlank())
                .map(java.time.OffsetDateTime::parse)
                .orElse(null);

        String note = Optional.ofNullable(body.get("note")).orElse("");
        String deliveryMode = Optional.ofNullable(body.get("deliveryMode")).orElse("daily");

        return Mono.justOrEmpty(userService.findByUsername(username))
                .switchIfEmpty(Mono.error(new IllegalStateException("Kullanıcı bulunamadı")))
                .flatMap((com.denizteknic.backend.model.UserEntity user) ->
                        remindersService.createReminder(
                                contactId,
                                user.getId(),        // UUID
                                user.getUsername(),
                                dueAt,               // ONLY dueAt
                                note,
                                deliveryMode
                        )
                )
                .onErrorResume(ex -> Mono.just(Map.<String, Object>of("error", ex.getMessage())));
    }

    // ► update (sahiplik guard'lı)
    @PatchMapping("/{id}")
    public Mono<?> update(@PathVariable UUID id,
                          @RequestBody Map<String, Object> updates,
                          @CookieValue(name = "token", required = false) String token) {
        if (token == null || !jwtUtil.isTokenValid(token)) {
            return Mono.just(Map.of("error", "Yetkisiz erişim"));
        }
        String username = jwtUtil.extractUsername(token);

        return remindersService.updateReminderGuarded(id, username, updates)
                .onErrorResume(ex -> Mono.just(Map.<String, Object>of("error", ex.getMessage())));
    }

    // ► delete (sahiplik guard'lı)
    @DeleteMapping("/{id}")
    public Mono<Map<String, Object>> delete(@PathVariable UUID id,
                                            @CookieValue(name = "token", required = false) String token) {
        if (token == null || !jwtUtil.isTokenValid(token)) {
            return Mono.just(Map.of("error", "Yetkisiz erişim"));
        }
        String username = jwtUtil.extractUsername(token);

        return remindersService.deleteReminderGuarded(id, username)
                .then(Mono.just(Map.<String, Object>of("ok", true)))
                .onErrorResume(ex -> Mono.just(Map.<String, Object>of("error", ex.getMessage())));
    }

    // ► list my reminders
    @GetMapping("/me")
    public Flux<Map<String, Object>> myReminders(
            @CookieValue(name = "token", required = false) String token
    ) {
        if (token == null || !jwtUtil.isTokenValid(token)) {
            return Flux.empty();
        }
        String username = jwtUtil.extractUsername(token);
        return remindersService.listByOwnerUsername(username);
    }
}
