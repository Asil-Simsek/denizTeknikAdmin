package com.denizteknic.backend.controller;

import com.denizteknic.backend.model.UserEntity;
import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.UserService;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import com.denizteknic.backend.service.PermissionApprovalService;
@RestController
@RequestMapping("/api/users")
public class UserController {
// UserController.java
private boolean isRootByUuid(UserEntity u) {
    return u != null
        && u.getId() != null
        && ALLOWED_ADMIN_UUID.equals(u.getId().toString());
}

    // ✅ AuthController ile aynı UUID
    public static final String ALLOWED_ADMIN_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";

    private final UserService userService;
    private final JWTUtil jwtUtil;
private final com.denizteknic.backend.service.CustomerPolicyService customerPolicyService;

private final PermissionApprovalService permissionApprovalService;

public UserController(UserService userService, JWTUtil jwtUtil,
                      com.denizteknic.backend.service.CustomerPolicyService customerPolicyService,
                      PermissionApprovalService permissionApprovalService) {
    this.userService = userService;
    this.jwtUtil = jwtUtil;
    this.customerPolicyService = customerPolicyService;
    this.permissionApprovalService = permissionApprovalService;
}



    // [BACK-A] Guard helpers
    private boolean isRootAdmin(UserEntity u) {
        return u != null
                && "admin".equalsIgnoreCase(u.getRole())
                && u.getId() != null
                && ALLOWED_ADMIN_UUID.equals(String.valueOf(u.getId()));
    }
    private boolean isTeamLeader(UserEntity u) {
        return u != null && u.isTeamLeader();
    }
 

