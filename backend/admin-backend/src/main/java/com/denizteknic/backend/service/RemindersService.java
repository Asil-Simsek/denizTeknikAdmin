package com.denizteknic.backend.service;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriBuilder;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.net.URI;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class RemindersService {

    private final WebClient webClient;
    private final NotificationService notificationService;
    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");

    public RemindersService(WebClient webClient, NotificationService notificationService) {
        this.webClient = webClient;
        this.notificationService = notificationService;
    }

    // ── CREATE ────────────────────────────────────────────────────────────────
// RemindersService.java

// en üste zaten var:


// ...

public Mono<Map<String, Object>> createReminder(
        Long contactId,
        UUID ownerId,
        String ownerUsername,
        OffsetDateTime dueAt,
        String note,
        String deliveryMode
) {
    Map<String, Object> row = new HashMap<>();
    row.put("contact_id", contactId);
    row.put("owner_username", ownerUsername);
    row.put("note", note);
    row.put("delivery_mode", (deliveryMode == null || deliveryMode.isBlank()) ? "daily" : deliveryMode);

    // 🔴 YENİ: due_at'i 15 dk geri alarak kaydet
    OffsetDateTime base = (dueAt != null ? dueAt : OffsetDateTime.now(TR));
    OffsetDateTime fireAt = base.minusMinutes(15);
    row.put("due_at", fireAt.toString());

    return webClient.post()
            .uri("/reminders")
            .contentType(MediaType.APPLICATION_JSON)
            .header("Prefer", "return=representation")
            .bodyValue(row)
            .retrieve()
            .onStatus(s -> s.isError(), resp ->
                    resp.bodyToMono(String.class)
                            .doOnNext(b -> System.err.println("❌ reminders insert HATA: " + b))
                            .then(Mono.error(new RuntimeException("reminders insert failed")))
            )
            .bodyToFlux(new ParameterizedTypeReference<Map<String, Object>>() {})
            .next()
            .flatMap(saved -> {
                String msg = "Takip açıldı" + ((note != null && !note.isBlank()) ? (": " + note) : "");
                return notificationService
                        .createNotificationFor(ownerUsername, msg, contactId)
                        .thenReturn(saved);
            });
}


    // ── UPDATE (sahiplik guard'lı) ────────────────────────────────────────────
    public Mono<Map<String, Object>> updateReminderGuarded(UUID id, String ownerUsername, Map<String, Object> updates) {
        return webClient.patch()
                .uri(uriBuilder -> guardedIdOwnerUri(uriBuilder, id, ownerUsername))
                .header("Prefer", "return=representation")
                .contentType(MediaType.APPLICATION_JSON)
                .bodyValue(updates)
                .retrieve()
                .bodyToFlux(new ParameterizedTypeReference<Map<String, Object>>() {})
                .next();
    }

    // ── DELETE (sahiplik guard'lı) ────────────────────────────────────────────
    public Mono<Void> deleteReminderGuarded(UUID id, String ownerUsername) {
        return webClient.delete()
                .uri(uriBuilder -> guardedIdOwnerUri(uriBuilder, id, ownerUsername))
                .retrieve()
                .bodyToMono(String.class)
                .then();
    }

    // ── LIST (owner’a göre) ───────────────────────────────────────────────────
    public Flux<Map<String, Object>> listByOwnerUsername(String ownerUsername) {
        return webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/reminders")
                        .queryParam("owner_username", "eq." + ownerUsername)
                        .queryParam("order", "due_at.asc") // due_at kullanıyoruz
                        .build())
                .retrieve()
                .bodyToFlux(new ParameterizedTypeReference<Map<String, Object>>() {});
    }

    // ── (opsiyonel) bugün due olanlar (due_at ile) ───────────────────────────
    public Flux<Map<String, Object>> listDueToday() {
        // TR günü başlangıç ve bitiş aralığı
        LocalDate today = LocalDate.now(TR);
        OffsetDateTime start = today.atStartOfDay(TR).toOffsetDateTime();
        OffsetDateTime end = today.plusDays(1).atStartOfDay(TR).toOffsetDateTime();

        return webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/reminders")
                        .queryParam("due_at", "gte." + start)
                        .queryParam("due_at", "lt." + end)
                        .queryParam("order", "due_at.asc")
                        .build())
                .retrieve()
                .bodyToFlux(new ParameterizedTypeReference<Map<String, Object>>() {});
    }

    // ── yardımcı: id + owner filter (PostgREST için) ──────────────────────────
    private URI guardedIdOwnerUri(UriBuilder ub, UUID id, String ownerUsername) {
        return ub.path("/reminders")
                .queryParam("id", "eq." + id)                       // uuid filtre
                .queryParam("owner_username", "eq." + ownerUsername)
                .build();
    }
}
