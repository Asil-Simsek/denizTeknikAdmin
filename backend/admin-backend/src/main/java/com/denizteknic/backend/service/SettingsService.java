package com.denizteknic.backend.service;

import com.denizteknic.backend.model.SettingsRequest;
import com.denizteknic.backend.model.UserEntity;

import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class SettingsService {

    private final WebClient webClient;
    private final UserService userService;
    private final DriveService driveService;
    private final NotificationService notificationService;

    public SettingsService(WebClient webClient,
                           UserService userService,
                           DriveService driveService,
                           NotificationService notificationService) {
        this.webClient = webClient;
        this.userService = userService;
        this.driveService = driveService;
        this.notificationService = notificationService;
    }
// 🔹 İçeride kullanılacak metod
private String getMonthlyFileName() {
    java.time.Month ay = java.time.LocalDate.now().getMonth();
    String ayAdi = switch (ay) {
        case JANUARY -> "Ocak";
        case FEBRUARY -> "Şubat";
        case MARCH -> "Mart";
        case APRIL -> "Nisan";
        case MAY -> "Mayis";
        case JUNE -> "Haziran";
        case JULY -> "Temmuz";
        case AUGUST -> "Agustos";
        case SEPTEMBER -> "Eylul";
        case OCTOBER -> "Ekim";
        case NOVEMBER -> "Kasim";
        case DECEMBER -> "Aralik";
    };
    return "Deniz-Teknik-Iletisim-Ayarlari-" + ayAdi + ".json";
}
    public Mono<SettingsRequest> getSettings() {
        return webClient.get()
                .uri("/settings?select=*")
                .retrieve()
                .bodyToFlux(SettingsRequest.class)
                .next();
    }

public Mono<Void> saveSettings(SettingsRequest request, String currentUser) {
    return webClient.get()
            .uri("/settings?select=*")
            .retrieve()
            .bodyToFlux(SettingsRequest.class)
            .next()
            .defaultIfEmpty(new SettingsRequest()) // hiç kayıt yoksa boş nesne
            .flatMap(existing -> {
                // 🔍 Değişiklikleri hesapla
                Map<String, Map<String, Object>> diffs = new HashMap<>();
                if (!equals(existing.getAddress(), request.getAddress())) {
                    diffs.put("Adres", Map.of("old", existing.getAddress(), "new", request.getAddress()));
                }
                if (!equals(existing.getPhone(), request.getPhone())) {
                    diffs.put("Telefon", Map.of("old", existing.getPhone(), "new", request.getPhone()));
                }
                if (!equals(existing.getEmail(), request.getEmail())) {
                    diffs.put("Email", Map.of("old", existing.getEmail(), "new", request.getEmail()));
                }
                if (!equals(existing.getTaxNo(), request.getTaxNo())) {
                    diffs.put("Vergi No", Map.of("old", existing.getTaxNo(), "new", request.getTaxNo()));
                }
                if (!equals(existing.getMersisNo(), request.getMersisNo())) {
                    diffs.put("Mersis No", Map.of("old", existing.getMersisNo(), "new", request.getMersisNo()));
                }

                // 🔔 Bildirim mesajı
                StringBuilder msg = new StringBuilder("Ayarlar güncellendi" + System.lineSeparator());
                diffs.forEach((col, change) -> {
                    msg.append(": ")
                       .append(col).append(": ")
                       .append(change.get("old")).append(" → ").append(change.get("new")).append(System.lineSeparator());
                });
                String notifMsg = msg.toString();

                // ✅ Update / Insert
                Mono<SettingsRequest> saveMono;
                if (existing.getId() == null) {
                    saveMono = webClient.post()
                            .uri("/settings").header("Prefer", "return=representation") 
                            .bodyValue(request)
                            .retrieve()
                            .bodyToFlux(SettingsRequest.class)
                            .next();
                } else {
                    saveMono = webClient.patch()
                            .uri("/settings?id=eq." + existing.getId())
                            .bodyValue(request).header("Prefer", "return=representation")
                            .retrieve()
                            .bodyToFlux(SettingsRequest.class)
                            .next();
                }

                return saveMono.flatMap(updated -> {
                    Integer updatedId = updated != null ? updated.getId() : existing.getId();

                    // ✅ Tek log objesi (actor + before + after)
                    Optional<UserEntity> optUser = userService.findByUsername(currentUser);

                    Map<String, Object> updateLog = new HashMap<>();
                    updateLog.put("action", "update");
                    updateLog.put("table", "settings");
                    updateLog.put("recordId", updatedId);
                    updateLog.put("timestamp", java.time.ZonedDateTime.now().toString());

                    // Actor bilgisi
                    optUser.ifPresent(user -> {
                        Map<String, Object> actor = new HashMap<>();
                        actor.put("username", user.getUsername());
                        actor.put("role", user.getRole());
                        actor.put("isActive", user.isActive());
                        actor.put("permissions", user.getPermissions());
                        updateLog.put("actor", actor);
                    });

                    // Before snapshot
                    Map<String, Object> beforeData = new HashMap<>();
                    beforeData.put("address", existing.getAddress());
                    beforeData.put("phone", existing.getPhone());
                    beforeData.put("email", existing.getEmail());
                    beforeData.put("taxNo", existing.getTaxNo());
                    beforeData.put("mersisNo", existing.getMersisNo());
                    updateLog.put("before", beforeData);

                    // After snapshot
                    Map<String, Object> afterData = new HashMap<>();
                    afterData.put("address", updated != null ? updated.getAddress() : request.getAddress());
                    afterData.put("phone", updated != null ? updated.getPhone() : request.getPhone());
                    afterData.put("email", updated != null ? updated.getEmail() : request.getEmail());
                    afterData.put("taxNo", updated != null ? updated.getTaxNo() : request.getTaxNo());
                    afterData.put("mersisNo", updated != null ? updated.getMersisNo() : request.getMersisNo());
                    updateLog.put("after", afterData);

                    try {
                        driveService.appendGeneral(updateLog, getMonthlyFileName());
                        System.out.println("📂 JSON append başarılı (update-settings)");
                    } catch (Exception e) {
                        System.err.println("❌ JSON append hatası: " + e.getMessage());
                    }

                    // 🔔 Bildirim gönder
                    return notificationService.createSettingsNotification(notifMsg)
                        .doOnSubscribe(s -> System.out.println("🔔 Supabase notification gönderiliyor"))
                        .doOnSuccess(v -> System.out.println("✅ Supabase notification kaydedildi"))
                        .then();
                });
            });
}
// SettingsService.java



// yardımcı equals metodu
private boolean equals(Object oldVal, Object newVal) {
    if (oldVal == null && newVal == null) return true;
    if (oldVal == null || newVal == null) return false;
    return oldVal.equals(newVal);
}

}