    @PostMapping
    public ResponseEntity<?> createUser(
            @RequestBody Map<String, Object> body,
            @CookieValue(name = "token", required = false) String token
    ) {
        if (token == null || !jwtUtil.isTokenValid(token)) {
            return ResponseEntity.status(401).body("Yetkisiz erişim");
        }

        String username = (String) body.get("username");
        String password = (String) body.get("password");
        String role = (String) body.get("role");

        if (username == null || password == null) {
            return ResponseEntity.badRequest().body("Kullanıcı adı ve parola zorunlu");
        }
        if (!userService.isPasswordStrong(password)) {
            return ResponseEntity.badRequest()
                    .body("Parola en az 8, 1 büyük harf, 1 sayı ve 1 özel karakter içermeli");
        }
        if (userService.findByUsername(username).isPresent()) {
            return ResponseEntity.status(409).body("Kullanıcı adı zaten kullanılıyor");
        }
        if ("admin".equals(role)) {
            return ResponseEntity.status(403).body("Yeni admin oluşturulamaz");
        }

        String currentUsername = jwtUtil.extractUsername(token);
        Optional<UserEntity> requesterOpt = userService.findByUsername(currentUsername);
        if (requesterOpt.isEmpty()) {
            return ResponseEntity.status(401).body("Yetkisiz erişim");
        }
        UserEntity requester = requesterOpt.get();

        @SuppressWarnings("unchecked")
        Map<String, Boolean> permissions = (Map<String, Boolean>) body.get("permissions");
        boolean isActive = body.get("active") == null || (boolean) body.get("active");

        UserEntity user = new UserEntity();
        user.setUsername(username);
        user.setActive(isActive);
        user.setEmail(null);
        user.setSecurityQuestion(null);
        user.setPermissions(permissions);

      // === Takım & leader atama kuralları ===
if ("admin".equalsIgnoreCase(requester.getRole())) {
    // Admin ise body’deki değerler geçerlidir (ama admin rolü yine yasak)
    String team = (String) body.get("team");
    Boolean teamLeader = (Boolean) body.getOrDefault("teamLeader", false);

    user.setRole(role != null ? role : "user");
    if (team != null && !team.isBlank()) {
        user.setTeam(team);
    }
    user.setTeamLeader(Boolean.TRUE.equals(teamLeader));

    // Admin: permissions doğrudan uygulanır (null-safe)
    user.setPermissions(permissions != null ? permissions : java.util.Collections.emptyMap());

} else {
    // Admin DEĞİLSE:
    // 1) Sadece takım lideri kullanıcı ekleyebilir
    if (!requester.isTeamLeader()) {
        return ResponseEntity.status(403).body("Sadece takım lideri kullanıcı ekleyebilir");
    }
    // 2) Liderin takımı yoksa yasak
    if (requester.getTeam() == null || requester.getTeam().isBlank()) {
        return ResponseEntity.status(400).body("Takım atanmamış lider kullanıcı üye ekleyemez");
    }
    // 3) Eklenen kullanıcı otomatik liderin takımına atanır, teamLeader her zaman false
    user.setRole("user");
    user.setTeam(requester.getTeam());
    user.setTeamLeader(false);

    // 4) Lider sadece mail/delete/database verebilir, diğer izinler düşürülür
    Map<String, Boolean> sanitized = userService.sanitizeLeaderPerms(permissions);
    user.setPermissions(sanitized);
}

userService.createUser(user, password, currentUsername);
return ResponseEntity.status(201).body(user);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<?> updateUser(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> updates,
            @CookieValue(name = "token", required = false) String token
    ) {
        if (token == null || !jwtUtil.isTokenValid(token)) {
            return ResponseEntity.status(401).body("Yetkisiz erişim");
        }

        String currentUser = jwtUtil.extractUsername(token);

        // [BACK-B] requester & target
        Optional<UserEntity> requesterOpt = userService.findByUsername(currentUser);
        if (requesterOpt.isEmpty()) {
            return ResponseEntity.status(401).body("Yetkisiz erişim");
        }
        UserEntity requester = requesterOpt.get();
        Optional<UserEntity> targetOpt = userService.findById(id);
        if (targetOpt.isEmpty()) {
            return ResponseEntity.status(404).body("Kullanıcı bulunamadı");
        }
        UserEntity target = targetOpt.get();

        // [BACK-C] Kendi hesabında işlem yasağı (root hariç)
        if (!isRootAdmin(requester) && requester.getId().equals(target.getId())) {
            return ResponseEntity.status(403).body("Kendi hesabınızda bu işlemi yapamazsınız");
        }

        // [BACK-D] Admin/root dokunulmazlığı
        if (!isRootAdmin(requester) && "admin".equalsIgnoreCase(target.getRole())) {
            return ResponseEntity.status(403).body("Admin hesaplar üzerinde işlem yapılamaz");
        }

        // [BACK-E] Alan bazlı yetki matrisi
    boolean wantsTeamChange   = updates.containsKey("team") || updates.containsKey("teamLeader");
boolean wantsRoleChange   = updates.containsKey("role");
boolean wantsPermChange   = updates.containsKey("permissions");
// ... önceki guard'larınızdan sonra ...

// [PATCH-UC-1] (updateUser -> wantsPermChange) 
// Lider kapsamı genişletildi: alt ağaç **VEYA** aynı takım + hedef non-leader
if (wantsPermChange) {
    @SuppressWarnings("unchecked")
    Map<String, Object> raw = (Map<String, Object>) updates.get("permissions");
    Map<String, Boolean> want = new java.util.HashMap<>();
    if (raw != null) {
        raw.forEach((k, v) -> {
            if (v instanceof Boolean b) want.put(k, b);
        });
    }

    Map<String, Boolean> current = target.getPermissions() == null
            ? new java.util.HashMap<>()
            : new java.util.HashMap<>(target.getPermissions());

    boolean requesterIsRoot = isRootAdmin(requester);
    if (requesterIsRoot) {
        // Root admin doğrudan uygular
        target.setPermissions(want);
        userService.save(target);
        return ResponseEntity.ok(target);
    }

    // ✅ Lider kapsamı: alt ağaç veya aynı takım (hedef non-leader)
    boolean leaderScopeOk =
            isTeamLeader(requester) && (
                    userService.canManageByPath(requester, target)
                 || (userService.isSameTeamPath(requester, target) && !target.isTeamLeader())
            );
    if (!leaderScopeOk) {
        return ResponseEntity.status(403).body("Sadece alt ağaç veya aynı takımdaki lider olmayan kullanıcılar üzerinde işlem yapabilirsiniz");
    }

    Boolean wantMail = want.get("mail");
    Boolean wantDelete = want.get("delete");
    Boolean wantDb = want.get("database");

    // mail:true → admin onayı için 202 Accepted döndür
    boolean currentMail = current.getOrDefault("mail", false);
    if (Boolean.TRUE.equals(wantMail) && !currentMail) {
        permissionApprovalService.createGrantMailRequest(requester, target, "Lider mail izni talebi");
        return ResponseEntity.status(202).body("Mail izni admin onayına gönderildi");
    }

    // mail:false ve diğer anahtarlar → doğrudan uygula
    Map<String, Boolean> newPerms = new java.util.HashMap<>(current);
    if (wantMail != null && !wantMail) newPerms.put("mail", false);
    if (wantDelete != null) newPerms.put("delete", wantDelete);
    if (wantDb != null) newPerms.put("database", wantDb);

    target.setPermissions(newPerms);
    userService.save(target);
    return ResponseEntity.ok(target);
}

boolean wantsActiveChange = updates.containsKey("active");

// Takım alanları SADECE root admin
if (wantsTeamChange && !isRootAdmin(requester)) {
    return ResponseEntity.status(403).body("Takım alanlarını yalnızca root admin düzenleyebilir");
}

// Rol değişimi SADECE root admin
if (wantsRoleChange && !isRootAdmin(requester)) {
    boolean leaderCan =
        isTeamLeader(requester)
        && (
              userService.canManageByPath(requester, target) // alt dal
           || userService.isSameTeamPath(requester, target) // aynı seviye
           )
        && !target.isTeamLeader(); // sadece non-leader hedeflerde

    if (!leaderCan) {
        return ResponseEntity.status(403).body("Rol değişimi için yetkiniz yok");
    }
}

// ❗ Hesap durumu (active) SADECE root admin
if (wantsActiveChange && !isRootAdmin(requester)) {
    return ResponseEntity.status(403).body("Hesap durumu yalnızca root admin tarafından değiştirilebilir");
}

// İzin değişimi: root serbest; lider → sadece alt ağaç + kısıtlı anahtarlar
// [PATCH-UC-2] (updateUser -> genel guard for wantsPermChange)
// Lider kapsamına "aynı takım + hedef non-leader" eklendi
if (wantsPermChange && !isRootAdmin(requester)) {
    if (!isTeamLeader(requester)) {
        return ResponseEntity.status(403).body("Bu işlem yalnızca takım liderleri veya root admin içindir");
    }
    boolean ok = userService.canManageByPath(requester, target)
            || (userService.isSameTeamPath(requester, target) && !target.isTeamLeader());
    if (!ok) {
        return ResponseEntity.status(403).body("Sadece alt ağaç veya aynı takımdaki lider olmayan kullanıcılar üzerinde işlem yapabilirsiniz");
    }
}





        // Ek: root admin sabit UUID kuralını koru (role değişiyorsa)
        if (updates.containsKey("role")) {
            Object newRoleObj = updates.get("role");
            String newRole = newRoleObj != null ? String.valueOf(newRoleObj) : null;

            if ("admin".equals(newRole)) {
                if (!id.toString().equals(ALLOWED_ADMIN_UUID)) {
                    return ResponseEntity.status(403).body("Sadece sabit UUID admin olabilir");
                }
            } else {
                if (id.toString().equals(ALLOWED_ADMIN_UUID) && !"admin".equals(newRole)) {
                    return ResponseEntity.status(403).body("Ana admin rolü değiştirilemez");
                }
            }
        }

        return userService.updateUser(id, updates, currentUser)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(404).body("Kullanıcı bulunamadı"));
    }

@GetMapping
public ResponseEntity<?> getAllUsers(
        @CookieValue(name = "token", required = false) String token
) {
    if (token == null || !jwtUtil.isTokenValid(token)) {
        return ResponseEntity.status(401).body("Yetkisiz erişim");
    }

    String currentUsername = jwtUtil.extractUsername(token);
    var reqOpt = userService.findByUsername(currentUsername);
    if (reqOpt.isEmpty()) return ResponseEntity.status(401).body("Yetkisiz erişim");
    var requester = reqOpt.get();

    boolean isAdmin = "admin".equalsIgnoreCase(requester.getRole());
    boolean isLeader = requester.isTeamLeader();

    if (isAdmin) {
        return ResponseEntity.ok(userService.getAllUsers(currentUsername));
    }
    if (!isLeader) {
        return ResponseEntity.status(403).body("Bu sayfaya erişim yetkiniz bulunmuyor.");
    }
    // ⬇️ ESKİ: getSubtreeUsers(requester)
    return ResponseEntity.ok(userService.getLeaderScopeUsers(requester));
}




    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteUser(
            @PathVariable UUID id,
            @CookieValue(name = "token", required = false) String token
    ) {
        if (token == null || !jwtUtil.isTokenValid(token)) {
            return ResponseEntity.status(401).body("Yetkisiz erişim");
        }

        String requesterUsername = jwtUtil.extractUsername(token);
        Optional<UserEntity> requesterOpt = userService.findByUsername(requesterUsername);
        Optional<UserEntity> targetOpt = userService.findById(id);
        if (requesterOpt.isEmpty() || targetOpt.isEmpty()) {
            return ResponseEntity.status(404).body("Kullanıcı bulunamadı");
        }
        UserEntity requester = requesterOpt.get();
        UserEntity target = targetOpt.get();

        // [BACK-G] Kendi hesabını silme yasağı (root hariç)
        if (!isRootAdmin(requester) && requester.getId().equals(target.getId())) {
            return ResponseEntity.status(403).body("Kendi hesabınızı silemezsiniz");
        }
        // Admin/root dokunulmazlığı
        if (!isRootAdmin(requester) && "admin".equalsIgnoreCase(target.getRole())) {
            return ResponseEntity.status(403).body("Admin hesaplar silinemez");
        }
        // Root admin → serbest; lider → sadece kendi takımında
   if (!isRootAdmin(requester)) {
    if (!isTeamLeader(requester)) {
        return ResponseEntity.status(403).body("Bu işlem yalnızca takım liderleri veya root admin içindir");
    }
    if (!userService.canManageByPath(requester, target)) {
        return ResponseEntity.status(403).body("Sadece hiyerarşinizin altındaki kullanıcıları silebilirsiniz");
    }
}


        userService.deleteUser(id, requesterUsername);
        return ResponseEntity.ok("Kullanıcı silindi");
    }

