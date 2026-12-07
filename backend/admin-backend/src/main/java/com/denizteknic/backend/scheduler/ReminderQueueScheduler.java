// ReminderQueueScheduler.java
package com.denizteknic.backend.scheduler;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Map;

@Component
public class ReminderQueueScheduler {
    private final WebClient webClient;
    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");

    public ReminderQueueScheduler(WebClient webClient) {
        this.webClient = webClient;
    }



    private Mono<Void> dispatchOne(Map<String, Object> q) {
        // 2) reminders'a gerçek insert (aynı due_at ile!)
        Map<String, Object> row = new java.util.HashMap<>();
        row.put("contact_id", q.get("contact_id"));
        row.put("owner_username", q.get("owner_username"));
        row.put("note", q.getOrDefault("note", ""));
        row.put("due_at", q.get("due_at")); // 🔴 due_at'i aynen koruyoruz
        // delivery_mode varsa taşı
        if (q.containsKey("delivery_mode")) {
            row.put("delivery_mode", q.get("delivery_mode"));
        } else {
            row.put("delivery_mode", "daily");
        }

        return webClient.post()
            .uri("/reminders")
            .header("Prefer", "return=representation")
            .bodyValue(row)
            .retrieve()
            .bodyToMono(String.class)
            .doOnSuccess(b -> System.out.println("✅ reminder inserted via queue → " + b))
            .then(markDispatched((String) q.get("id")));
    }

    private Mono<Void> markDispatched(String queueId) {
        if (queueId == null || queueId.isBlank()) return Mono.empty();
        String nowIso = OffsetDateTime.now(TR).toString();
        Map<String, Object> upd = java.util.Map.of("dispatched_at", nowIso);

        return webClient.patch()
            .uri(uri -> uri.path("/reminder_queue").queryParam("id", "eq." + queueId).build())
            .header("Prefer", "return=minimal")
            .bodyValue(upd)
            .retrieve()
            .bodyToMono(String.class)
            .doOnSuccess(v -> System.out.println("📝 queue marked dispatched: " + queueId))
            .then();
    }

private Mono<Void> cleanupDispatchedOlderThan5m() {
  return webClient.post()
      .uri("/rpc/cleanup_reminder_queue_5min") // veya ..._5min_tr
      .retrieve()
      .toBodilessEntity()
      .then();
}

// pumpQueue zincirinin SONUNA ekle (mevcudu bozmaz)
@Scheduled(cron = "0 0/15 * * * *", zone = "Europe/Istanbul")
public void pumpQueue() {
  String nowIso = OffsetDateTime.now(TR).toString();

  webClient.get()
      .uri(uri -> uri.path("/reminder_queue")
          .queryParam("fire_at", "lte." + nowIso)
          .queryParam("dispatched_at", "is.null")
          .queryParam("order", "fire_at.asc")
          .queryParam("limit", "200")
          .build())
      .retrieve()
      .bodyToFlux(new ParameterizedTypeReference<Map<String, Object>>() {})
      .flatMap(this::dispatchOne)
      .onErrorResume(e -> { System.err.println("❌ pumpQueue error: " + e.getMessage()); return Mono.empty(); })
      .then(cleanupDispatchedOlderThan5m()) // ⬅️ sadece dispatched ve 5dk geçmiş olanları siler
      .subscribe();
}


}
