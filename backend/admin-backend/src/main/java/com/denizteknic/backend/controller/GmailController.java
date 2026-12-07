// src/main/java/com/denizteknic/backend/controller/GmailController.java
package com.denizteknic.backend.controller;

import com.denizteknic.backend.service.GmailService;
import com.google.api.services.gmail.model.Message;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;

import java.util.Map;

@RestController
@RequestMapping("/api/gmail")
@CrossOrigin(origins = "*")
public class GmailController {

    private final GmailService gmailService;

    public GmailController(GmailService gmailService) {
        this.gmailService = gmailService;
    }

    @GetMapping("/messages")
    public Mono<ResponseEntity<Map<String, Object>>> listByEmail(
            @RequestParam String email,
            @RequestParam(required = false) Integer max,
            @RequestParam(required = false, name = "pageToken") String pageToken
    ) {
        return Mono.fromCallable(() -> gmailService.listByCounterparty(email, max, pageToken))
                .subscribeOn(Schedulers.boundedElastic())
                .map(ResponseEntity::ok)
                .onErrorResume(e -> Mono.just(
                        ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()))
                ));
    }

    @GetMapping("/thread/{threadId}")
    public Mono<ResponseEntity<Object>> getThread(@PathVariable String threadId) {
        return Mono.fromCallable(() -> (Object) gmailService.getThread(threadId))
                .subscribeOn(Schedulers.boundedElastic())
                .map(ResponseEntity::ok)
                .onErrorResume(e -> Mono.just(
                        ResponseEntity.status(500).body(Map.of("error", e.getMessage()))
                ));
    }

    // 🔴 Tek reply endpoint — JSON bekler
    @PostMapping(value = "/thread/{threadId}/reply", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Mono<ResponseEntity<Object>> replyToThreadJson(
            @PathVariable String threadId,
            @RequestBody Map<String, Object> json
    ) {
        return Mono.fromCallable(() -> {
                    String to = (String) json.get("to");
                    String subject = (String) json.getOrDefault("subject", "");
                    String body = (String) json.getOrDefault("body", "");
                    if (to == null || to.isBlank()) {
                        throw new IllegalArgumentException("Missing 'to' parameter");
                    }
                    Message sent = gmailService.replyToThread(threadId, to, subject, body);
                    return (Object) Map.of("id", sent.getId(), "threadId", sent.getThreadId());
                })
                .subscribeOn(Schedulers.boundedElastic())
                .map(ResponseEntity::ok)
                .onErrorResume(e -> Mono.just(
                        ResponseEntity.status(400).body(Map.of("error", e.getMessage()))
                ));
    }
}