    @PatchMapping("/users/visit")
    public ResponseEntity<?> updateVisitInfo(
            @RequestBody Map<String, String> body,
            @CookieValue(name = "token", required = false) String token,
            HttpServletRequest request
    ) {
        if (token == null || !jwtUtil.isTokenValid(token)) {
            return ResponseEntity.status(401).body("Yetkisiz erişim");
        }

        String username = jwtUtil.extractUsername(token);
        Optional<UserEntity> userOpt = userService.findByUsername(username);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(404).body("Kullanıcı bulunamadı");
        }

        String clientIp = extractClientIp(request);
        clientIp = userService.resolveClientIp(clientIp);

        boolean vpn = userService.isVpnIp(clientIp);
        UserEntity userCheck = userOpt.get();
        if (vpn && !"admin".equals(userCheck.getRole())) {
            return ResponseEntity.status(403).body("VPN ile giriş yasak");
        }
        if (vpn && "admin".equals(userCheck.getRole())
                && !userCheck.getId().toString().equals(ALLOWED_ADMIN_UUID)) {
            return ResponseEntity.status(403).body("Yetkisiz admin VPN erişimi");
        }

        String deviceName = body.get("deviceName");

        UserEntity user = userOpt.get();
        user.setLastIp(clientIp);
        user.setDeviceName(deviceName);

