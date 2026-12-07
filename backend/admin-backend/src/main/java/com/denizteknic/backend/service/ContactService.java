package com.denizteknic.backend.service;

import com.denizteknic.backend.model.Contact;
import com.denizteknic.backend.model.UserEntity;

import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;
import java.util.List;

import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class ContactService {

    private final WebClient webClient;
    private final UserService userService;
private final DriveService driveService;

// 🔹 İçeride kullanılacak metod
private String getMonthlyFileName() {
    java.time.Month ay = java.time.LocalDate.now().getMonth();
    String ayAdi = switch (ay) {
        case JANUARY -> "Ocak";
        case FEBRUARY -> "Subat";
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
    return "Deniz-Teknik-Musteri-Verileri-" + ayAdi + ".json";
}

  // import ekle
private final NotificationService notificationService;

// constructor güncelle
public ContactService(WebClient webClient,
                      UserService userService,
                      DriveService driveService,
                      NotificationService notificationService) {
    this.webClient = webClient;
    this.userService = userService;
    this.driveService = driveService;
    this.notificationService = notificationService;
}



  public Flux<Contact> getAllContacts(String currentUsername) {
    // Kullanıcıyı/Politikayı çöz
    var opt = userService.findByUsername(currentUsername);
    if (opt.isEmpty()) {
        // kimlik yoksa hiçbir şey verme
        return Flux.empty();
    }
    var me = opt.get();

    // Root admin → tamamını getir
    if (userService.isRootAdmin(me)) {
        return webClient.get()
                .uri("/contact_form")
                .retrieve()
                .bodyToFlux(Contact.class);
    }

    var mode = userService.getCustomerPolicyMode(currentUsername);
    switch (mode) {
        case GLOBAL -> {
            return webClient.get()
                    .uri("/contact_form")
                    .retrieve()
                    .bodyToFlux(Contact.class);
        }
        case LEADER -> {
            // Alt ağaç kullanıcı adları
            java.util.List<String> allowed = userService.getUsernamesInTeamSubtree(me);
            if (allowed.isEmpty()) return Flux.empty();

            // Supabase in.(...) filtresi
            // in.(a,b,c) → virgül ile username’ler; özel karakter için basit kaçınma:
            String inList = "(" + allowed.stream()
                    .map(s -> s.replace(",", "\\,"))
                    .collect(java.util.stream.Collectors.joining(",")) + ")";

            String path = "/contact_form?source=in." + inList;
            return webClient.get()
                    .uri(path)
                    .retrieve()
                    .bodyToFlux(Contact.class);
        }
      case SELF -> {
    java.util.Optional<UserEntity> meOpt2 = userService.findByUsername(currentUsername);
    String u = java.net.URLEncoder.encode(currentUsername, java.nio.charset.StandardCharsets.UTF_8);
    String or = "or=(source.eq." + u + ")";

    if (meOpt2.isPresent() && meOpt2.get().getId() != null) {
        // UUID'yi de kat
        or = "or=(source.eq." + u + ",source.eq." + meOpt2.get().getId() + ")";
    }

    String path = "/contact_form?" + or;
    return webClient.get().uri(path).retrieve().bodyToFlux(Contact.class);
}

        case NONE -> {
            return Flux.empty();
        }
        default -> {
            return Flux.empty();
        }
    }
}





    // ContactService.java
private String normalizeSourceToUsername(Object raw) {
    if (raw == null) return null;
    String s = String.valueOf(raw).trim();
    if (s.isBlank()) return null;

    // UUID geldiyse username'e çevir
    try {
        UUID.fromString(s);
        return userService.findByUuid(s)
                .map(UserEntity::getUsername)
                .orElse(s); // eşleşme yoksa geleni bırak (ama bu çok nadir)
    } catch (IllegalArgumentException ignore) {
        // UUID değil → zaten username
        return s;
    }
}

public Mono<Contact> updateContact(Long id, Map<String, Object> updates, String currentUser) {
    // 1️⃣ Önce eski veriyi çek
// 2️⃣ Supabase’de update yapmadan HEMEN ÖNCE:
if (updates.containsKey("source")) {
    String normalized = normalizeSourceToUsername(updates.get("source"));
    if (normalized != null) {
        updates.put("source", normalized);
    } else {
        updates.remove("source"); // boş/geçersizse alanı patch’ten çıkar
    }
}


    
    return webClient.get()
            .uri("/contact_form?id=eq." + id)
            .retrieve()
            .bodyToFlux(Contact.class)
            .next()
            .flatMap(existing -> {
                // ✅ Eski veriyi JSON’a logla (before)
                
// 🔐 ATAMA GUARD — politika bazlı yetkilendirme
var meOpt = userService.findByUsername(currentUser);
if (meOpt.isEmpty()) return Mono.error(new RuntimeException("Yetki yok"));
var me = meOpt.get();

boolean isRoot = userService.isRootAdmin(me);
var mode = userService.getCustomerPolicyMode(currentUser);

// Güncellenecek kayıt için mevcut kaynak (sahip)
String existingOwner = existing.getSource() == null ? null : existing.getSource().trim();

// Hedef (updates ile değiştirilmeye çalışılan) — normalize edilmiş olabilir
String targetOwner = null;
if (updates.containsKey("source")) {
    targetOwner = normalizeSourceToUsername(updates.get("source"));
}

// Root admin ise kontrol etme
if (!isRoot) {
    // SELF → sadece KENDİ kaydını görebilir; atama:
    // - ya hiç değiştirme
    // - ya sadece KENDİSİNE ata (başkasına devretme yok)
    if (mode == UserService.CustomerPolicyMode.SELF) {
        // Görme: BE zaten filtreledi. Burada sadece atamayı kısıtla.
        if (targetOwner != null && !currentUser.equalsIgnoreCase(targetOwner)) {
            return Mono.error(new RuntimeException("SELF modda sadece kendinize atama yapabilirsiniz."));
        }
        // Kayıt başka birine aitse değiştirmesine izin verme (görmemesi lazım zaten)
        if (existingOwner != null && !currentUser.equalsIgnoreCase(existingOwner)) {
            return Mono.error(new RuntimeException("SELF modda başkalarına ait kaydı güncelleyemezsiniz."));
        }
    }

    // LEADER → hem KAYNAK hem HEDEF, liderin alt ağacında olmalı
    if (mode == UserService.CustomerPolicyMode.LEADER) {
        java.util.Set<String> subtree = new java.util.HashSet<>(userService.getUsernamesInTeamSubtree(me));
        // eğer kayıt sahibi alt ağaçta değilse (görmemeli zaten) güncelleyemez
        if (existingOwner != null && !subtree.contains(existingOwner)) {
            return Mono.error(new RuntimeException("LEADER modda sadece alt ağacınızdaki kayıtlarda değişiklik yapabilirsiniz."));
        }
        // hedef belirlenmişse, hedef de alt ağaçta olmalı
        if (targetOwner != null && !subtree.contains(targetOwner)) {
            return Mono.error(new RuntimeException("LEADER modda sadece alt ağacınızdaki kullanıcılara atama yapabilirsiniz."));
        }
    }

    // NONE → hiçbir işlem yok
    if (mode == UserService.CustomerPolicyMode.NONE) {
        return Mono.error(new RuntimeException("NONE modda güncelleme yetkiniz yok."));
    }
}

                // 2️⃣ Supabase’de update yap
                return webClient.patch()
                        .uri(uriBuilder -> uriBuilder.path("/contact_form")
                                .queryParam("id", "eq." + id).build())
                        .header("Prefer", "return=representation")
                        .bodyValue(updates)
                        .retrieve()
                        .bodyToFlux(Contact.class)
                        .next()
                        .flatMap(updated -> {
                            // 🔍 değişiklikleri hesapla
               // 🔍 değişiklikleri hesapla
Map<String, Map<String, Object>> diffs = new HashMap<>();
updates.forEach((k, val) -> {
    // ❌ read alanını loglama
    if ("read".equals(k)) {
        return;
    }

    Object oldVal = null;
    try {
        var field = Contact.class.getDeclaredField(k);
        field.setAccessible(true);
        oldVal = field.get(existing);
    } catch (Exception ignored) {}

    boolean changed = false;

    if ("price".equals(k)) {
        try {
            Double oldNum = oldVal == null ? null : Double.valueOf(oldVal.toString());
            Double newNum = val == null ? null : Double.valueOf(val.toString());

            if ((oldNum == null && newNum != null) || (oldNum != null && !oldNum.equals(newNum))) {
                changed = true;
            }
        } catch (NumberFormatException e) {
            changed = true; // parse edilemezse değişmiş kabul et
        }
    } else {
        if ((oldVal == null && val != null) || (oldVal != null && !oldVal.equals(val))) {
            changed = true;
        }
    }

    if (changed) {
        Map<String, Object> change = new HashMap<>();
        change.put("old", oldVal);
        change.put("new", val);
        diffs.put(k, change);
    }
});


// ❗ Eğer değişiklik yoksa loglama ve bildirim yapma
if (diffs.isEmpty()) {
    System.out.println("⚠️ Güncelleme denendi ama hiçbir değişiklik yok. Log atlanıyor. recordId=" + id);
    return Mono.just(existing);
}
// ✅ Değişiklik varsa önce eski kaydı logla



                            // 🔔 Bildirim mesajını hazırla
                            StringBuilder msg = new StringBuilder(updated.getName() + " güncellendi.");

                            // Kolon sırası
                            List<String> columnOrder = List.of(
                                    "name", "phone", "email", "province", "district", "model", "price", "sold", "contact_notes"
                            );

                            // Türkçe etiketler
                            Map<String, String> labels = Map.of(
                                    "name", "İsim",
                                    "phone", "Telefon",
                                    "email", "Email",
                                    "province", "İl",
                                    "district", "İlçe",
                                    "model", "Model",
                                    "price", "Fiyat",
                                    "sold", "Satış",
                                    "contact_notes", "Müşteri Notu"
                            );

                            // Sıralı ve sadece değişen kolonları yaz
                            for (String col : columnOrder) {
                                if (diffs.containsKey(col)) {
                                    Map<String, Object> change = diffs.get(col);
                                    Object oldVal = change.get("old");
                                    Object newVal = change.get("new");
// 📝 Eğer contact_notes ise sadece özel mesaj
        if ("contact_notes".equals(col)) {
            msg.append(" Müşteri notu güncellendi.");
        } else {
            msg.append(" ")
               .append(labels.getOrDefault(col, col))
               .append(": ")
               .append(oldVal)
               .append(" → ")
               .append(newVal)
               .append(";");
        } 
                                }
                            }

                            String notifMsg = msg.toString();
// contact_notes için özel durum: {"type":"reminder"...} içeriyorsa genel bildirim üretme
if (diffs.containsKey("contact_notes")) {
    try {
        Object nv = diffs.get("contact_notes").get("new");
        String nvStr = nv != null ? nv.toString() : "";
        // kaba kontrol: "type" ve "reminder" birlikte geçiyorsa susturalım
        if (nvStr.contains("\"type\"") && nvStr.toLowerCase().contains("reminder")) {
            // genel notif bastır
            return Mono.just(updated);
        }
    } catch (Exception ignore) {}
}

                            // ✅ JSON loga yaz
                        // ✅ Yeni format: tek parent "update" logu (actor + before + after)
userService.findByUsername(currentUser).ifPresent(user -> {
    Map<String, Object> actor = new HashMap<>();
    actor.put("username", user.getUsername());
    actor.put("role", user.getRole());
    actor.put("isActive", user.isActive());
    actor.put("permissions", user.getPermissions());
    actor.put("logTime", java.time.ZonedDateTime.now());

    Map<String, Object> updateLog = new HashMap<>();
    updateLog.put("action", "update");
    updateLog.put("table", "contact_form");
    updateLog.put("recordId", id);
    updateLog.put("actor", actor);
    updateLog.put("before", existing); // 👈 güncelleme öncesi
    updateLog.put("after", updated);   // 👈 güncelleme sonrası

    try {
        driveService.appendContactForm(updateLog, getMonthlyFileName());
    } catch (Exception e) {
        System.err.println("⚠️ JSON append hatası (update): " + e.getMessage());
    }
});


                            // ✅ Bildirimi Supabase'e kaydet
                           // 🔔 KİŞİYE ÖZEL BİLDİRİM MANTIĞI
// source değişmiş mi?
boolean sourceChanged = diffs.containsKey("source");

if (sourceChanged) {
    Map<String, Object> change = diffs.get("source");
    String oldOwnerUsername = resolveUsernameFlexible(change.get("old"));
    String newOwnerUsername = resolveUsernameFlexible(change.get("new"));

    // Aynı kullanıcıya atanmışsa genel notif’e düş (spam olmasın)
    if (Objects.equals(oldOwnerUsername, newOwnerUsername)) {
        return notificationService.createNotification(notifMsg, id)
                .thenReturn(updated);
    }

    // İsimler
    String oldOwnerDisplay = resolveDisplayNameByUsername(oldOwnerUsername);
    String newOwnerDisplay = resolveDisplayNameByUsername(newOwnerUsername);
    String customerName = updated.getName() != null ? updated.getName() : "-";

    // Mesajlar
    String msgOldOwner = customerName + " müşterisi sizden başka kullanıcıya atandı.";
    String msgNewOwner = customerName + " müşterisi size atandı.";
    String msgAdmin    = customerName + " müşterisi " + oldOwnerDisplay + " → " + newOwnerDisplay + " atandı.";

    // Alıcı kümeleri
    java.util.Set<String> adminSet = new java.util.HashSet<>(userService.getAdminUsernames());
    java.util.Set<String> oldSet   = new java.util.HashSet<>();
    java.util.Set<String> newSet   = new java.util.HashSet<>();

    if (oldOwnerUsername != null && !oldOwnerUsername.isBlank()) oldSet.add(oldOwnerUsername);
    if (newOwnerUsername != null && !newOwnerUsername.isBlank()) newSet.add(newOwnerUsername);

    // ÇAKIŞMALARI ENGELLE:
    // Admin sadece admin mesajını almalı → admin kümesinden eski/yeni sahipleri çıkar
    adminSet.removeAll(oldSet);
    adminSet.removeAll(newSet);

    // Eski sahip yeni sahip ile aynıysa yukarıdaki "equals" durumunda zaten erken döndük.
    // (buraya geldiysek farklı kişiler.)

    // Boş olmayanlara gönder
    java.util.List<Mono<Void>> sends = new java.util.ArrayList<>();
    if (!adminSet.isEmpty()) {
        sends.add(notificationService.createNotificationForUsers(msgAdmin, id, new java.util.ArrayList<>(adminSet)));
    }
    if (!oldSet.isEmpty()) {
        sends.add(notificationService.createNotificationForUsers(msgOldOwner, id, new java.util.ArrayList<>(oldSet)));
    }
    if (!newSet.isEmpty()) {
        sends.add(notificationService.createNotificationForUsers(msgNewOwner, id, new java.util.ArrayList<>(newSet)));
    }

    if (sends.isEmpty()) {
        // Güvenlik: hiç alıcı yoksa genel bir log/mesaj at
        return notificationService.createNotification(notifMsg, id).thenReturn(updated);
    }

    return Mono.when(sends).thenReturn(updated);
}

// ⬇ source DEĞİŞMEDİYSE eski genel davranış
return notificationService.createNotification(notifMsg, id)
        .thenReturn(updated);                       });
            });
}




public Mono<Contact> getContactById(Long id) {
    return webClient.get()
            .uri("/contact_form?id=eq." + id)
            .retrieve()
            .bodyToFlux(Contact.class)
            .next();
}



public Mono<Contact> deleteContact(Long id, String currentUser) {
    return webClient.get()
            .uri("/contact_form?id=eq." + id)
            .retrieve()
            .bodyToFlux(Contact.class)
            .next()
            .flatMap(existing -> {
                // ✅ Önce bildirim: silinme tamamlandı mesajı
                String notifMsg = existing.getName() + " silindi.";
                return notificationService.createDeleteNotification(notifMsg, id)
                        .then(Mono.defer(() -> {
                            // ✅ JSON log
                   userService.findByUsername(currentUser).ifPresent(user -> {
    Map<String, Object> actor = new HashMap<>();
    actor.put("username", user.getUsername());
    actor.put("role", user.getRole());
    actor.put("isActive", user.isActive());
    actor.put("permissions", user.getPermissions());
    actor.put("logTime", java.time.ZonedDateTime.now());

    Map<String, Object> deleteLog = new HashMap<>();
    deleteLog.put("action", "delete");
    deleteLog.put("table", "contact_form");
    deleteLog.put("recordId", id);
    deleteLog.put("actor", actor);
    deleteLog.put("deleted", existing); // 👈 silinmeden hemen önceki tüm bilgiler

    try {
        driveService.appendContactForm(deleteLog, getMonthlyFileName());
    } catch (Exception e) {
        System.err.println("⚠️ JSON append hatası (delete): " + e.getMessage());
    }
});


                            // ✅ Sonra gerçekten Supabase’den sil
                            return webClient.delete()
                                    .uri(uriBuilder -> uriBuilder
                                            .path("/contact_form")
                                            .queryParam("id", "eq." + id)
                                            .build())
                                    .header("Prefer", "return=representation")
                                    .retrieve()
                                    .bodyToFlux(Contact.class)
                                    .next();
                        }));
            });
}







public Mono<Contact> createContact(Contact contact, String currentUser) {
    // id alanını Supabase'e göndermemek için map kullan
    Map<String, Object> map = new HashMap<>();
    map.put("name", contact.getName());
    map.put("email", contact.getEmail());
    map.put("phone", contact.getPhone());
    map.put("province", contact.getProvince());
    map.put("district", contact.getDistrict());
    map.put("msg", contact.getMsg());
    map.put("price", contact.getPrice());
    map.put("sold", contact.getSold());
    map.put("type", contact.getType());
    map.put("model", contact.getModel());
   
// Eğer FE body’de contact.getSource() geldiyse onu, yoksa currentUser’ı kullan
String incoming = contact.getSource(); // Contact modelinde yoksa güvenle null olur
String candidate = (incoming != null && !incoming.isBlank()) ? incoming
                 : (currentUser != null && !currentUser.isBlank()) ? currentUser
                 : "form";
map.put("source", normalizeSourceToUsername(candidate));

    map.put("contact_notes", contact.getContact_notes());

    System.out.println("📤 Supabase'e gönderilen (id'siz): " + map);
// 🔐 CREATE GUARD — ilk atama
var meOpt = userService.findByUsername(currentUser);
if (meOpt.isPresent() && !userService.isRootAdmin(meOpt.get())) {
    var mode = userService.getCustomerPolicyMode(currentUser);
    String target = (String) map.get("source"); // normalize edilmiş username
    if (mode == UserService.CustomerPolicyMode.SELF) {
        // SELF: sadece kendi üstünüze kayıt açın
        if (target != null && !currentUser.equalsIgnoreCase(target)) {
            return Mono.error(new RuntimeException("SELF modda yeni müşteri sadece kendinize atanabilir."));
        }
        map.put("source", currentUser);
    } else if (mode == UserService.CustomerPolicyMode.LEADER) {
        // LEADER: sadece alt ağaçtaki bir kullanıcıya açılabilir
        java.util.Set<String> subtree = new java.util.HashSet<>(userService.getUsernamesInTeamSubtree(meOpt.get()));
        if (target != null && !subtree.contains(target)) {
            return Mono.error(new RuntimeException("LEADER modda sadece alt ağacınızdaki kullanıcılara müşteri açabilirsiniz."));
        }
        // hedef boşsa (örn. form) → liderin kendisine yaz
        if (target == null || target.isBlank()) {
            map.put("source", currentUser);
        }
    } else if (mode == UserService.CustomerPolicyMode.NONE) {
        return Mono.error(new RuntimeException("NONE modda müşteri oluşturma yetkiniz yok."));
    }
}
// root admin → serbest

    return webClient.post()
            .uri("/contact_form")
            .header("Prefer", "return=representation")
            .bodyValue(map)
            .retrieve()
            .onStatus(status -> status.isError(), clientResponse ->
                    clientResponse.bodyToMono(String.class)
                            .flatMap(body -> {
                                System.err.println("❌ Supabase HTTP HATASI: " + clientResponse.statusCode());
                                System.err.println("❌ Hata body: " + body);
                                return Mono.error(new RuntimeException("Supabase hatası: " + body));
                            })
            )
            .bodyToFlux(Contact.class)
            .next()
            .flatMap(created -> {
                // ✅ JSON’a insert logu yaz
               // ✅ JSON’a insert logu yaz (tek parent: { action, table, recordId, actor{}, customer{} })
userService.findByUsername(currentUser).ifPresent(user -> {
    Map<String, Object> actor = new HashMap<>();
    actor.put("username", user.getUsername());
    actor.put("role", user.getRole());
    actor.put("isActive", user.isActive());
    actor.put("permissions", user.getPermissions());
    actor.put("logTime", java.time.ZonedDateTime.now()); // 👈 actor içine logTime

    Map<String, Object> insertLog = new HashMap<>();
    insertLog.put("action", "insert");
    insertLog.put("table", "contact_form");
    insertLog.put("recordId", created.getId());
    insertLog.put("actor", actor);
    insertLog.put("customer", created); // 👈 eklenen müşteri tüm alanları

    try {
        driveService.appendContactForm(insertLog, getMonthlyFileName());
    } catch (Exception e) {
        System.err.println("⚠️ JSON append hatası (insert): " + e.getMessage());
    }
});


                // ✅ Bildirim: eklendi
     // ✅ Bildirim: eklendi (UI listesine düşsün)
return notificationService.createNotification(created.getName() + " eklendi.", created.getId())
    .thenReturn(created);


            });
}

private String resolveUsernameFlexible(Object sourceVal) {
    if (sourceVal == null) return null;
    String raw = String.valueOf(sourceVal).trim();
    if (raw.isBlank()) return null;

    // UUID gibi görünüyorsa UUID’den çöz
    try {
        UUID.fromString(raw);
        return userService.findByUuid(raw)
                .map(UserEntity::getUsername)
                .orElse(raw); // bulunamazsa olduğu gibi bırak
    } catch (IllegalArgumentException ex) {
        // UUID değil → zaten username
        return raw;
    }
}

/** Ekranda gösterilecek ad: name varsa name, yoksa username */
private String resolveDisplayNameByUsername(String username) {
    if (username == null || username.isBlank()) return "-";
    return userService.findByUsername(username)
            .map(u -> {
                String name = u.getUsername();
                return (name != null && !name.isBlank()) ? name : u.getUsername();
            })
            .orElse(username);
}
}