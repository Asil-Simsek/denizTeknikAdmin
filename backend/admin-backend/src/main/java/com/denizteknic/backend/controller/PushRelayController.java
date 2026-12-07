package com.denizteknic.backend.controller;

import com.denizteknic.backend.service.NotificationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/push")
public class PushRelayController {

    private final NotificationService notificationService;

    @Value("${supabase.webhook.secret:}")
    private String webhookSecret;

    public PushRelayController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

@PostMapping("/db-webhook")
public ResponseEntity<?> onDbInsert(
        @RequestHeader(value = "X-Webhook-Secret", required = false) String secret,
        @RequestBody Map<String, Object> body
) {
    // Basit log
    System.out.println("[WEBHOOK] raw body = " + body);

    // Shared-secret kontrolü
    if (webhookSecret != null && !webhookSecret.isBlank()) {
        if (secret == null || !secret.equals(webhookSecret)) {
            System.out.println("[WEBHOOK] bad secret");
            return ResponseEntity.status(401).body("bad secret");
        }
    }

    // type / table
    String type  = String.valueOf(body.getOrDefault("type", ""));
    String table = String.valueOf(body.getOrDefault("table", ""));
    boolean isInsert = (type == null || type.isBlank()) || "INSERT".equalsIgnoreCase(type);

    @SuppressWarnings("unchecked")
    Map<String,Object> rec =
        (Map<String,Object>) (
            body.get("record") instanceof Map ? body.get("record") :
            body.get("new")    instanceof Map ? body.get("new")    :
            body.get("row")    instanceof Map ? body.get("row")    : null
        );

    if (!isInsert || rec == null) {
        System.out.println("[WEBHOOK] ignored (not insert or no record)");
        return ResponseEntity.ok("ignored");
    }

    String tableLower = table == null ? "" : table.toLowerCase();

    // =========================
    // 1) CONTACT_FORM INSERT
    // =========================
    if (tableLower.endsWith("contact_form") || (tableLower.isBlank() && rec.containsKey("name"))) {
        Object id     = rec.get("id");
        Object name   = rec.get("name");
        Object source = rec.get("source");
        boolean isUiOrigin = source != null && "ui".equalsIgnoreCase(String.valueOf(source));

        String title = "Yeni İletişim Kaydı";
        String text  = (name != null ? String.valueOf(name) : "Ziyaretçi") + " Eklendi";
        String url   = "/admin/contacts/" + (id == null ? "" : String.valueOf(id));

        System.out.println("[WEBHOOK][CONTACT] push -> " + text + " | " + url);

        Long contactIdLong = null;
        try {
            if (id instanceof Number n) contactIdLong = n.longValue();
            else if (id != null)        contactIdLong = Long.valueOf(String.valueOf(id));
        } catch (Exception ignore) {}

        // UI kökenli ise DB'ye ikinci notification yazma; push yine atılabilir.
        if (isUiOrigin) {
            System.out.println("[WEBHOOK][CONTACT] origin=ui -> skip DB notification");
            notificationService.sendWebPushToAdmin(title, text, url);
            return ResponseEntity.ok("ok (ui-origin)");
        }

        // Dış form (vb) → DB notification + push
        notificationService.createNotification(text, contactIdLong)
                .doOnError(e -> System.err.println("❌ notifications insert failed: " + e.getMessage()))
                .subscribe();

notificationService.sendWebPushToAdmin(title, text, url,true);
        return ResponseEntity.ok("ok");
    }

    // =========================
    // 2) REMINDERS INSERT
    // =========================
    if (tableLower.endsWith("reminders") || (tableLower.isBlank() && rec.containsKey("due_at"))) {
        Object contactId    = rec.get("contact_id");
        Object ownerUser    = rec.get("owner_username");
        Object note         = rec.get("note");
        Object dueAt        = rec.get("due_at"); // ISO string bekleniyor

        String owner = ownerUser == null ? "" : String.valueOf(ownerUser);

        // TR gösterimi
        String whenTr = "-";
        try {
            java.time.OffsetDateTime odt = java.time.OffsetDateTime.parse(String.valueOf(dueAt));
            java.time.ZonedDateTime ztr = odt.atZoneSameInstant(java.time.ZoneId.of("Europe/Istanbul"));
            whenTr = java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").format(ztr);
        } catch (Exception ignore) {}

        String title = "Takvim";
        String text  = (note == null || String.valueOf(note).isBlank() ? "Takip" : String.valueOf(note))
                       + " — " + whenTr;
        String url   = "/admin/contacts/" + (contactId == null ? "" : String.valueOf(contactId));

        System.out.println("[WEBHOOK][REMINDER] push -> " + text + " | " + url);

        Long contactIdLong = null;
        try {
            if (contactId instanceof Number n) contactIdLong = n.longValue();
            else if (contactId != null)        contactIdLong = Long.valueOf(String.valueOf(contactId));
        } catch (Exception ignore) {}

        // İsteğe bağlı: sahibine bir DB notification satırı
        notificationService.createNotificationFor(owner,
                "Takip oluşturuldu: " + (note == null ? "Takip" : String.valueOf(note)),
                contactIdLong)
            .doOnError(e -> System.err.println("❌ notifications insert failed: " + e.getMessage()))
            .subscribe();

        // Push: mevcutta admin’e. Kullanıcıya özel push metodunuz varsa burada onu çağırabilirsiniz.
        notificationService.sendWebPushToAdmin(title, text, url, true);
        return ResponseEntity.ok("ok");
    }

    // Diğer tablolar: ignore
    System.out.println("[WEBHOOK] ignored table=" + table);
    return ResponseEntity.ok("ignored");
}


    // Manuel test için (gerekirse)
    @PostMapping("/test")
    public ResponseEntity<?> manualTest(@RequestParam(defaultValue = "999") String id,
                                        @RequestParam(defaultValue = "Test") String name) {
        notificationService.sendWebPushToAdmin(
                "TEST",
                name + " test bildirimi",
                "/admin/contacts/" + id
        );
        return ResponseEntity.ok("sent");
    }
}