        String lat = body.get("lat");
        String lon = body.get("lon");
        String newLocation = null;

        // Eğer frontend GPS yolladıysa onu kullan
        if (lat != null && lon != null) {
            newLocation = userService.getLocationFromGps(lat, lon);
        }

        // GPS yoksa ve kullanıcıda hiç konum yoksa IP’den doldur (mevcut doğru konumu ezme!)
        if ((newLocation == null || newLocation.isBlank())
                && (user.getLocation() == null || user.getLocation().isBlank())) {
            newLocation = userService.getLocationFromIp(clientIp);
        }

        if (newLocation != null && !newLocation.isBlank()) {
            user.setLocation(newLocation);
        }

        user.setLastOnline(ZonedDateTime.now());

        userService.save(user);
        return ResponseEntity.ok("Ziyaret bilgileri güncellendi");
    }

    private String extractClientIp(HttpServletRequest request) {
        String ip = request.getHeader("CF-Connecting-IP");
        if (ip != null && !ip.isBlank()) return ip.trim();

        ip = request.getHeader("X-Forwarded-For");
        if (ip != null && !ip.isBlank()) {
            return ip.contains(",") ? ip.split(",")[0].trim() : ip.trim();
        }

        ip = request.getHeader("X-Real-IP");
        if (ip != null && !ip.isBlank()) return ip.trim();

        return request.getRemoteAddr();
    }

  @PatchMapping("/{id}/password")
