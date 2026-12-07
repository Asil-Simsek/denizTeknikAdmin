package com.denizteknic.backend.service;

import com.denizteknic.backend.model.DisabledRegion;
import com.denizteknic.backend.model.UserEntity;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class DisabledRegionService {

    private final WebClient supabaseClient;
    private final DriveService driveService;
    private final NotificationService notificationService;
    private final UserService userService;

    @Autowired
    public DisabledRegionService(WebClient supabaseClient,
                                 DriveService driveService,
                                 NotificationService notificationService,
                                 UserService userService) {
        this.supabaseClient = supabaseClient;
        this.driveService = driveService;
        this.notificationService = notificationService;
        this.userService = userService;
    }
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
    return "Deniz-Teknik-Hizmet-Bolgeleri-Ayarlari-" + ayAdi + ".json";
}
    // 📌 Bölge ekle
    public Mono<DisabledRegion> addRegion(DisabledRegion region, String currentUser) {
        region.setId(null);
        return supabaseClient.post()
                .uri("/service_regions")
                .bodyValue(region)
                .header("Prefer", "return=representation")
                .retrieve()
                .bodyToFlux(DisabledRegion.class)
                .next()
                .flatMap(saved -> {
                    Optional<UserEntity> optUser = userService.findByUsername(currentUser);

                    // 📂 JSON log
                    Map<String, Object> log = new HashMap<>();
                    log.put("action", "insert");
                    log.put("table", "service_regions");
                    log.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                    log.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                    log.put("recordId", saved.getId());
                    log.put("data", saved);

                    try {
                        driveService.appendGeneral(log, getMonthlyFileName());
                    } catch (Exception e) {
                        System.err.println("⚠️ JSON append hatası (insert-region): " + e.getMessage());
                    }

                    // 🔔 Notification
                    String message = "Yeni hizmet bölgesi eklendi → "
                            + saved.getProvince() + " / " + saved.getDistrict();

                    return notificationService.createRegionNotification(message)
                            .thenReturn(saved);  // ✅ artık DisabledRegion döner
                });
    }

    // 📌 Bölge güncelle
    public Mono<DisabledRegion> updateRegion(DisabledRegion region, String currentUser) {
        return supabaseClient.patch()
                .uri(uriBuilder -> uriBuilder
                        .path("/service_regions")
                        .queryParam("id", "eq." + region.getId())
                        .build())
                .bodyValue(Collections.singletonMap("enabled", region.isEnabled()))
                .header("Prefer", "return=representation")
                .retrieve()
                .bodyToFlux(DisabledRegion.class)
                .next()
                .flatMap(updated -> {
                    Optional<UserEntity> optUser = userService.findByUsername(currentUser);

                    System.out.println("✅ Bölge güncellendi: " + updated.getProvince() + "/" + updated.getDistrict());

                    String durum = updated.isEnabled() ? "Aktif edildi" : "Hizmet dışı bırakıldı";
                    String message = "Bölge güncellendi → "
                            + updated.getProvince() + " / " + updated.getDistrict() + " (" + durum + ")";

                    // 📂 JSON log
                    Map<String, Object> log = new HashMap<>();
                    log.put("action", "update_after");
                    log.put("table", "service_regions");
                    log.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                    log.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                    log.put("recordId", updated.getId());
                    log.put("message", message);
                    log.put("data", updated);

                    try {
                        driveService.appendGeneral(log, getMonthlyFileName());
                    } catch (Exception e) {
                        System.err.println("⚠️ JSON append hatası (update-region): " + e.getMessage());
                    }

                    return notificationService.createRegionNotification(message)
                            .thenReturn(updated);
                })
                .doOnError(error -> System.err.println("⚠️ Güncelleme hatası: " + error.getMessage()));
    }

    // 📌 Bölge sil
    public Mono<String> deleteRegion(String province, String district, String currentUser) {
        return supabaseClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/service_regions")
                        .queryParam("province", "eq." + province)
                        .queryParam("district", "eq." + district)
                        .build())
                .retrieve()
                .bodyToFlux(DisabledRegion.class)
                .next()
                .flatMap(existing -> {
                    Optional<UserEntity> optUser = userService.findByUsername(currentUser);

                    // BEFORE log
                    Map<String, Object> beforeLog = new HashMap<>();
                    beforeLog.put("action", "delete_before");
                    beforeLog.put("table", "service_regions");
                    beforeLog.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                    beforeLog.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                    beforeLog.put("recordId", existing.getId());
                    beforeLog.put("data", existing);

                    try {
                        driveService.appendGeneral(beforeLog, getMonthlyFileName());
                    } catch (Exception e) {
                        System.err.println("⚠️ JSON append hatası (before-delete-region): " + e.getMessage());
                    }

                    // Asıl silme
                    return supabaseClient.delete()
                            .uri(uriBuilder -> uriBuilder
                                    .path("/service_regions")
                                    .queryParam("province", "eq." + province)
                                    .queryParam("district", "eq." + district)
                                    .build())
                            .retrieve()
                            .bodyToMono(Void.class)
                            .then(Mono.defer(() -> {
                                // AFTER log
                                Map<String, Object> afterLog = new HashMap<>();
                                afterLog.put("action", "delete_after");
                                afterLog.put("table", "service_regions");
                                afterLog.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                                afterLog.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                                afterLog.put("recordId", existing.getId());
                                afterLog.put("message", "Hizmet bölgesi silindi → "
                                        + province + " / " + district);

                                try {
                                    driveService.appendGeneral(afterLog, getMonthlyFileName());
                                } catch (Exception e) {
                                    System.err.println("⚠️ JSON append hatası (after-delete-region): " + e.getMessage());
                                }

                                return notificationService.createRegionNotification(
                                        (String) afterLog.get("message")
                                ).thenReturn("OK");
                            }));
                });
    }

    // 📌 Hepsini getir
    public Flux<DisabledRegion> getAllRegions() {
        return supabaseClient.get()
                .uri("/service_regions")
                .retrieve()
                .bodyToFlux(DisabledRegion.class);
    }
}
