package com.denizteknic.backend.service;

    import org.apache.pdfbox.pdmodel.PDDocument;
    import org.apache.pdfbox.pdmodel.PDPage;
    import org.apache.pdfbox.pdmodel.PDPageContentStream;
    import org.apache.pdfbox.pdmodel.common.PDRectangle;

import java.util.Collection;
import java.util.HashMap;

    import org.springframework.core.ParameterizedTypeReference;
    import org.springframework.scheduling.annotation.Scheduled;
    import org.springframework.stereotype.Service;
    import org.springframework.web.reactive.function.client.WebClient;
    import reactor.core.publisher.Flux;
    import reactor.core.publisher.Mono;
    import java.util.List;

    import java.io.ByteArrayOutputStream;
    import java.io.IOException;
import java.time.OffsetDateTime;
    import java.util.Map;


import org.apache.pdfbox.pdmodel.font.PDType0Font;
    import java.time.ZonedDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;


import nl.martijndwars.webpush.PushService;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;

    @Service
    public class NotificationService {
        private final WebClient webClient;
  @Value("${app.admin.base-url:http://localhost:5174}") // ENV ile vereceksin
private String adminBaseUrl;
 private final UserService userService;
@Value("${vapid.public}")
private String vapidPublic;
@Value("${vapid.private}")
private String vapidPrivate;

private PushService pushService;

   private static final ZoneId TR_ZONE = ZoneId.of("Europe/Istanbul");
private static final DateTimeFormatter TR_FMT =
       DateTimeFormatter.ofPattern("dd MMM yyyy HH:mm", Locale.forLanguageTag("tr-TR"));

    public NotificationService(WebClient webClient, UserService userService) {
    this.webClient = webClient;
    this.userService = userService;
}

@PostConstruct
void initPush() {
    try {
        java.security.Security.addProvider(new BouncyCastleProvider());
        pushService = new PushService();
        pushService.setPublicKey(vapidPublic);
        pushService.setPrivateKey(vapidPrivate);
        pushService.setSubject("mailto:info@denizteknik.com");
    } catch (Exception e) {
        System.err.println("⚠️ WebPush init hata: " + e.getMessage());
    }
}
public void sendWebPushToAdmin(String title, String body, String url) {
    try {
        // 1) Admin ve abonelik kontrolü
        final String ADMIN_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";
        var adminOpt = userService.findById(java.util.UUID.fromString(ADMIN_UUID));
        if (adminOpt.isEmpty()) return;
        var admin = adminOpt.get();

        if (admin.getPushEndpoint() == null || admin.getPushP256dh() == null || admin.getPushAuth() == null) {
            // Abonelik yok → çık
            return;
        }

        // 2) Tercih (pref) guard: off → tamamen kapalı, digest modları → real-time kapalı
String pref = (admin.getPushBgPref() == null ? "15m"  : admin.getPushBgPref()).toLowerCase();
System.out.println("🔧 BG-PUSH pref=" + pref);

if ("off".equals(pref)) {
    System.out.println("🔕 BG-PUSH off → real-time skip");
    return;
}
// digest modları → real-time yok, scheduler gönderecek
if ("15m".equals(pref)) {
    System.out.println("🕒 BG-PUSH digest (" + pref + ") → real-time skip");
    return;
}


        // "always" ise aşağıya düşüp gönderim yapılır

        // 3) Payload hazırla
        String targetUrl = (url == null || url.isBlank()) ? adminBaseUrl : url;

        // Eşleşme kontrolü için kısmi log
        String tail = admin.getPushEndpoint().length() > 14
                ? admin.getPushEndpoint().substring(admin.getPushEndpoint().length() - 14)
                : admin.getPushEndpoint();
        System.out.println("🔗 Push endpoint(last14)=" + tail);

    String payload =
    "{\"title\":\"" + esc(title) + "\"," +
    "\"body\":\""  + esc(body)  + "\"," +
    "\"url\":\""   + esc(targetUrl) + "\"}";

                         

        // 4) Gönder
        var keys = new nl.martijndwars.webpush.Subscription.Keys(admin.getPushP256dh(), admin.getPushAuth());
        var sub  = new nl.martijndwars.webpush.Subscription(admin.getPushEndpoint(), keys);
        var notif = new nl.martijndwars.webpush.Notification(sub, payload);

        var resp = pushService.send(notif); // org.apache.http.HttpResponse
        int code = -1; String reason = "";
        try {
            code = resp.getStatusLine().getStatusCode();
            reason = resp.getStatusLine().getReasonPhrase();
        } catch (Throwable ignore) {}
        System.out.println("📬 WebPush HTTP status = " + code + " " + reason);

        // 5) Abonelik temizliği
        if (code == 404 || code == 410) {
            admin.setPushEndpoint(null);
            admin.setPushP256dh(null);
            admin.setPushAuth(null);
            userService.save(admin);
            System.out.println("🧹 Abonelik 404/410 nedeniyle temizlendi");
        }
        if (code >= 400) {
            System.err.println("❌ WebPush hata kodu: " + code + " " + reason);
        }

    } catch (Exception e) {
        System.err.println("❌ WebPush gönderilemedi: " + e.getMessage());
    }
}

// Digest (scheduler) için tercihi yok sayarak ZORLA gönderim overload'ı
public void sendWebPushToAdmin(String title, String body, String url, boolean force) {
    if (!force) {
        // force=false ise normal yolu kullan
        sendWebPushToAdmin(title, body, url);
        return;
    }
    try {
        // Admin ve abonelik kontrolü
        final String ADMIN_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";
        var adminOpt = userService.findById(java.util.UUID.fromString(ADMIN_UUID));
        if (adminOpt.isEmpty()) return;
        var admin = adminOpt.get();

        if (admin.getPushEndpoint() == null || admin.getPushP256dh() == null || admin.getPushAuth() == null) {
            System.out.println("⚠️ Abonelik yok, push atlanıyor");
            return;
        }

        // Payload
        String targetUrl = (url == null || url.isBlank()) ? adminBaseUrl : url;
       String payload =
    "{\"title\":\"" + esc(title) + "\"," +
    "\"body\":\""  + esc(body)  + "\"," +
    "\"url\":\""   + esc(targetUrl) + "\"}";

                        

        // Gönder
        var keys  = new nl.martijndwars.webpush.Subscription.Keys(admin.getPushP256dh(), admin.getPushAuth());
        var sub   = new nl.martijndwars.webpush.Subscription(admin.getPushEndpoint(), keys);
        var notif = new nl.martijndwars.webpush.Notification(sub, payload);

        var resp = pushService.send(notif);
        int code = -1; String reason = "";
        try {
            code = resp.getStatusLine().getStatusCode();
            reason = resp.getStatusLine().getReasonPhrase();
        } catch (Throwable ignore) {}
        System.out.println("📬 WebPush (force) HTTP status = " + code + " " + reason);

        if (code == 404 || code == 410) {
            admin.setPushEndpoint(null);
            admin.setPushP256dh(null);
            admin.setPushAuth(null);
            userService.save(admin);
            System.out.println("🧹 Abonelik 404/410 nedeniyle temizlendi");
        }
        if (code >= 400) {
            System.err.println("❌ WebPush (force) hata kodu: " + code + " " + reason);
        }
    } catch (Exception e) {
        System.err.println("❌ WebPush (force) gönderilemedi: " + e.getMessage());
    }
}



private static String esc(String s) { return s == null ? "" : s.replace("\"", "\\\""); }

public Mono<Void> createKeepAliveNotification() {
    String when = ZonedDateTime.now(TR_ZONE).format(TR_FMT);
    String message = "Veri Tabanınız Aktif — " + when;

    Map<String, Object> payload = new HashMap<>();
    payload.put("message", message);
    payload.put("read", false);
    payload.put("type", "keepalive"); // yalnızca database izni olanlara göstereceğiz

    return webClient.post()
            .uri("/notifications")
            .header("Prefer", "return=minimal")
            .bodyValue(payload)
            .retrieve()
            .bodyToMono(Void.class)
            .doOnSuccess(v -> System.out.println("✅ KeepAlive bildirimi atıldı: " + message))
            .doOnError(e -> System.err.println("❌ KeepAlive bildirimi HATA: " + e.getMessage()));
}


private Mono<Void> pingSupabaseLight() {
    return webClient.get()
            .uri(uriBuilder -> uriBuilder
                    .path("/notifications")
                    .queryParam("select", "id")
                    .queryParam("limit", "1")
                    .build())
            .retrieve()
            .bodyToMono(String.class)
            .then()
            .doOnSuccess(v -> System.out.println("✅ Supabase ping OK"))
            .doOnError(e -> System.err.println("⚠️ Supabase ping FAILED: " + e.getMessage()));
}

@Scheduled(cron = "0 0 */6 * * *", zone = "Europe/Istanbul")

public void keepAliveEvery6h() {
    pingSupabaseLight()
        .onErrorResume(e -> Mono.empty())
        .then(createKeepAliveNotification().onErrorResume(e -> Mono.empty()))
        .subscribe();
}
 // ✅ Tek kullanıcıya hedefli bildirim
   public Mono<Void> createNotificationFor(String recipientUsername, String message, Long contactId) {
    Map<String, Object> body = new HashMap<>();
    body.put("message", message);
    body.put("contact_id", contactId);
    body.put("recipient", recipientUsername);
    body.put("audience", "user");

    return webClient.post()
            .uri("/notifications")
            .header("Prefer", "return=minimal")
            .bodyValue(body)
            .retrieve()
            .bodyToMono(String.class)
            .then();
}


    // ✅ Birden fazla kullanıcıya hedefli bildirim (fan-out)
    public Mono<Void> createNotificationForMany(Collection<String> recipients, String message, Long contactId) {
        if (recipients == null || recipients.isEmpty()) return Mono.empty();

        // hepsi için ardışık insert
        return Mono.when(
                recipients.stream()
                        .map(u -> createNotificationFor(u, message, contactId))
                        .toList()
        );
    }


public Mono<Void> createNotification(String message, Long contactId) {
    Map<String, Object> payload = new HashMap<>();
    payload.put("message", message);
    payload.put("contact_id", contactId);
    payload.put("read", false);
     payload.put("type", "contact"); // 👈 eklendi

    return webClient.post()
            .uri("/notifications")
            .header("Prefer", "return=representation")
            .bodyValue(payload)
            .retrieve()
            .bodyToMono(String.class)
            .doOnSuccess(res -> System.out.println("✅ Bildirim Supabase’e kaydedildi: " + message))
            .doOnError(err -> System.err.println("❌ Bildirim kaydedilemedi: " + err.getMessage()))
            .then();
}


        public Flux<Map<String, Object>> getAllNotifications() {

            return webClient.get()
                    .uri("/notifications?order=created_at.desc")
                    .retrieve()
    .bodyToFlux(new ParameterizedTypeReference<Map<String, Object>>() {});
        }

    public Mono<Void> markAsRead(String id) {
        Map<String, Object> updateFields = new HashMap<>();
        updateFields.put("read", true);
        updateFields.put("read_at", OffsetDateTime.now().toString());

        return webClient.patch()
                .uri("/notifications?id=eq." + id)
                .header("Prefer", "return=representation")
                .bodyValue(updateFields)
                .retrieve()
                .bodyToMono(String.class)
                .then();
    }


        public Mono<Void> deleteOldNotifications() {
        String cutoffDate = OffsetDateTime.now().minusDays(7).toString();
        return webClient.delete()
                .uri(uriBuilder -> uriBuilder
                        .path("/notifications")
                        .queryParam("created_at", "lt." + cutoffDate)
                        .build())
                .retrieve()
                .bodyToMono(String.class)
                .then();
    }


  

    public Mono<Void> deleteNotification(String id) {
        return webClient.delete()
                .uri("/notifications?id=eq." + id)
                .retrieve()
                .bodyToMono(String.class)
                .then();
    }






    public byte[] generateNotificationsPdf(List<Map<String, Object>> notifications) {
        if (notifications == null || notifications.isEmpty()) {
            return null;
        }

        try (ByteArrayOutputStream out = new ByteArrayOutputStream();
            PDDocument document = new PDDocument()) {

            PDType0Font font = PDType0Font.load(document,
                    getClass().getResourceAsStream("/Roboto/static/Roboto-Regular.ttf"));

            float margin = 50;
            float yStart = PDRectangle.A4.getHeight() - margin;
            float y = yStart;

            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            PDPageContentStream stream = new PDPageContentStream(document, page);

            // Başlık
            stream.beginText();
            stream.setFont(font, 16);
            stream.newLineAtOffset(margin, y);
            stream.showText("DENİZ TEKNİK - BİLDİRİM RAPORU");
            stream.endText();
            y -= 40;

            int counter = 1;
            for (Map<String, Object> notif : notifications) {
                if (y < 120) { // sayfa doldu → yeni sayfa
                    stream.close();
                    page = new PDPage(PDRectangle.A4);
                    document.addPage(page);
                    stream = new PDPageContentStream(document, page);
                    y = yStart;
                }

                // Bildirimi yazdır
                y = writeNotification(stream, font, notif, counter, margin, y);
                counter++;
            }

            stream.close();
            document.save(out);
            return out.toByteArray();

        } catch (IOException e) {
            System.err.println("❌ PDF oluşturulamadı: " + e.getMessage());
            return null;
        }
    }


    private float writeNotification(PDPageContentStream stream, PDType0Font font,
                                    Map<String, Object> notif, int counter,
                                    float margin, float y) throws IOException {

        String msg = notif.getOrDefault("message", "-").toString();
        String dateRaw = notif.getOrDefault("created_at", "-").toString();
        String read = notif.getOrDefault("read", false).toString().equals("true") ? "EVET" : "HAYIR";

        // TR tarih formatı
        String formattedDate;
        try {
            OffsetDateTime odt = OffsetDateTime.parse(dateRaw);
            formattedDate = odt.format(
                    java.time.format.DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm")
                            .withLocale(java.util.Locale.forLanguageTag("tr-TR"))
            );
        } catch (Exception e) {
            formattedDate = dateRaw;
        }

        // Numara
        stream.beginText();
        stream.setFont(font, 12);
        stream.newLineAtOffset(margin, y);
        stream.showText(counter + ". Bildirim");
        stream.endText();
        y -= 20;

        // Mesaj
        stream.beginText();
        stream.setFont(font, 12);
        stream.newLineAtOffset(margin + 20, y);
        stream.showText("Mesaj: " + msg);
        stream.endText();
        y -= 20;

        // Tarih
        stream.beginText();
        stream.setFont(font, 12);
        stream.newLineAtOffset(margin + 20, y);
        stream.showText("Tarih: " + formattedDate);
        stream.endText();
        y -= 20;

        // Okundu bilgisi
        stream.beginText();
        stream.setFont(font, 12);
        stream.newLineAtOffset(margin + 20, y);
        stream.showText("Okundu: " + read);
        stream.endText();
        y -= 20;

        // Çizgi
        stream.beginText();
        stream.setFont(font, 10);
        stream.newLineAtOffset(margin, y);
        stream.showText("----------------------------------------");
        stream.endText();
        y -= 30;

        return y;
    }



   public Mono<Void> deleteNotificationAsAdmin(String id) {
  

                // Sonra Supabase’den sil
                return deleteNotification(id);
           
}


public Mono<Void> createDeleteNotification(String message, Long contactId) {
    Map<String, Object> payload = new HashMap<>();
    payload.put("message", message);
    payload.put("contact_id", contactId);
    payload.put("read", false);
      payload.put("type", "delete"); // 👈 eklendi

    return webClient.post()
            .uri("/notifications")
            .header("Prefer", "return=representation")
            .bodyValue(payload)
            .retrieve()
            .bodyToMono(String.class)
            .doOnSuccess(res -> System.out.println("🗑️ Silme bildirimi kaydedildi: " + message))
            .doOnError(err -> System.err.println("❌ Silme bildirimi kaydedilemedi: " + err.getMessage()))
            .then();
}
public Mono<Void> createSettingsNotification(String message) {
    Map<String, Object> payload = new HashMap<>();
    payload.put("message", message);
    payload.put("read", false);
 payload.put("type", "settings"); // 👈 eklendi

    return webClient.post()
            .uri("/notifications")
            .header("Prefer", "return=representation")
            .bodyValue(payload)
            .retrieve()
            .bodyToMono(String.class)
            .doOnSuccess(res -> System.out.println("✅ Settings bildirimi kaydedildi: " + message))
            .doOnError(err -> System.err.println("❌ Settings bildirimi kaydedilemedi: " + err.getMessage()))
            .then();
}
// NotificationService.java içine EKLE
public Mono<Void> createRegionNotification(String message) {
    Map<String, Object> payload = new HashMap<>();
    payload.put("message", message);
    payload.put("read", false);
    payload.put("type", "regions"); // 👈 regions tipi

    return webClient.post()
            .uri("/notifications")
            .header("Prefer", "return=representation")
            .bodyValue(payload)
            .retrieve()
            .bodyToMono(String.class)
            .doOnSuccess(res -> System.out.println("✅ Regions bildirimi kaydedildi: " + message))
            .doOnError(err -> System.err.println("❌ Regions bildirimi kaydedilemedi: " + err.getMessage()))
            .then();
}

public Mono<Void> createContentNotification(String message) {
    Map<String, Object> payload = new HashMap<>();
    payload.put("message", message);
    payload.put("read", false);
    payload.put("type", "site_content"); // 👈 özel tip

    return webClient.post()
            .uri("/notifications")
            .header("Prefer", "return=representation")
            .bodyValue(payload)
            .retrieve()
            .bodyToMono(String.class)
            .doOnSuccess(res -> System.out.println("✅ Content bildirimi kaydedildi: " + message))
            .doOnError(err -> System.err.println("❌ Content bildirimi kaydedilemedi: " + err.getMessage()))
            .then();
}
// === NotificationService.java ===
// Birden fazla kullanıcıya hedefli bildirim (recipient kolonu ile)
public Mono<Void> createNotificationForUsers(String message, Long recordId, List<String> usernames) {
    if (usernames == null || usernames.isEmpty()) {
        return Mono.empty();
    }

    // tekilleştir + boşları at
    java.util.Set<String> uniq = new java.util.LinkedHashSet<>();
    for (String u : usernames) {
        if (u != null && !u.isBlank()) uniq.add(u.trim());
    }
    if (uniq.isEmpty()) return Mono.empty();

    List<Map<String, Object>> rows = uniq.stream()
            .map(u -> {
                Map<String, Object> m = new HashMap<>();
                m.put("message", message);
                m.put("contact_id", recordId);
                m.put("recipient", u);
                return m;
            })
            .toList();

    return webClient.post()
            .uri("/notifications")
            .bodyValue(rows)
            .retrieve()
            .bodyToMono(String.class)
            .then();
}



// ...

public Flux<Map<String, Object>> getNotificationsForUser(String username, boolean isAdmin) {
    String uri;
    if (username == null || username.isBlank()) {
        // login yoksa sadece global (recipient IS NULL)
        uri = "/notifications?recipient=is.null&order=created_at.desc";
    } else if (isAdmin) {
        // Admin: sadece admin’e gelen + global
        // DİKKAT: admin’in görmemesi gereken (old/new owner’a giden) satırlar böylece gelmez.
        uri = "/notifications?or=(recipient.eq." + username + ",recipient.is.null)&order=created_at.desc";
    } else {
        // Normal kullanıcı: sadece kendi satırları
        uri = "/notifications?recipient=eq." + username + "&order=created_at.desc";
    }

    return webClient.get()
            .uri(uri)
            .retrieve()
            .bodyToFlux(new ParameterizedTypeReference<Map<String, Object>>() {});
}

public Mono<Integer> dispatchDailyReminders(java.time.LocalDate day) {
    Map<String, Object> payload = java.util.Map.of("p_run_date", day.toString());
    return webClient.post()
        .uri("/rpc/dispatch_daily")
        .bodyValue(payload)
        .retrieve()
        .bodyToMono(Integer.class)
        .doOnNext(cnt -> System.out.println("✅ dispatch_daily(" + day + ") inserted=" + cnt))
        .doOnError(e -> System.err.println("❌ dispatch_daily HATA: " + e.getMessage()));
}


// Her gün 04:00 TR'de tek atış
// @Scheduled(cron = "0 0 4 * * *", zone = "Europe/Istanbul")
// public void runDailyReminderJob() {
//     dispatchDailyReminders()
//         .onErrorResume(e -> Mono.empty())
//         .subscribe();
// }

// 🔧 TEST MODU: Her dakika dene, ama günde 1 kez çalıştır (çoğaltma koruması)

@Scheduled(cron = "0 0 * * * *", zone = "Europe/Istanbul") // her saat başı
public void runHourlyRemindersJob() {
    // Aynı gün içinde henüz dispatch edilmemişleri çalıştır; SP tarafı idempotent olmalı
    java.time.LocalDate today = java.time.LocalDate.now(TR_ZONE);
    dispatchDailyReminders(today)
        .doOnNext(cnt -> System.out.println("✅ dispatch_daily (hourly trigger) for " + today + " inserted=" + cnt))
        .onErrorResume(e -> {
            System.err.println("❌ dispatch_daily (hourly) error: " + e.getMessage());
            return reactor.core.publisher.Mono.empty();
        })
        .subscribe();
}



    }