public ResponseEntity<?> changePassword(
        @PathVariable UUID id,
        @RequestBody Map<String, String> body,
        @CookieValue(name = "token", required = false) String token
) {
    if (token == null || !jwtUtil.isTokenValid(token)) {
        return ResponseEntity.status(401).body("Yetkisiz erişim");
    }

    String requesterUsername = jwtUtil.extractUsername(token);
    Optional<UserEntity> requesterOpt = userService.findByUsername(requesterUsername);
    Optional<UserEntity> targetOpt = userService.findById(id);

    if (requesterOpt.isEmpty() || targetOpt.isEmpty()) {
        return ResponseEntity.status(404).body("Kullanıcı bulunamadı");
    }

    UserEntity requester = requesterOpt.get();
    UserEntity target = targetOpt.get();

    String newPassword = body.get("newPassword");
    String confirmPassword = body.get("confirmPassword");
    String oldPassword = body.get("oldPassword");

    if (newPassword == null || confirmPassword == null || newPassword.isBlank()) {
        return ResponseEntity.badRequest().body("Yeni parola ve doğrulama zorunlu");
    }
    if (!newPassword.equals(confirmPassword)) {
        return ResponseEntity.badRequest().body("Parolalar eşleşmiyor");
    }
    if (!userService.isPasswordStrong(newPassword)) {
        return ResponseEntity.badRequest()
                .body("Parola en az 8, 1 büyük harf, 1 sayı ve 1 özel karakter içermeli");
    }

    // 🔐 ROOT KISA DEVRESİ — sadece UUID'e bak
    if (isRootByUuid(requester)) {
        target.setPasswordHash(userService.encodeAnswer(newPassword)); // mevcut encoding ile tutarlı
        userService.save(target);
        return ResponseEntity.ok("Parola root admin tarafından güncellendi");
    }

    // 🌿 Lider: sadece kendi hiyerarşisi
    if (isTeamLeader(requester)) {
        if (!userService.canManageByPath(requester, target)) {
            return ResponseEntity.status(403)
                    .body("Sadece hiyerarşinizin altındaki kullanıcıların parolasını değiştirebilirsiniz");
        }
        target.setPasswordHash(userService.encodeAnswer(newPassword));
        userService.save(target);
        return ResponseEntity.ok("Parola takım lideri tarafından güncellendi");
    }

    // 👤 Normal kullanıcı: sadece kendisi
    if (!requester.getId().equals(target.getId())) {
        return ResponseEntity.status(403).body("Başka kullanıcının şifresini değiştiremezsiniz");
    }
    if (oldPassword == null || !userService.checkPassword(oldPassword, requester.getPasswordHash())) {
        return ResponseEntity.badRequest().body("Eski parola hatalı");
    }

    requester.setPasswordHash(userService.encodeAnswer(newPassword));
    userService.save(requester);
    return ResponseEntity.ok("Parolanız güncellendi");
}


    // UserController.java (ek)
