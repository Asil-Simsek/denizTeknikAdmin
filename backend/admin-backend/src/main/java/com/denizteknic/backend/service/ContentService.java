package com.denizteknic.backend.service;

import com.denizteknic.backend.model.ContentRequest;
import com.denizteknic.backend.model.UserEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class ContentService {

    private final WebClient webClient;
    private final DriveService driveService;
    private final NotificationService notificationService;
    private final UserService userService;


    // Aynı JSON dosyasına eşzamanlı yazımı serialize etmek için
private static final java.util.concurrent.ConcurrentHashMap<String, java.util.concurrent.locks.ReentrantLock>
        FILE_LOCKS = new java.util.concurrent.ConcurrentHashMap<>();

private void appendLogSafe(String fileName, Map<String, Object> entry) throws Exception {
    var lock = FILE_LOCKS.computeIfAbsent(fileName, k -> new java.util.concurrent.locks.ReentrantLock());
    lock.lock();
    try {
        driveService.appendGeneral(entry, fileName); // mevcut methodunuzu çağırıyoruz
    } finally {
        lock.unlock();
    }
}

    public ContentService(WebClient webClient,
                          DriveService driveService,
                          NotificationService notificationService,
                          UserService userService) {
        this.webClient = webClient;
        this.driveService = driveService;
        this.notificationService = notificationService;
        this.userService = userService;
    }
private String getMonthlyFileName() {
    java.time.Month ay = java.time.LocalDate.now().getMonth();
    String ayAdi = switch (ay) {
        case JANUARY -> "Ocak";
        case FEBRUARY -> "Subat";
        case MARCH -> "Mart";
        case APRIL -> "Nisan";
        case MAY -> "Mayis"; // Türkçe karakter kullanmıyorsan "Mayis"
        case JUNE -> "Haziran";
        case JULY -> "Temmuz";
        case AUGUST -> "Agustos";
        case SEPTEMBER -> "Eylul";
        case OCTOBER -> "Ekim";
        case NOVEMBER -> "Kasim";
        case DECEMBER -> "Aralik";
    };
    return "Deniz-Teknik-Icerik-Yonetimi-" + ayAdi + ".json";
}

    // 📌 CREATE
    public Mono<Void> createContent(ContentRequest request, String currentUser) {
        String section = request.getSection();

        Optional<UserEntity> optUser = userService.findByUsername(currentUser);

        // ✅ Before log
        Map<String, Object> beforeLog = new HashMap<>();
        beforeLog.put("action", "insert_before");
        beforeLog.put("table", "site_content");
        beforeLog.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
        beforeLog.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
        beforeLog.put("data", request);
       try {
    appendLogSafe(getMonthlyFileName(), beforeLog);
} catch (Exception e) {
    System.err.println("⚠️ JSON append hatası (insert-content): " + e.getMessage());
}


        // Eski previous sil
        Mono<Void> deleteOldPrevious = webClient.delete()
                .uri(uriBuilder -> uriBuilder
                        .path("/site_content")
                        .queryParam("section", "eq." + section)
                        .queryParam("version", "eq.previous")
                        .build())
                .retrieve()
                .bodyToMono(Void.class);

        // Current -> Previous downgrade
        Mono<Void> demoteCurrent = webClient.patch()
                .uri(uriBuilder -> uriBuilder
                        .path("/site_content")
                        .queryParam("section", "eq." + section)
                        .queryParam("version", "eq.current")
                        .build())
                .bodyValue(Map.of("version", "previous"))
                .retrieve()
                .bodyToMono(Void.class);

        // Yeni data
        Map<String, Object> data = section.equals("anonslar")
                ? Map.of("section", section, "title", request.getTitle(), "body", "", "version", "current")
                : Map.of("section", section, "title", request.getTitle(), "body", request.getBody(), "version", "current");

        // Insert + After log
        Mono<Void> insertNew = webClient.post()
                .uri("/site_content")
                .bodyValue(data)
                .retrieve()
                .bodyToMono(Void.class)
                .then(Mono.defer(() -> {
                    Map<String, Object> afterLog = new HashMap<>();
                    afterLog.put("action", "insert_after");
                    afterLog.put("table", "site_content");
                    afterLog.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                    afterLog.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                    afterLog.put("data", data);
                  try {
    appendLogSafe(getMonthlyFileName(), afterLog);
} catch (Exception e) {
    System.err.println("⚠️ JSON append hatası (after-insert-content): " + e.getMessage());
}


                    String msg = "Yeni içerik eklendi → " + section;
                    return notificationService.createContentNotification(msg);
                }));

        return deleteOldPrevious.then(demoteCurrent).then(insertNew);
    }

    // 📌 UPDATE
    public Mono<Void> updateContent(ContentRequest request, String currentUser) {
        String section = request.getSection();
        Optional<UserEntity> optUser = userService.findByUsername(currentUser);

        return webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/site_content")
                        .queryParam("section", "eq." + section)
                        .queryParam("version", "eq.current")
                        .build())
                .retrieve()
                .bodyToFlux(ContentRequest.class)
                .next()
                .flatMap(existing -> {
                    // Before log
                    Map<String, Object> beforeLog = new HashMap<>();
                    beforeLog.put("action", "update_before");
                    beforeLog.put("table", "site_content");
                    beforeLog.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                    beforeLog.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                    beforeLog.put("data", existing);
                  try { appendLogSafe(getMonthlyFileName(), beforeLog); } catch (Exception e) {
                        System.err.println("⚠️ JSON append hatası (before-update-content): " + e.getMessage());
                    }

                    Map<String, Object> updateData = section.equals("anonslar")
                            ? Map.of("title", request.getTitle(), "body", "")
                            : Map.of("title", request.getTitle(), "body", request.getBody());

                    return webClient.patch()
                            .uri(uriBuilder -> uriBuilder
                                    .path("/site_content")
                                    .queryParam("section", "eq." + section)
                                    .queryParam("version", "eq.current")
                                    .build())
                            .bodyValue(updateData)
                            .header("Prefer", "return=representation")
                            .retrieve()
                            .bodyToFlux(ContentRequest.class)
                            .next()
                            .flatMap(updated -> {
                                // After log
                                Map<String, Object> afterLog = new HashMap<>();
                                afterLog.put("action", "update_after");
                                afterLog.put("table", "site_content");
                                afterLog.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                                afterLog.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                                afterLog.put("data", updated);
                               try { appendLogSafe(getMonthlyFileName(), afterLog); } catch (Exception e) {
                                    System.err.println("⚠️ JSON append hatası (after-update-content): " + e.getMessage());
                                }

                                String msg = "İçerik güncellendi → " + section;
                                return notificationService.createContentNotification(msg);
                            });
                });
    }

    // 📌 REVERT
    public Mono<Void> revertContent(String section, String currentUser) {
        Optional<UserEntity> optUser = userService.findByUsername(currentUser);

        Mono<Map<String, Object>> currentMono = webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/site_content")
                        .queryParam("section", "eq." + section)
                        .queryParam("version", "eq.current")
                        .queryParam("select", "title,body")
                        .build())
                .retrieve()
                .bodyToMono(String.class)
                .flatMap(json -> {
                    org.json.JSONArray arr = new org.json.JSONArray(json);
                    if (arr.length() == 0) return Mono.empty();
                    org.json.JSONObject obj = arr.getJSONObject(0);
                    return Mono.just(Map.of("title", obj.getString("title"), "body", obj.getString("body")));
                });

        Mono<Map<String, Object>> previousMono = webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/site_content")
                        .queryParam("section", "eq." + section)
                        .queryParam("version", "eq.previous")
                        .queryParam("select", "title,body")
                        .build())
                .retrieve()
                .bodyToMono(String.class)
                .flatMap(json -> {
                    org.json.JSONArray arr = new org.json.JSONArray(json);
                    if (arr.length() == 0) return Mono.empty();
                    org.json.JSONObject obj = arr.getJSONObject(0);
                    return Mono.just(Map.of("title", obj.getString("title"), "body", obj.getString("body")));
                });

        return Mono.zip(currentMono, previousMono)
                .flatMap(tuple -> {
                    Map<String, Object> current = tuple.getT1();
                    Map<String, Object> previous = tuple.getT2();

                    // Before log
                    Map<String, Object> beforeLog = new HashMap<>();
                    beforeLog.put("action", "revert_before");
                    beforeLog.put("table", "site_content");
                    beforeLog.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                    beforeLog.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                    beforeLog.put("data", current);
                   try { appendLogSafe(getMonthlyFileName(), beforeLog); } catch (Exception e) {}

                    return webClient.delete()
                            .uri(uriBuilder -> uriBuilder
                                    .path("/site_content")
                                    .queryParam("section", "eq." + section)
                                    .queryParam("version", "eq.previous")
                                    .build())
                            .retrieve()
                            .bodyToMono(Void.class)
                            .then(webClient.post()
                                    .uri("/site_content")
                                    .bodyValue(Map.of(
                                            "section", section,
                                            "title", current.get("title"),
                                            "body", current.get("body"),
                                            "version", "previous"
                                    ))
                                    .retrieve()
                                    .bodyToMono(Void.class))
                            .then(webClient.delete()
                                    .uri(uriBuilder -> uriBuilder
                                            .path("/site_content")
                                            .queryParam("section", "eq." + section)
                                            .queryParam("version", "eq.current")
                                            .build())
                                    .retrieve()
                                    .bodyToMono(Void.class))
                            .then(webClient.post()
                                    .uri("/site_content")
                                    .bodyValue(Map.of(
                                            "section", section,
                                            "title", previous.get("title"),
                                            "body", previous.get("body"),
                                            "version", "current"
                                    ))
                                    .retrieve()
                                    .bodyToMono(Void.class))
                            .then(Mono.defer(() -> {
                                // After log
                                Map<String, Object> afterLog = new HashMap<>();
                                afterLog.put("action", "revert_after");
                                afterLog.put("table", "site_content");
                                afterLog.put("username", optUser.map(UserEntity::getUsername).orElse(currentUser));
                                afterLog.put("role", optUser.map(UserEntity::getRole).orElse("unknown"));
                                afterLog.put("data", previous);
                               try { appendLogSafe(getMonthlyFileName(), afterLog); } catch (Exception e) {}

                                String msg = "İçerik geri alındı → " + section;
                                return notificationService.createContentNotification(msg);
                            }));
                });
    }

    // 📌 GET
    public Mono<String> getAllContent() {
        return webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/site_content")
                        .queryParam("select", "*")
                        .queryParam("order", "updated_at.asc")
                        .build())
                .retrieve()
                .bodyToMono(String.class);
    }
}
