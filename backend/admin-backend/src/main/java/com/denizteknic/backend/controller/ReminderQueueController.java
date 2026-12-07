// src/main/java/com/denizteknic/backend/controller/ReminderQueueController.java
package com.denizteknic.backend.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/reminder-queue")
public class ReminderQueueController {

    private final WebClient webClient;

    @Autowired
    public ReminderQueueController(WebClient webClient) {
        this.webClient = webClient;
    }

 public static class CreateQueueReq {
        public Long contactId;
        public String scheduledAt;   // ISO-8601
        public String note;
        public String deliveryMode;  // "once" | "daily" | ...
        public String createdBy;
    }

    @PostMapping
    public Mono<ResponseEntity<String>> create(@RequestBody CreateQueueReq req) {
        if (req == null || req.contactId == null || req.scheduledAt == null || req.scheduledAt.isBlank()) {
            return Mono.just(ResponseEntity.badRequest().body("contactId ve scheduledAt zorunludur"));
        }

        Map<String, Object> body = new HashMap<>();
        body.put("contact_id",    req.contactId);
        body.put("due_at",        req.scheduledAt); // ⬅ due_at
        body.put("fire_at",       req.scheduledAt); // ⬅ POMPA için şart
        body.put("note",         (req.note == null || req.note.isBlank()) ? "Takip" : req.note);
        body.put("delivery_mode", (req.deliveryMode == null || req.deliveryMode.isBlank()) ? "once" : req.deliveryMode);
        if (req.createdBy != null && !req.createdBy.isBlank()) {
            body.put("owner_username", req.createdBy);
        }

        return webClient.post()
                .uri("/reminder_queue")
                .header("Prefer", "return=representation")
                .bodyValue(body)
                .exchangeToMono(resp ->
                        resp.bodyToMono(String.class).defaultIfEmpty("")
                            .map(b -> {
                                if (resp.statusCode().is2xxSuccessful()) {
                                    return ResponseEntity.ok(b);
                                } else {
                                    System.err.println("❌ POST /reminder_queue " + resp.statusCode() + " -> " + b);
                                    return ResponseEntity.status(resp.statusCode()).body(b.isBlank() ? "Insert failed" : b);
                                }
                            })
                )
                .onErrorResume(e -> {
                    System.err.println("❌ POST /reminder_queue exception: " + e.getMessage());
                    return Mono.just(ResponseEntity.internalServerError().body("Insert failed"));
                });
    }

    @GetMapping
    public Mono<ResponseEntity<String>> listByContact(@RequestParam("contactId") Long contactId) {
        if (contactId == null) {
            return Mono.just(ResponseEntity.badRequest().body("contactId zorunludur"));
        }
        return webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/reminder_queue")
                        .queryParam("contact_id", "eq." + contactId)
                        .queryParam("order", "fire_at.asc") // ⬅ pompa ile aynı alan üzerinden sırala
                        .build())
                .exchangeToMono(resp ->
                        resp.bodyToMono(String.class).defaultIfEmpty("")
                            .map(b -> {
                                if (resp.statusCode().is2xxSuccessful()) {
                                    return ResponseEntity.ok(b);
                                } else {
                                    System.err.println("❌ GET /reminder_queue " + resp.statusCode() + " -> " + b);
                                    return ResponseEntity.status(resp.statusCode()).body(b.isBlank() ? "Query failed" : b);
                                }
                            })
                )
                .onErrorResume(e -> {
                    System.err.println("❌ GET /reminder_queue exception: " + e.getMessage());
                    return Mono.just(ResponseEntity.internalServerError().body("Query failed"));
                });
    }

    @DeleteMapping("/{id}")
    public Mono<ResponseEntity<String>> delete(@PathVariable("id") String id) { // ⬅ String yap: bigint/uuid fark etmez
        if (id == null || id.isBlank()) {
            return Mono.just(ResponseEntity.badRequest().body("id zorunludur"));
        }
        return webClient.delete()
                .uri(uriBuilder -> uriBuilder
                        .path("/reminder_queue")
                        .queryParam("id", "eq." + id)
                        .build())
                .exchangeToMono(resp ->
                        resp.bodyToMono(String.class).defaultIfEmpty("")
                            .map(b -> {
                                if (resp.statusCode().is2xxSuccessful()) {
                                    return ResponseEntity.ok(b);
                                } else {
                                    System.err.println("❌ DELETE /reminder_queue " + resp.statusCode() + " -> " + b);
                                    return ResponseEntity.status(resp.statusCode()).body(b.isBlank() ? "Delete failed" : b);
                                }
                            })
                )
                .onErrorResume(e -> {
                    System.err.println("❌ DELETE /reminder_queue exception: " + e.getMessage());
                    return Mono.just(ResponseEntity.internalServerError().body("Delete failed"));
                });
    }
}