@PostMapping("/teams/merge")
public ResponseEntity<?> mergeTeams(
        @RequestBody Map<String, Object> body,
        @CookieValue(name = "token", required = false) String token
) {
    if (token == null || !jwtUtil.isTokenValid(token)) {
        return ResponseEntity.status(401).body("Yetkisiz erişim");
    }
    String currentUsername = jwtUtil.extractUsername(token);
    Optional<UserEntity> requesterOpt = userService.findByUsername(currentUsername);
    if (requesterOpt.isEmpty()) return ResponseEntity.status(401).body("Yetkisiz erişim");
    UserEntity requester = requesterOpt.get();

    // sadece root admin
    boolean isRoot = requester.getRole()!=null
            && requester.getRole().equalsIgnoreCase("admin")
            && requester.getId()!=null
            && ALLOWED_ADMIN_UUID.equals(String.valueOf(requester.getId()));
    if (!isRoot) {
        return ResponseEntity.status(403).body("Takım birleştirme sadece root admin için izinli");
    }

    @SuppressWarnings("unchecked")
    var sources = (java.util.List<String>) body.getOrDefault("sources", java.util.List.of());
    String target = (String) body.getOrDefault("target", "");

    if (sources.isEmpty()) return ResponseEntity.badRequest().body("Kaynak takım(lar) gerekli");
    if (target == null || target.isBlank()) return ResponseEntity.badRequest().body("Hedef takım gerekli");

    int affected = userService.mergeTeamsPersistently(sources, target, currentUsername);
    return ResponseEntity.ok(Map.of(
            "message", "Takımlar birleştirildi",
            "affectedUsers", affected
    ));
}

// === Customer Policy Endpoints ===

@GetMapping("/{id}/customer-policy")
public ResponseEntity<?> getCustomerPolicy(
        @PathVariable UUID id,
        @CookieValue(name = "token", required = false) String token
) {
    if (token == null || !jwtUtil.isTokenValid(token)) {
        return ResponseEntity.status(401).body("Yetkisiz erişim");
    }
    String currentUsername = jwtUtil.extractUsername(token);

    var requesterOpt = userService.findByUsername(currentUsername);
    var targetOpt = userService.findById(id);
    if (requesterOpt.isEmpty() || targetOpt.isEmpty()) {
        return ResponseEntity.status(404).body("Kullanıcı bulunamadı");
    }
    var requester = requesterOpt.get();
    var target = targetOpt.get();

    // Root admin → serbest; lider → sadece alt ağaç; normal kullanıcı → yasak
    boolean requesterIsRoot = "admin".equalsIgnoreCase(requester.getRole())
            && requester.getId()!=null
            && ALLOWED_ADMIN_UUID.equals(String.valueOf(requester.getId()));
    if (!requesterIsRoot) {
        if (!isTeamLeader(requester) || !userService.canManageByPath(requester, target)) {
            return ResponseEntity.status(403).body("Bu kullanıcı için politika görüntüleme yetkiniz yok");
        }
    }

    var p = customerPolicyService.get(id);
    if (p.isEmpty()) return ResponseEntity.status(204).build();
    var e = p.get();
    return ResponseEntity.ok(Map.of(
            "userId", e.getUserId(),
            "mode", e.getMode(),
            "note", e.getNote(),
            "updatedAt", e.getUpdatedAt(),
            "updatedBy", e.getUpdatedBy()
    ));
}

@PutMapping("/{id}/customer-policy")
public ResponseEntity<?> upsertCustomerPolicy(
        @PathVariable UUID id,
        @RequestBody Map<String, Object> body,
        @CookieValue(name = "token", required = false) String token
) {
    if (token == null || !jwtUtil.isTokenValid(token)) {
        return ResponseEntity.status(401).body("Yetkisiz erişim");
    }
    String currentUsername = jwtUtil.extractUsername(token);

    var requesterOpt = userService.findByUsername(currentUsername);
    var targetOpt = userService.findById(id);
    if (requesterOpt.isEmpty() || targetOpt.isEmpty()) {
        return ResponseEntity.status(404).body("Kullanıcı bulunamadı");
    }
    var requester = requesterOpt.get();
    var target = targetOpt.get();

    String mode = String.valueOf(body.getOrDefault("mode", "leader"));
    String note = (String) body.getOrDefault("note", "");

    try {
        var saved = customerPolicyService.upsertForUser(requester, target, mode, note);
        return ResponseEntity.ok(Map.of(
                "userId", saved.getUserId(),
                "mode", saved.getMode(),
                "note", saved.getNote(),
                "updatedAt", saved.getUpdatedAt(),
                "updatedBy", saved.getUpdatedBy()
        ));
    } catch (SecurityException se) {
        return ResponseEntity.status(403).body(se.getMessage());
    } catch (IllegalArgumentException iae) {
        return ResponseEntity.badRequest().body(iae.getMessage());
    } catch (IllegalStateException ise) {
        return ResponseEntity.status(403).body(ise.getMessage());
    }
}

