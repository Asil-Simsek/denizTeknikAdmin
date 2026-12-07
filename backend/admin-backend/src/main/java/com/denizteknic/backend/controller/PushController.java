package com.denizteknic.backend.controller;

import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.UserService;
import com.denizteknic.backend.model.UserEntity;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.time.ZonedDateTime;


@RestController
@RequestMapping("/api/push")
public class PushController {

    private final JWTUtil jwt;
    private final UserService users;

    private static final String ALLOWED_ADMIN_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";

    public PushController(JWTUtil jwt, UserService users) {
        this.jwt = jwt;
        this.users = users;
    }

    @PostMapping("/subscribe")
    public ResponseEntity<?> subscribe(@RequestBody Map<String, String> b,
                                       @CookieValue(name = "token", required = false) String token) {
        if (token == null || !jwt.isTokenValid(token)) return ResponseEntity.status(401).body("login required");

        String role = jwt.getRole(token);
        String uid  = jwt.getUserId(token);

        if (!"admin".equals(role) || !ALLOWED_ADMIN_UUID.equals(uid)) {
            return ResponseEntity.status(403).body("only main admin can subscribe");
        }

        Optional<UserEntity> uOpt = users.findById(UUID.fromString(uid));
        if (uOpt.isEmpty()) return ResponseEntity.status(404).body("admin not found");

        UserEntity u = uOpt.get();
        u.setPushEndpoint(b.get("endpoint"));
        u.setPushP256dh(b.get("p256dh"));
        u.setPushAuth(b.get("auth"));
        users.save(u);

        return ResponseEntity.ok("subscription saved");
    }

    @PostMapping("/unsubscribe")
    public ResponseEntity<?> unsubscribe(@CookieValue(name = "token", required = false) String token) {
        if (token == null || !jwt.isTokenValid(token)) return ResponseEntity.status(401).body("login required");

        String role = jwt.getRole(token);
        String uid  = jwt.getUserId(token);

        if (!"admin".equals(role) || !ALLOWED_ADMIN_UUID.equals(uid)) {
            return ResponseEntity.status(403).body("only main admin");
        }

        Optional<UserEntity> uOpt = users.findById(UUID.fromString(uid));
        if (uOpt.isEmpty()) return ResponseEntity.status(404).body("admin not found");

        UserEntity u = uOpt.get();
        u.setPushEndpoint(null);
        u.setPushP256dh(null);
        u.setPushAuth(null);
        users.save(u);

        return ResponseEntity.ok("unsubscribed");
    }
@GetMapping("/pref")
public ResponseEntity<?> getPref(@CookieValue(name = "token", required = false) String token) {
    if (token == null || !jwt.isTokenValid(token)) return ResponseEntity.status(401).body("login required");
    String role = jwt.getRole(token);
    String uid  = jwt.getUserId(token);
    if (!"admin".equals(role) || !ALLOWED_ADMIN_UUID.equals(uid)) {
        return ResponseEntity.status(403).body("only main admin");
    }
    var uOpt = users.findById(UUID.fromString(uid));
    if (uOpt.isEmpty()) return ResponseEntity.status(404).body("admin not found");

    var u = uOpt.get();
String pref = u.getPushBgPref() == null ? "always" : u.getPushBgPref();

    // ⚠️ Map.of yerine HashMap kullan
    java.util.Map<String, Object> resp = new java.util.HashMap<>();
    resp.put("pref", pref);
    resp.put("nextAt", u.getPushBgNextAt() == null ? null : u.getPushBgNextAt().toString());
    return ResponseEntity.ok(resp);
}


@PatchMapping("/pref")
public ResponseEntity<?> setPref(@RequestBody Map<String, String> b,
                                 @CookieValue(name = "token", required = false) String token) {
    if (token == null || !jwt.isTokenValid(token)) return ResponseEntity.status(401).body("login required");
    String role = jwt.getRole(token);
    String uid  = jwt.getUserId(token);
    if (!"admin".equals(role) || !ALLOWED_ADMIN_UUID.equals(uid)) {
        return ResponseEntity.status(403).body("only main admin");
    }
    String pref = String.valueOf(b.getOrDefault("pref", "always")).toLowerCase();
    // normalize
   // if (!pref.matches(" pref = "always";
if (!pref.matches("^(off|always)$")) pref = "always";


    Optional<UserEntity> uOpt = users.findById(UUID.fromString(uid));
    if (uOpt.isEmpty()) return ResponseEntity.status(404).body("admin not found");
    UserEntity u = uOpt.get();
    u.setPushBgPref(pref);

    // tercih değişince, 'off' ise hemen kilitle; diğerlerinde hemen serbest bırak
// YENİ BLOK (EKLE):
if ("off".equals(pref)) {
    u.setPushBgNextAt(ZonedDateTime.now().plusYears(100)); // efektif kapalı
} else {
    // 'always' + digest modları (1h/3h/6h/24h): real-time throttling kullanmıyoruz.
    // nextAt'i temizle (kullanılmıyor), digest işi scheduler yapacak.
    u.setPushBgNextAt(null);
}

    users.save(u);
    return ResponseEntity.ok(Map.of("ok", true, "pref", pref));
}

}
