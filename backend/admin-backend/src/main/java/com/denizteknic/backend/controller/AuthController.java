package com.denizteknic.backend.controller;

import com.denizteknic.backend.model.UserEntity;
import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.IpdataService;
import com.denizteknic.backend.service.RecaptchaService;
import com.denizteknic.backend.service.UserService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import reactor.core.publisher.Mono;
import org.springframework.beans.factory.annotation.Value;

import java.time.ZonedDateTime;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.server.reactive.ServerHttpRequest;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    @Value("${app.cookie.secure}")
    private boolean cookieSecure;

    @Value("${app.cookie.same-site}")
    private String cookieSameSite;

    private final UserService userService;
    private final JWTUtil jwtUtil;
    private final PasswordEncoder passwordEncoder;
    private final RecaptchaService recaptchaService;
    private final IpdataService ipdataService;

    private static final String ALLOWED_ADMIN_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";

    public AuthController(UserService userService,
                          JWTUtil jwtUtil,
                          PasswordEncoder passwordEncoder,
                          RecaptchaService recaptchaService,
                          IpdataService ipdataService) {
        this.userService = userService;
        this.jwtUtil = jwtUtil;
        this.passwordEncoder = passwordEncoder;
        this.recaptchaService = recaptchaService;
        this.ipdataService = ipdataService;
    }

    @PostMapping("/login")
    public Mono<ResponseEntity<?>> login(@RequestBody Map<String, String> body,
                                         ServerHttpRequest request) {

        String recaptchaToken = body.get("recaptchaToken");
        final String captchaIp = userService.resolveClientIp(extractClientIp(request));

        return recaptchaService.verify(recaptchaToken, captchaIp).flatMap(recaptchaOk -> {
            if (!recaptchaOk) {
                return Mono.just(ResponseEntity
                        .status(HttpStatus.BAD_REQUEST)
                        .body("reCAPTCHA doğrulaması başarısız"));
            }

            String username = body.get("username");
            String password = body.get("password");

            Optional<UserEntity> userOpt = userService.findByUsername(username);
            if (userOpt.isEmpty()) {
                return Mono.just(ResponseEntity.status(401).body("Hatalı giriş"));
            }

            UserEntity user = userOpt.get();
            if (!user.isActive()) {
                return Mono.just(ResponseEntity.status(403).body("Hesap devre dışı"));
            }

            if (!userService.checkPassword(password, user.getPasswordHash())) {
                return Mono.just(ResponseEntity.status(401).body("Parola hatalı"));
            }

            boolean isTrusted = "true".equals(body.get("trusted"));
            boolean rememberMe = Boolean.parseBoolean(body.getOrDefault("rememberMe", "false"));
            long maxAge = rememberMe ? Duration.ofDays(30).getSeconds() : Duration.ofDays(1).getSeconds();

            if (user.getEmail() != null && !isTrusted) {
                userService.generateAndSend2FACode(user);
                return Mono.just(ResponseEntity
                        .status(202)
                        .header("X-REMEMBER-ME", String.valueOf(rememberMe))
                        .body("2FA kodu gönderildi"));
            }

            String clientIp = userService.resolveClientIp(extractClientIp(request));

            return ipdataService.isIpBlocked(clientIp).flatMap(blocked -> {
                if (blocked && !("admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID))) {
                    return Mono.just(ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body("VPN/Proxy/Tor ile giriş yasak"));
                }
                if (blocked && "admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID)
 &&
                        !user.getId().toString().equals(ALLOWED_ADMIN_UUID)) {
                    return Mono.just(ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body("Yetkisiz admin VPN erişimi"));
                }

               String jwt = jwtUtil.generateToken(
        user.getUsername(),
        user.getId().toString(),
        user.getRole(),
        maxAge * 1000
);


                ResponseCookie cookie = ResponseCookie.from("token", jwt)
                        .httpOnly(true)
                        .secure(cookieSecure)
                        .sameSite(cookieSameSite)
                        .path("/")
                        .maxAge(maxAge)
                        .build();

                ResponseCookie trustedCookie = ResponseCookie.from("trusted", "true")
                        .httpOnly(false)
                        .secure(cookieSecure)
                        .sameSite(cookieSameSite)
                        .path("/")
                        .maxAge(maxAge)
                        .build();

                String deviceName = body.get("deviceName");
                if (deviceName != null && !deviceName.isBlank()) {
                    user.setDeviceName(deviceName);
                }

                String latStr = body.get("lat");
                String lonStr = body.get("lon");

                if (latStr == null || lonStr == null) {
                    return Mono.just(ResponseEntity.status(206)
                            .header("X-LOGIN-NEXT", "GPS_REQUIRED")
                            .body("GPS_REQUIRED"));
                }

                String location = userService.getLocationFromGps(latStr, lonStr);
                if (location == null || location.isBlank()) {
                    return Mono.just(ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body("Konum doğrulanamadı"));
                }

                user.setLastIp(clientIp);
                user.setLocation(location);
                user.setLastOnline(ZonedDateTime.now());
                user.setLastOffline(null);
                userService.save(user);

                return Mono.just(ResponseEntity.ok()
                        .header(HttpHeaders.SET_COOKIE, cookie.toString())
                        .header(HttpHeaders.SET_COOKIE, trustedCookie.toString())
                        .body("Giriş başarılı"));
            });
        });
    }

    @PostMapping("/verify-code")
    public Mono<ResponseEntity<?>> verifyCode(@RequestBody Map<String, String> body,
                                              ServerHttpRequest request) {

        boolean rememberMe = Boolean.parseBoolean(body.getOrDefault("rememberMe", "false"));
        long maxAge = rememberMe ? Duration.ofDays(30).getSeconds() : Duration.ofDays(1).getSeconds();

        String username = body.get("username");
        String rawCode = body.get("code");

        Optional<UserEntity> userOpt = userService.findByUsername(username);
        if (userOpt.isEmpty()) {
            return Mono.just(ResponseEntity.status(401).body("Kullanıcı bulunamadı"));
        }

        UserEntity user = userOpt.get();
        String hashedCode = user.getTwoFACode();
        ZonedDateTime expiry = user.getTwoFAExpiry();

        boolean ok = hashedCode != null
                && passwordEncoder.matches(rawCode, hashedCode)
                && ZonedDateTime.now().isBefore(expiry);

        if (!ok) {
            return Mono.just(ResponseEntity.status(401).body("Kod hatalı veya süresi doldu"));
        }

        String clientIp = userService.resolveClientIp(extractClientIp(request));

        return ipdataService.isIpBlocked(clientIp).flatMap(blocked -> {
            if (blocked && !("admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID))) {
                return Mono.just(ResponseEntity.status(HttpStatus.FORBIDDEN).body("VPN/Proxy/Tor ile giriş yasak"));
            }
            if (blocked && "admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID)
 &&
                    !user.getId().toString().equals(ALLOWED_ADMIN_UUID)) {
                return Mono.just(ResponseEntity.status(HttpStatus.FORBIDDEN).body("Yetkisiz admin VPN erişimi"));
            }

            String deviceName = body.get("deviceName");
            if (deviceName != null && !deviceName.isBlank()) {
                user.setDeviceName(deviceName);
            }

            String latStr = body.get("lat");
            String lonStr = body.get("lon");
            String location = null;
            if (latStr != null && lonStr != null) {
                location = userService.getLocationFromGps(latStr, lonStr);
            }
            if (location == null || location.isBlank()) {
                location = userService.getLocationFromIp(clientIp);
            }

            user.setLastIp(clientIp);
            user.setLocation(location);
            user.setLastOnline(ZonedDateTime.now());
            user.setLastOffline(null);
            userService.save(user);

String jwt = jwtUtil.generateToken(
        user.getUsername(),
        user.getId().toString(),
        user.getRole(),
        maxAge * 1000
);

            ResponseCookie cookie = ResponseCookie.from("token", jwt)
                    .httpOnly(true)
                    .secure(cookieSecure)
                    .sameSite(cookieSameSite)
                    .path("/")
                    .maxAge(maxAge)
                    .build();

            ResponseCookie trustedCookie = ResponseCookie.from("trusted", "true")
                    .httpOnly(false)
                    .secure(cookieSecure)
                    .sameSite(cookieSameSite)
                    .path("/")
                    .maxAge(maxAge)
                    .build();

            return Mono.just(ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, cookie.toString())
                    .header(HttpHeaders.SET_COOKIE, trustedCookie.toString())
                    .body("Giriş başarılı"));
        });
    }

    @PostMapping("/register")
    public Mono<ResponseEntity<?>> register(@RequestBody Map<String, String> b) {
        String username = b.get("username"), email = b.get("email"), pw = b.get("password"), q = b.get("securityQuestion"), a = b.get("securityAnswer");
        if (username == null || pw == null)
            return Mono.just(ResponseEntity.badRequest().body("Username ve password gerekli"));
            if (!userService.isPasswordStrong(pw)) {
    return Mono.just(ResponseEntity.badRequest()
        .body("Parola en az 8, 1 büyük harf, 1 sayı ve 1 özel karakter içermeli"));
}

        if (userService.findByUsername(username).isPresent() || (email != null && userService.findByEmail(email).isPresent()))
            return Mono.just(ResponseEntity.status(HttpStatus.CONFLICT).body("Kullanıcı zaten var"));
        UserEntity u = new UserEntity();
        u.setUsername(username);
        u.setEmail(email);
        u.setActive(true);
        u.setSecurityQuestion(q);
        if (a != null) u.setSecurityAnswerHash(passwordEncoder.encode(a));
        userService.createUser(u, pw, "self-register");

        return Mono.just(ResponseEntity.status(201).body("Kayıt başarılı"));
    }

    @PostMapping("/password-reset/request")
    public Mono<ResponseEntity<?>> requestPwReset(@RequestBody Map<String, String> b) {
        String username = b.get("username");
        String email = b.get("email");

        if (username == null || email == null) {
            return Mono.just(ResponseEntity
                    .badRequest()
                    .body("Kullanıcı adı ve e-posta gerekli"));
        }

        var userOpt = userService.findByUsername(username);
        if (userOpt.isEmpty() || !email.equalsIgnoreCase(userOpt.get().getEmail())) {
            return Mono.just(ResponseEntity.ok(Map.of("message", "Kod gönderildi")));
        }

        var user = userOpt.get();
userService.generateAndSendPasswordResetCode(user); 

        return Mono.just(ResponseEntity.ok(Map.of(
                "message", "Kod gönderildi",
                "question", user.getSecurityQuestion()
        )));
    }

    @PostMapping("/password-reset/verify")
    public Mono<ResponseEntity<?>> verifyPwReset(@RequestBody Map<String, String> b) {
        String email = b.get("email"), code = b.get("code"), ans = b.get("answer");
        if (email == null || code == null) {
            return Mono.just(ResponseEntity.badRequest().body("Email ve kod gerekli"));
        }

        var uOpt = userService.findByEmail(email);
        if (uOpt.isEmpty()) {
            return Mono.just(ResponseEntity.status(401).body("Kod geçersiz"));
        }

        var user = uOpt.get();
        boolean valid = userService.verifyPasswordReset(user, code, ans);

        if (!valid) {
            String msg = (user.getSecurityQuestion() != null && !user.getSecurityQuestion().isBlank())
                    ? "Kod veya güvenlik cevabı geçersiz" : "Kod geçersiz";
            return Mono.just(ResponseEntity.status(401).body(msg));
        }

        return Mono.just(ResponseEntity.ok("Doğrulama başarılı"));
    }

    @PostMapping("/logout")
    public Mono<ResponseEntity<?>> logout(@CookieValue(name = "token", required = false) String token) {
        if (token != null) {
String username = jwtUtil.extractUsername(token);
            Optional<UserEntity> userOpt = userService.findByUsername(username);
            userOpt.ifPresent(u -> {
                u.setLastOffline(ZonedDateTime.now());
                userService.save(u);
            });
        }

        ResponseCookie cookie = ResponseCookie.from("token", "")
                .httpOnly(true)
                .secure(true)
                .sameSite("Strict")
                .path("/")
                .maxAge(0)
                .build();

        return Mono.just(ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body("Çıkış yapıldı"));
    }

    @PostMapping("/password-reset/confirm")
    public Mono<ResponseEntity<?>> confirmPwReset(@RequestBody Map<String, String> b) {
        String email = b.get("email"), newPw = b.get("newPassword");
        if (!userService.isPasswordStrong(newPw)) {
    return Mono.just(ResponseEntity.badRequest()
        .body("Parola en az 8, 1 büyük harf, 1 sayı ve 1 özel karakter içermeli"));
}

        if (email == null || newPw == null)
            return Mono.just(ResponseEntity.badRequest().body("Email ve yeni parola gerekli"));
        var uOpt = userService.findByEmail(email);
        if (uOpt.isEmpty()) return Mono.just(ResponseEntity.status(404).body("Kullanıcı yok"));
        userService.resetPassword(uOpt.get(), newPw);
        return Mono.just(ResponseEntity.ok("Parola sıfırlandı"));
    }

    private String extractClientIp(ServerHttpRequest request) {
        String[] headerKeys = {
            "CF-Connecting-IP",
            "X-Forwarded-For",
            "X-Real-IP"
        };

        for (String header : headerKeys) {
            String ip = request.getHeaders().getFirst(header);
            if (ip != null && !ip.isBlank()) {
                if (ip.contains(",")) {
                    ip = ip.split(",")[0];
                }
                System.out.println("🌐 [AUTH] IP " + header + " üzerinden alındı: " + ip.trim());
                return ip.trim();
            }
        }

        if (request.getRemoteAddress() != null) {
            String ip = request.getRemoteAddress().getAddress().getHostAddress();
            System.out.println("🌐 [AUTH] IP socket üzerinden alındı: " + ip);
            return ip;
        }

        System.out.println("⚠️ [AUTH] IP bulunamadı, 0.0.0.0 döndü");
        return "0.0.0.0";
    }

    @PostMapping("/username-reset/confirm")
public Mono<ResponseEntity<?>> confirmUsernameReset(@RequestBody Map<String, String> b) {
    String email = b.get("email");
    String newUsername = b.get("newUsername");
    String code = b.get("code");
    String ans = b.get("answer");

    if (email == null || newUsername == null) {
        return Mono.just(ResponseEntity.badRequest().body("E-posta ve yeni kullanıcı adı gerekli"));
    }

    var uOpt = userService.findByEmail(email);
    if (uOpt.isEmpty()) {
        return Mono.just(ResponseEntity.status(404).body("Kullanıcı bulunamadı"));
    }

    var user = uOpt.get();

    // Sadece admin için izin veriyoruz
    if (!("admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID))) {
    return Mono.just(ResponseEntity.status(403).body("Sadece admin kullanıcı adı değiştirebilir"));
}


    // Parola reset doğrulamasıyla aynı güvenlik
  boolean valid = userService.verifyUsernameReset(user, code, ans);
    if (!valid) {
        String msg = (user.getSecurityQuestion() != null && !user.getSecurityQuestion().isBlank())
                ? "Kod veya güvenlik cevabı geçersiz"
                : "Kod geçersiz";
        return Mono.just(ResponseEntity.status(401).body(msg));
    }

    // Çakışma kontrolü
    if (userService.findByUsername(newUsername).isPresent()) {
        return Mono.just(ResponseEntity.status(409).body("Bu kullanıcı adı zaten kullanılıyor"));
    }

    user.setUsername(newUsername);
    userService.save(user);

    return Mono.just(ResponseEntity.ok("Kullanıcı adı başarıyla güncellendi"));
}
@PostMapping("/username-reset/request")
public Mono<ResponseEntity<?>> requestUsernameReset(@RequestBody Map<String, String> b) {
    String email = b.get("email");

    if (email == null || email.isBlank()) {
        return Mono.just(ResponseEntity.badRequest().body("E-posta gerekli"));
    }

    var userOpt = userService.findByEmail(email);
    if (userOpt.isEmpty()) {
        return Mono.just(ResponseEntity.ok(Map.of("message", "Kod gönderildi (dummy)")));
    }

    var user = userOpt.get();

    if ("admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID)) {
        userService.generateAndSendUsernameResetCode(user); // ✅ artık doğru
        return Mono.just(ResponseEntity.ok(Map.of(
            "message", "Kod gönderildi",
            "question", user.getSecurityQuestion()
        )));
    }

    return Mono.just(ResponseEntity.ok(Map.of("message", "Kod gönderildi (dummy)")));
}

@PostMapping("/username-reset/verify")
public Mono<ResponseEntity<?>> verifyUsernameReset(@RequestBody Map<String, String> b) {
    String email = b.get("email");
    String code = b.get("code");
    String ans = b.get("answer");

    if (email == null || code == null) {
        return Mono.just(ResponseEntity.badRequest().body("E-posta ve kod gerekli"));
    }

    var uOpt = userService.findByEmail(email);
    if (uOpt.isEmpty()) {
        return Mono.just(ResponseEntity.status(404).body("Kullanıcı bulunamadı"));
    }

    var user = uOpt.get();
    boolean valid = userService.verifyUsernameReset(user, code, ans);


    if (!valid) {
        String msg = (user.getSecurityQuestion() != null && !user.getSecurityQuestion().isBlank())
                ? "Kod veya güvenlik cevabı geçersiz"
                : "Kod geçersiz";
        return Mono.just(ResponseEntity.status(401).body(msg));
    }

    return Mono.just(ResponseEntity.ok("Doğrulama başarılı"));
}
@PostMapping("/security-reset/request")
public Mono<ResponseEntity<?>> requestSecurityReset(@RequestBody Map<String, String> b) {
    String email = b.get("email");
    if (email == null || email.isBlank()) {
        return Mono.just(ResponseEntity.badRequest().body("E-posta gerekli"));
    }

    var uOpt = userService.findByEmail(email);
    if (uOpt.isEmpty()) {
        // Bilgi sızdırmamak için dummy ok
        return Mono.just(ResponseEntity.ok(Map.of("message", "Kod gönderildi (dummy)")));
    }

    var user = uOpt.get();
    // Sadece admin + sabit UUID için gerçek işlem
    if ("admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID)) {
        userService.generateAndSendSecurityResetCode(user);
        return Mono.just(ResponseEntity.ok(Map.of(
            "message", "Kod gönderildi",
            "question", user.getSecurityQuestion()
        )));
    }

    return Mono.just(ResponseEntity.ok(Map.of("message", "Kod gönderildi (dummy)")));
}
@PostMapping("/security-reset/verify")
public Mono<ResponseEntity<?>> verifySecurityReset(@RequestBody Map<String, String> b) {
    String email = b.get("email");
    String code  = b.get("code");
    String ans   = b.get("answer");

    if (email == null || code == null) {
        return Mono.just(ResponseEntity.badRequest().body("E-posta ve kod gerekli"));
    }

    var uOpt = userService.findByEmail(email);
    if (uOpt.isEmpty()) {
        return Mono.just(ResponseEntity.status(404).body("Kullanıcı bulunamadı"));
    }
    var user = uOpt.get();

    // yalnız admin sabit UUID
    if (!("admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID))) {
        return Mono.just(ResponseEntity.status(403).body("Yetkisiz istek"));
    }

    boolean ok = userService.verifySecurityReset(user, code, ans);
    if (!ok) {
        String msg = (user.getSecurityQuestion() != null && !user.getSecurityQuestion().isBlank())
                ? "Kod veya güvenlik cevabı geçersiz"
                : "Kod geçersiz";
        return Mono.just(ResponseEntity.status(401).body(msg));
    }

    return Mono.just(ResponseEntity.ok("Doğrulama başarılı"));
}
@PostMapping("/security-reset/confirm")
public Mono<ResponseEntity<?>> confirmSecurityReset(@RequestBody Map<String, String> b) {
    String email       = b.get("email");
    String code        = b.get("code");
    String ans         = b.get("answer");
    String newQuestion = b.get("newQuestion");
    String newAnswer   = b.get("newAnswer");
    String newAnswer2  = b.get("newAnswer2");

    if (email == null || code == null || newQuestion == null || newAnswer == null || newAnswer2 == null) {
        return Mono.just(ResponseEntity.badRequest().body("Eksik alanlar var"));
    }
    if (!newAnswer.equals(newAnswer2)) {
        return Mono.just(ResponseEntity.badRequest().body("Cevaplar eşleşmiyor"));
    }

    var uOpt = userService.findByEmail(email);
    if (uOpt.isEmpty()) {
        return Mono.just(ResponseEntity.status(404).body("Kullanıcı bulunamadı"));
    }
    var user = uOpt.get();

    // yalnız admin sabit UUID
    if (!("admin".equals(user.getRole()) && user.getId().toString().equals(ALLOWED_ADMIN_UUID))) {
        return Mono.just(ResponseEntity.status(403).body("Yetkisiz istek"));
    }

    // Güvenli olması için burada da doğrula
    boolean ok = userService.verifySecurityReset(user, code, ans);
    if (!ok) {
        String msg = (user.getSecurityQuestion() != null && !user.getSecurityQuestion().isBlank())
                ? "Kod veya güvenlik cevabı geçersiz"
                : "Kod geçersiz";
        return Mono.just(ResponseEntity.status(401).body(msg));
    }

    // Güncelle
    user.setSecurityQuestion(newQuestion);
    user.setSecurityAnswerHash(passwordEncoder.encode(newAnswer));

    // Kullanılan reset kodunu temizle (username reset alanları)
    user.setUsernameResetCode(null);
    user.setUsernameResetExpiry(null);

    userService.save(user);
    return Mono.just(ResponseEntity.ok("Güvenlik sorusu güncellendi"));
}


}