@DeleteMapping("/{id}/customer-policy")
public ResponseEntity<?> deleteCustomerPolicy(
        @PathVariable UUID id,
        @CookieValue(name = "token", required = false) String token
) {
    if (token == null || !jwtUtil.isTokenValid(token)) {
        return ResponseEntity.status(401).body("Yetkisiz erişim");
    }
    String currentUsername = jwtUtil.extractUsername(token);

    var requesterOpt = userService.findByUsername(currentUsername);
    var targetOpt = userService.findById(id);
    if (requesterOpt.isEmpty() || targetOpt.isEmpty()) {
        return ResponseEntity.status(404).body("Kullanıcı bulunamadı");
    }
    var requester = requesterOpt.get();
    var target = targetOpt.get();

    try {
        customerPolicyService.deleteForUser(requester, target);
        return ResponseEntity.ok("Politika sıfırlandı");
    } catch (SecurityException se) {
        return ResponseEntity.status(403).body(se.getMessage());
    } catch (IllegalStateException ise) {
        return ResponseEntity.status(403).body(ise.getMessage());
    }
}

// === BULK: Active/Passive ===
@PatchMapping("/bulk/status")
public ResponseEntity<?> bulkSetStatus(
        @RequestBody Map<String, Object> body,
        @CookieValue(name = "token", required = false) String token
) {
    if (token == null || !jwtUtil.isTokenValid(token)) {
        return ResponseEntity.status(401).body("Yetkisiz erişim");
    }

    String currentUsername = jwtUtil.extractUsername(token);
    var reqOpt = userService.findByUsername(currentUsername);
    if (reqOpt.isEmpty()) return ResponseEntity.status(401).body("Yetkisiz erişim");
    var requester = reqOpt.get();

    // SADECE root admin aktif/pasif değiştirebilir (mevcut kuralla tutarlı)
    if (!(requester.getRole()!=null
            && requester.getRole().equalsIgnoreCase("admin")
            && requester.getId()!=null
            && ALLOWED_ADMIN_UUID.equals(String.valueOf(requester.getId())))) {
        return ResponseEntity.status(403).body("Hesap durumu yalnızca root admin tarafından değiştirilebilir");
    }

    @SuppressWarnings("unchecked")
    var idsRaw = (List<Object>) body.getOrDefault("ids", List.of());
    boolean active = Boolean.TRUE.equals(body.get("active"));

    if (idsRaw.isEmpty()) return ResponseEntity.badRequest().body("ids boş olamaz");

    // UUID'ye çevir
    java.util.List<java.util.UUID> ids = new java.util.ArrayList<>();
    for (Object o : idsRaw) {
        try { ids.add(java.util.UUID.fromString(String.valueOf(o))); }
        catch (Exception _e) { /* geçersiz id'leri yoksay */ }
    }
    if (ids.isEmpty()) return ResponseEntity.badRequest().body("Geçerli id yok");

    // Admin/root dokunulmazlığı: hedeflerde 'admin' rol varsa atla
    var targets = ids.stream()
            .map(userService::findById)
            .filter(java.util.Optional::isPresent)
            .map(java.util.Optional::get)
            .toList();
    var blocked = targets.stream()
            .filter(u -> "admin".equalsIgnoreCase(u.getRole()))
            .map(u -> u.getId().toString())
            .toList();

    var allowedIds = targets.stream()
            .filter(u -> !"admin".equalsIgnoreCase(u.getRole()))
            .map(UserEntity::getId)
            .toList();

    int updated = userService.bulkSetActive(allowedIds, active, currentUsername);
    return ResponseEntity.ok(java.util.Map.of(
            "updated", updated,
            "skippedAdmin", blocked
    ));
}

// === END Customer Policy Endpoints ===


}
