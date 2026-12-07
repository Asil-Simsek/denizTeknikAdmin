package com.denizteknic.backend.scheduler;

import com.denizteknic.backend.service.NotificationService;
import com.denizteknic.backend.service.UserService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.ZoneId;
import java.time.ZonedDateTime;

@Component
public class DigestPushScheduler {

    private final UserService userService;
    private final NotificationService notificationService;
    private final WebClient webClient;

    private static final String ADMIN_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";
    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");

    public DigestPushScheduler(UserService userService,
                               NotificationService notificationService,
                               WebClient webClient) {
        this.userService = userService;
        this.notificationService = notificationService;
        this.webClient = webClient;
    }

    // Her SAAT BAŞI (İstanbul TZ)
   // @Scheduled(cron = "0 0 * * * *", zone = "Europe/Istanbul")
@Scheduled(cron = "0 0/15 * * * *", zone = "Europe/Istanbul")
public void runTick() {
    System.out.println("[DIGEST] tick " + ZonedDateTime.now(TR));

    var uOpt = userService.findById(java.util.UUID.fromString(ADMIN_UUID));
    if (uOpt.isEmpty()) return;
    var admin = uOpt.get();

  String pref = admin.getPushBgPref() == null ? "" : admin.getPushBgPref().toLowerCase();
    if ("off".equals(pref)) return;
  

    // ⬇️ 'son 15 dk tam pencere' (00/15/30/45’e hizalı)
    ZonedDateTime now = ZonedDateTime.now(TR).withSecond(0).withNano(0);
    int flooredMin = (now.getMinute() / 15) * 15;
    ZonedDateTime end   = now.withMinute(flooredMin);
    ZonedDateTime start = end.minusMinutes(15);

    checkAndSend(start, end, "Son 15 dakikada");
}





// [PATCH-DIG-1] window etiketi (ör. "Son 15 dakikada") için 3. parametre eklendi
private void checkAndSend(ZonedDateTime from, ZonedDateTime to, String windowLabel) {
    long c = countBetweenViaSupabase(from, to);

    // gözlem için yardımcı log
    System.out.println("[DIGEST] window=" + from + " .. " + to + " count=" + c);

    if (c <= 0) return;

    var fmtTR = java.time.format.DateTimeFormatter.ofPattern("HH:mm").withZone(TR);
    String slot = fmtTR.format(from) + "–" + fmtTR.format(to) + " arası";

    String baseTitle = "Müşteri Özeti";
    String title = (windowLabel == null || windowLabel.isBlank())
            ? baseTitle
            : (baseTitle + " · " + windowLabel);

    String body  = (c > 5) ? (slot + " 5+ yeni müşteri eklendi")
                           : (slot + " " + c + " yeni müşteri eklendi");
    String url   = "/admin/contacts";

    // Digest → tercihi yok say, zorla gönder (off olan zaten runTick başında return ediyor)
   notificationService.sendWebPushToAdmin(title, body, url, /*force=*/true);
}


    // Supabase/PostgREST: COUNT için Content-Range kullan (Prefer: count=exact)
private long countBetweenViaSupabase(ZonedDateTime from, ZonedDateTime to) {
    String fromIso = from.toInstant().toString(); // ör: 2025-09-24T17:11:00.193Z
    String toIso   = to.toInstant().toString();

    try {
      return webClient.get()
    .uri(uri -> uri.path("/contact_form")
        .queryParam("select", "id")
        .queryParam("created_at", "gte." + fromIso)   // ⬅️ ALT SINIR
        .queryParam("created_at", "lt."  + toIso)     // ⬅️ ÜST SINIR (yarı açık aralık)
        .build())
    .header("Prefer", "count=exact")
    .header("Range-Unit", "items")
    .header("Range", "0-0")
    .exchangeToMono(resp -> {
        int sc = resp.statusCode().value();
        var cr = resp.headers().header("Content-Range");
        String cr0 = cr.isEmpty() ? null : cr.get(0);
        System.out.println("[DIGEST] status=" + sc + " content-range=" + cr0
            + " from=" + fromIso + " to=" + toIso);

        if (sc >= 400) {
            return resp.bodyToMono(String.class).defaultIfEmpty("")
                .map(body -> { System.err.println("[DIGEST] 4xx body: " + body); return 0L; });
        }

        long total = parseTotalFromContentRange(cr0);
        if (total > 0) return Mono.just(total);

        // Header yoksa body fallback
        return resp.bodyToMono(String.class).defaultIfEmpty("[]")
            .map(body -> {
                String t = body.trim();
                if ("[]".equals(t)) return 0L;
                return (t.startsWith("[{")) ? 1L : 0L;
            });
    })
    .block(java.time.Duration.ofSeconds(5));

    } catch (Exception e) {
        System.err.println("[DIGEST] count error: " + e.getMessage());
        return 0L;
    }
}



    // Content-Range: "0-0/123" → 123
    private long parseTotalFromContentRange(String contentRange) {
        if (contentRange == null) return 0L;
        int slash = contentRange.lastIndexOf('/');
        if (slash < 0) return 0L;
        try {
            return Long.parseLong(contentRange.substring(slash + 1).trim());
        } catch (NumberFormatException e) {
            return 0L;
        }
    }
}
