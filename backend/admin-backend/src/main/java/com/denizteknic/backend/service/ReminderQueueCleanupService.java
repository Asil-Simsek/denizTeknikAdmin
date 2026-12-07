// src/main/java/com/denizteknic/backend/service/ReminderQueueCleanupService.java
package com.denizteknic.backend.service;

import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.*;

@Service
public class ReminderQueueCleanupService {

    private final WebClient webClient;

    public ReminderQueueCleanupService(WebClient webClient) {
        this.webClient = webClient;
    }

    /** İstanbul saatine göre dispatched_at <= now(TR) - 5dk olanları siler (non-blocking). */
    public Mono<ResponseEntity<Void>> cleanupOldDispatchedTR() {
        // 1) Şu an İstanbul
        ZonedDateTime nowTR = ZonedDateTime.now(ZoneId.of("Europe/Istanbul"));
        // 2) 5 dakika gerisi
        ZonedDateTime cutoffTR = nowTR.minusMinutes(5);
        // 3) UTC’ye çevir (DB timestamptz ile karşılaştırma indeks dostu kalsın)
        OffsetDateTime cutoffUtc = cutoffTR.withZoneSameInstant(ZoneOffset.UTC).toOffsetDateTime();
        String cutoffIso = cutoffUtc.toString(); // ör: 2025-09-25T19:05:00Z

        return webClient.delete()
                .uri(uriBuilder -> uriBuilder
                        .path("/reminder_queue")
                        // PostgREST: aynı parametre adı tekrar yazılır
                        .queryParam("dispatched_at", "is.not.null")
                        .queryParam("dispatched_at", "lte." + cutoffIso)
                        .build())
                .retrieve()
                .toBodilessEntity()
                .onErrorResume(e -> {
                    System.err.println("❌ cleanupOldDispatchedTR error: " + e.getMessage());
                    return Mono.just(ResponseEntity.internalServerError().build());
                });
    }
}
