package com.denizteknic.backend.service;

import com.denizteknic.backend.controller.UserController;

import com.denizteknic.backend.model.UserEntity;
import org.springframework.beans.factory.annotation.Autowired;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URI;
import java.time.ZonedDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final MailService mailService;
    private final PasswordEncoder passwordEncoder;
    private final DriveService driveService;

    // ⬇️ Döngüyü kırmak için servis yerine doğrudan repo
    private final CustomerPolicyRepository customerPolicyRepository;
    private static final java.util.Set<String> ALLOWED_LEADER_PERMS =
        java.util.Set.of("mail", "delete", "database");

    @Autowired
    public UserService(UserRepository userRepository,
                       MailService mailService,
                       PasswordEncoder passwordEncoder,
                       DriveService driveService,
                       CustomerPolicyRepository customerPolicyRepository) {
        this.userRepository = userRepository;
        this.mailService = mailService;
        this.passwordEncoder = passwordEncoder;
        this.driveService = driveService;
        this.customerPolicyRepository = customerPolicyRepository;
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
        return "Deniz-Teknik-Kullanici-Hesap-Yonetimi-" + ayAdi + ".json";
    }

    public Optional<UserEntity> findByEmail(String email) {
        return userRepository.findByEmail(email);
    }
    public Optional<UserEntity> findByUsername(String username) {
        return userRepository.findByUsername(username);
    }
    public Optional<UserEntity> findById(UUID id) {
        
        return userRepository.findById(id);
    }
public java.util.List<UserEntity> findAllByIds(java.util.Collection<java.util.UUID> ids) {
    if (ids == null || ids.isEmpty()) return java.util.List.of();
    return userRepository.findAllById(ids);
}

    public boolean checkPassword(String rawPassword, String hashedPassword) {
        return passwordEncoder.matches(rawPassword, hashedPassword);
    }

    public String generateAndSend2FACode(UserEntity user) {
        String code = String.valueOf((int) (Math.random() * 900000 + 100000));
        String codeHash = passwordEncoder.encode(code);
        ZonedDateTime expiry = ZonedDateTime.now().plusMinutes(5);

        update2FACode(user.getId(), codeHash, expiry);

        if (user.getEmail() != null) {
            mailService.send2FACode(user.getEmail(), code);
        }
        return code;
    }

    public void update2FACode(UUID userId, String code, ZonedDateTime expiry) {
        userRepository.findById(userId).ifPresent(user -> {
            user.setTwoFACode(code);
            user.setTwoFAExpiry(expiry);
            user.setUpdatedAt(ZonedDateTime.now());
            userRepository.save(user);
        });
    }

    public UserEntity createUser(UserEntity user, String rawPassword, String currentUser) {
        // owner (createdBy) atama
        String owner = currentUser;

        // Yeni kullanıcıya takım atanmışsa -> takım lideri varsa owner = lider
        if (user.getTeam() != null && !user.getTeam().isBlank()) {
            String leaderU = getTeamLeaderUsername(user.getTeam()).orElse(null);
            if (leaderU != null && !leaderU.isBlank()) {
                owner = leaderU;
            }
        } else {
            // Yeni kullanıcıya takım verilmemişse -> requesterin takımı üzerinden bak
            Optional<UserEntity> reqOpt = findByUsername(currentUser);
            if (reqOpt.isPresent()) {
                String team = reqOpt.get().getTeam();
                if (team != null && !team.isBlank()) {
                    String leaderU = getTeamLeaderUsername(team).orElse(null);
                    if (leaderU != null && !leaderU.isBlank()) {
                        owner = leaderU;
                    }
                }
            }
        }
        user.setCreatedBy(owner);

        // şifre ve kayıt
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        UserEntity saved = userRepository.save(user);

        // güvenli log
        Map<String, Object> log = new HashMap<>();
        log.put("action", "insert");
        log.put("table", "users");
        log.put("recordId", saved.getId());
        log.put("timestamp", ZonedDateTime.now().toString());

        userRepository.findByUsername(currentUser).ifPresent(actor -> {
            Map<String, Object> actorMap = new HashMap<>();
            actorMap.put("username", actor.getUsername());
            actorMap.put("role", actor.getRole());
            actorMap.put("isActive", actor.isActive());
            actorMap.put("permissions", actor.getPermissions());
            log.put("actor", actorMap);
        });

        Map<String, Object> targetMap = new HashMap<>();
        targetMap.put("username", saved.getUsername());
        targetMap.put("role", saved.getRole());
        targetMap.put("isActive", saved.isActive());
        targetMap.put("permissions", saved.getPermissions());
        targetMap.put("team", saved.getTeam());
        targetMap.put("teamLeader", saved.isTeamLeader());
        targetMap.put("createdBy", saved.getCreatedBy());
        log.put("target", targetMap);

        try {
            driveService.appendGeneral(log, getMonthlyFileName());
        } catch (Exception ignore) {}
        return saved;
    }

    public void generateAndSendPasswordResetCode(UserEntity user) {
        String code = String.valueOf((int) (Math.random() * 900000 + 100000));
        String codeHash = passwordEncoder.encode(code);
        ZonedDateTime expiry = ZonedDateTime.now().plusMinutes(15);

        user.setPasswordResetCode(codeHash);
        user.setPasswordResetExpiry(expiry);
        userRepository.save(user);

        mailService.sendPasswordResetCode(user.getEmail(), code);
    }

    public boolean verifyPasswordReset(UserEntity user, String rawCode, String rawAnswer) {
        boolean codeOk = user.getPasswordResetCode() != null
                && passwordEncoder.matches(rawCode, user.getPasswordResetCode())
                && ZonedDateTime.now().isBefore(user.getPasswordResetExpiry());
        if (!codeOk) return false;

        if (user.getSecurityQuestion() != null) {
            return rawAnswer != null
                    && passwordEncoder.matches(rawAnswer, user.getSecurityAnswerHash());
        }
        return true;
    }

    public void resetPassword(UserEntity user, String newPassword) {
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setPasswordResetCode(null);
        user.setPasswordResetExpiry(null);
        userRepository.save(user);
    }

    public Optional<UserEntity> findByUuid(String uuid) {
        try {
            if (uuid == null || uuid.isBlank()) return Optional.empty();
            UUID id = UUID.fromString(uuid.trim());
            return userRepository.findById(id);
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    public List<String> getAdminUsernames() {
        return userRepository.findAll().stream()
                .filter(u -> "admin".equalsIgnoreCase(u.getRole()))
                .map(UserEntity::getUsername)
                .filter(Objects::nonNull)
                .filter(s -> !s.isBlank())
                .collect(Collectors.toList());
    }

    public String encodeAnswer(String rawAnswer) {
        return passwordEncoder.encode(rawAnswer);
    }

    public List<UserEntity> getAllUsers(String currentUsername) {
        Optional<UserEntity> requesterOpt = userRepository.findByUsername(currentUsername);
        if (requesterOpt.isEmpty()) return List.of();

        UserEntity requester = requesterOpt.get();

        List<UserEntity> users;
        if ("admin".equals(requester.getRole())) {
            // Admin her şeyi görür (ana admin yine gizleniyor)
            users = userRepository.findAll();
        } else {
            // Admin değilse: takımındaki HERKES (kendisi dahil gelebilir — sonra çıkaracağız)
            String team = requester.getTeam();
            if (team == null || team.isBlank()) {
                users = new ArrayList<>();
            } else {
                users = userRepository.findByTeam(team);
            }
        }

        // Ana admin gizli kalsın
        final String MAIN_ADMIN_UUID = UserController.ALLOWED_ADMIN_UUID;
        users.removeIf(u -> "admin".equals(u.getRole())
                && u.getId() != null
                && MAIN_ADMIN_UUID.equals(u.getId().toString()));

        // ❌ Kendini asla görme kuralı (lider ve elemanlar için)
        users.removeIf(u -> requester.getId().equals(u.getId()));

        return users;
    }

    /**
     * Fail-safe güncelleme. Controller tüm ayrıntılı yetkileri zaten kontrol ediyor.
     * Burada sadece ek bir güvenlik katmanı: root admin değilse takım alanlarını engelle vs.
     */
    public Optional<UserEntity> updateUser(UUID id, Map<String, Object> updates, String currentUser) {
        Optional<UserEntity> userOpt = userRepository.findById(id);
        if (userOpt.isEmpty()) return Optional.empty();
        UserEntity target = userOpt.get();

        Optional<UserEntity> actorOpt = userRepository.findByUsername(currentUser);
        if (actorOpt.isEmpty()) return Optional.empty();
        UserEntity actor = actorOpt.get();

        boolean actorIsAdmin = "admin".equalsIgnoreCase(actor.getRole());
        boolean actorIsRoot = actorIsAdmin
                && actor.getId() != null
                && UserController.ALLOWED_ADMIN_UUID.equals(actor.getId().toString());

        // Fail-safe: root değilse takım alanlarını kaldır
        if (!actorIsRoot) {
            updates.remove("team");
        }
        // Fail-safe: admin değilse şu alanları kaldır
     if (!actorIsAdmin) {
    updates.remove("teamLeader"); // lider dahi teamLeader bayrağını değiştiremez
    // role: sadece lider ve yetkili kapsamdaysa izin ver
    boolean leaderMayChangeRole = actor.isTeamLeader()
            && (canManageByPath(actor, target) || isSameTeamPath(actor, target))
            && !target.isTeamLeader();
    if (!leaderMayChangeRole) {
        updates.remove("role");
    }
    // permissions: mevcut kuralınız (lider kısıtlı)
    // (izinler için zaten altta özel handler var, burada kaldırmayın)
}


        // BEFORE snapshot (log için)
        UserEntity beforeSnapshot = new UserEntity();
        // Liderlik değişimi reset/preset kontrolü için
boolean becameLeader = false;
boolean lostLeader = false;

        beforeSnapshot.setId(target.getId());
        beforeSnapshot.setUsername(target.getUsername());
        beforeSnapshot.setRole(target.getRole());
        beforeSnapshot.setActive(target.isActive());
        beforeSnapshot.setPermissions(target.getPermissions());
        beforeSnapshot.setCreatedBy(target.getCreatedBy());
        beforeSnapshot.setCreatedAt(target.getCreatedAt());
        beforeSnapshot.setUpdatedAt(target.getUpdatedAt());

        // === Güncellemeler ===

        // team (yalnızca ANA ADMIN)
        if (actorIsRoot && updates.containsKey("team")) {
            String newTeam = (String) updates.get("team");
            target.setTeam(newTeam != null && newTeam.isBlank() ? null : newTeam);
        }

        // teamLeader (çoklu lider destekli — sadece admin)
      if (actorIsAdmin && updates.containsKey("teamLeader")) {
    Boolean wantLeader = (Boolean) updates.get("teamLeader");
    boolean makeLeader = Boolean.TRUE.equals(wantLeader);

    // önceki durumu yakala
    boolean wasLeader = target.isTeamLeader();

    // Lider yapılacaksa takım atanmış olmalı
    if (makeLeader) {
        String team = target.getTeam();
        if (team == null || team.isBlank()) {
            throw new IllegalStateException("Takım lideri olmak için önce 'team' atanmalı");
        }
    }

    // set et
    target.setTeamLeader(makeLeader);

    // flag set et
    becameLeader = (!wasLeader && makeLeader);
    lostLeader   = (wasLeader && !makeLeader);

        }

        // role (sadece admin + sabit UUID kuralı)
  // role (admin serbest; LİDER ise sadece kapsam + non-leader hedeflerde)
if (updates.containsKey("role")) {
    String newRole = (String) updates.get("role");

    // --- sabit UUID / admin invariants: dokunmayın ---
    if ("admin".equals(newRole)
            && !target.getId().toString().equals(UserController.ALLOWED_ADMIN_UUID)) {
        throw new IllegalStateException("Sadece sabit UUID admin olabilir");
    }
    if (target.getId().toString().equals(UserController.ALLOWED_ADMIN_UUID)
            && !"admin".equals(newRole)) {
        throw new IllegalStateException("Ana admin rolü değiştirilemez");
    }
    // -------------------------------------------------

    boolean actorMay =
            actorIsAdmin
            || (actor.isTeamLeader()
                && (canManageByPath(actor, target) || isSameTeamPath(actor, target))
                && !target.isTeamLeader());

    if (!actorMay) {
        throw new IllegalStateException("Rol değişimi için yetkiniz yok");
    }
    target.setRole(newRole);
}


        // active
        if (updates.containsKey("active")) {
            Object act = updates.get("active");
            if (act instanceof Boolean b) target.setActive(b);
        }

        // permissions (sadece admin)
    // permissions (admin tam; lider kısıtlı)
// [PATCH-US-1] (UserService.updateUser -> permissions)
// Lider kapsamı genişletildi: alt ağaç **VEYA** aynı takım + hedef non-leader
if (updates.containsKey("permissions")) {
    Object permObj = updates.get("permissions");
    if (permObj instanceof Map<?, ?> raw) {
        Map<String, Boolean> requested = new HashMap<>();
        raw.forEach((k, v) -> {
            if (k instanceof String && v instanceof Boolean) {
                requested.put((String) k, (Boolean) v);
            }
        });

        if (actorIsAdmin) {
            // Admin her şeyi yazabilir
            target.setPermissions(requested);
        } else if (actor.isTeamLeader()
                && (
                    canManageByPath(actor, target)
                 || (isSameTeamPath(actor, target) && !target.isTeamLeader())
                )
        ) {
            // Lider sadece izinli anahtarları güncelleyebilir (mail/delete/database) ve full asla veremez
            Map<String, Boolean> merged = mergeLeaderPerms(target.getPermissions(), requested);
            target.setPermissions(merged);
        } else {
            // Fail-safe
            updates.remove("permissions");
        }
    }
}

// === Liderlik değişimi olduysa reset/preset uygula ===
// 1) Liderliği düştüyse: tüm izinleri sıfırla (hepsi false/boş)
if (lostLeader) {
    target.setPermissions(new java.util.HashMap<>()); // empty -> tüm anahtarlar false kabul edilir
}

// 2) Lider olduysa: delete, database, users => true; full => false
if (becameLeader) {
    java.util.Map<String, Boolean> p = target.getPermissions();
    java.util.Map<String, Boolean> newPerms = (p != null) ? new java.util.HashMap<>(p) : new java.util.HashMap<>();
    newPerms.put("delete", true);
    newPerms.put("database", true);
    newPerms.put("users", true);
    newPerms.put("full", false); // güvenlik: full açılmasın
    target.setPermissions(newPerms);
}


        UserEntity saved = userRepository.save(target);

        // === Log ===
        Map<String, Object> log = new HashMap<>();
        log.put("action", "update");
        log.put("table", "users");
        log.put("recordId", saved.getId());
        log.put("timestamp", ZonedDateTime.now().toString());

        Map<String, Object> before = new HashMap<>();
        before.put("username", beforeSnapshot.getUsername());
        before.put("role", beforeSnapshot.getRole());
        before.put("isActive", beforeSnapshot.isActive());
        before.put("permissions", beforeSnapshot.getPermissions());
        log.put("before", before);

        Map<String, Object> after = new HashMap<>();
        after.put("username", saved.getUsername());
        after.put("role", saved.getRole());
        after.put("isActive", saved.isActive());
        after.put("permissions", saved.getPermissions());
        log.put("after", after);

        Map<String, Object> actorMap = new HashMap<>();
        actorMap.put("username", actor.getUsername());
        actorMap.put("role", actor.getRole());
        actorMap.put("isActive", actor.isActive());
        actorMap.put("permissions", actor.getPermissions());
        log.put("actor", actorMap);

        try {
            driveService.appendGeneral(log, getMonthlyFileName());
        } catch (Exception e) {
            System.err.println("⚠️ JSON append hatası (update-user): " + e.getMessage());
        }

        return Optional.of(saved);
    }

    public void deleteUser(UUID id, String currentUser) {
        Optional<UserEntity> userOpt = userRepository.findById(id);
        if (userOpt.isEmpty()) return;

        UserEntity target = userOpt.get();

        // Log objesi
        Map<String, Object> log = new HashMap<>();
        log.put("action", "delete");
        log.put("table", "users");
        log.put("recordId", target.getId());
        log.put("timestamp", ZonedDateTime.now().toString());

        // Silinen kullanıcının bilgileri
        Map<String, Object> deletedUser = new HashMap<>();
        deletedUser.put("username", target.getUsername());
        deletedUser.put("role", target.getRole());
        deletedUser.put("isActive", target.isActive());
        deletedUser.put("permissions", target.getPermissions());
        deletedUser.put("createdBy", target.getCreatedBy());
        deletedUser.put("createdAt", target.getCreatedAt());
        deletedUser.put("updatedAt", target.getUpdatedAt());
        log.put("deletedUser", deletedUser);

        // Aktör (silen kişi)
        userRepository.findByUsername(currentUser).ifPresent(actor -> {
            Map<String, Object> actorData = new HashMap<>();
            actorData.put("username", actor.getUsername());
            actorData.put("role", actor.getRole());
            actorData.put("isActive", actor.isActive());
            actorData.put("permissions", actor.getPermissions());
            log.put("actor", actorData);
        });

        try {
            driveService.appendGeneral(log, getMonthlyFileName());
        } catch (Exception e) {
            System.err.println("⚠️ JSON append hatası (delete-user): " + e.getMessage());
        }

        // DB’den gerçekten sil
        userRepository.deleteById(id);
    }

    public UserEntity save(UserEntity user) {
        // GLOBAL GUARD: admin rolü sadece sabit UUID’ye ait olabilir
        if ("admin".equals(user.getRole())) {
            if (user.getId() == null || !user.getId().toString().equals(UserController.ALLOWED_ADMIN_UUID)) {
                throw new IllegalStateException("Sabit UUID harici kimse 'admin' olamaz");
            }
        }

        // Eğer admin ise ve UUID eşleşiyorsa -> tüm izinleri full olarak ata
        if ("admin".equals(user.getRole())
                && user.getId() != null
                && user.getId().toString().equals(UserController.ALLOWED_ADMIN_UUID)) {
            Map<String, Boolean> fullPerms = new HashMap<>();
            fullPerms.put("full", true);
            fullPerms.put("general", true);
            fullPerms.put("regions", true);
            fullPerms.put("content", true);
            fullPerms.put("users", true);
            fullPerms.put("mail", true);
            fullPerms.put("delete", true);
            fullPerms.put("database", true);
            user.setPermissions(fullPerms);
        }

        return userRepository.save(user);
    }

    public boolean isVpnIp(String ip) {
        try {
            String apiKey = System.getenv("VPN_API_KEY"); // ENV'den oku
            if (apiKey == null || apiKey.isBlank()) {
                System.err.println("[WARN] VPN_API_KEY not set; skipping VPN check.");
                return false;
            }
            String url = "https://vpnapi.io/api/" + ip + "?key=" + apiKey;
            HttpURLConnection conn = (HttpURLConnection) URI.create(url).toURL().openConnection();
            conn.setRequestMethod("GET");

            BufferedReader in = new BufferedReader(new InputStreamReader(conn.getInputStream()));
            StringBuilder response = new StringBuilder();
            String inputLine;
            while ((inputLine = in.readLine()) != null) {
                response.append(inputLine);
            }
            in.close();

            return response.toString().contains("\"vpn\":true");
        } catch (Exception e) {
            e.printStackTrace();
            return false;
        }
    }

    public boolean isPrivateIp(String ip) {
        if (ip == null || ip.isBlank()) return false;
        try {
            java.net.InetAddress inet = java.net.InetAddress.getByName(ip);
            return inet.isSiteLocalAddress() || inet.isLoopbackAddress();
        } catch (Exception e) {
            return false;
        }
    }

    public String resolveClientIp(String ip) {
        if (isPrivateIp(ip)) {
            try {
                return getPublicIpFromIpify();
            } catch (Exception e) {
                return ip; // hata olursa mevcut IP
            }
        }
        return ip;
    }

    public String getLocationFromIp(String ip) {
        if (isPrivateIp(ip)) return "Local Network";

        try {
            java.net.URL url = URI.create("https://ipapi.co/" + ip + "/json/").toURL();

            java.io.BufferedReader br = new java.io.BufferedReader(new java.io.InputStreamReader(url.openStream()));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line);
            }
            br.close();

            String json = sb.toString();
            String city = json.replaceAll(".*\"city\":\"([^\"]+)\".*", "$1");
            String region = json.replaceAll(".*\"region\":\"([^\"]+)\".*", "$1");
            String country = json.replaceAll(".*\"country_name\":\"([^\"]+)\".*", "$1");

            return city + ", " + region + ", " + country;
        } catch (Exception e) {
            return "Unknown";
        }
    }

    public String getPublicIpFromIpify() {
        try {
            java.net.URL url = URI.create("https://api.ipify.org").toURL();
            java.io.BufferedReader br = new java.io.BufferedReader(new java.io.InputStreamReader(url.openStream()));
            return br.readLine();
        } catch (Exception e) {
            throw new RuntimeException("Public IP alınamadı", e);
        }
    }

    public String getLocationFromGps(String latStr, String lonStr) {
        try {
            double lat = Double.parseDouble(latStr);
            double lon = Double.parseDouble(lonStr);

            if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;

            java.net.URL url = URI.create(
                    "https://nominatim.openstreetmap.org/reverse?format=json&accept-language=en&lat="
                            + lat + "&lon=" + lon + "&zoom=10&addressdetails=1"
            ).toURL();

            java.net.URLConnection conn = url.openConnection();
            conn.setRequestProperty("User-Agent", "DenizTeknik-Admin/1.0");
            java.io.BufferedReader br = new java.io.BufferedReader(
                    new java.io.InputStreamReader(conn.getInputStream(), java.nio.charset.StandardCharsets.UTF_8)
            );
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
            br.close();

            String json = sb.toString();

            String city = json.replaceAll(".*\"city\"\\s*:\\s*\"([^\"]+)\".*", "$1");
            if (city == null || city.isBlank() || city.equals(json)) {
                city = json.replaceAll(".*\"town\"\\s*:\\s*\"([^\"]+)\".*", "$1");
                if (city == null || city.isBlank() || city.equals(json)) {
                    city = json.replaceAll(".*\"village\"\\s*:\\s*\"([^\"]+)\".*", "$1");
                }
            }
            String country = json.replaceAll(".*\"country\"\\s*:\\s*\"([^\"]+)\".*", "$1");

            if (country != null && !country.isBlank() && city != null && !city.isBlank() && !city.equals(json)) {
                return city + ", " + country;
            } else if (country != null && !country.isBlank()) {
                return country;
            } else {
                return lat + "," + lon;
            }
        } catch (Exception e) {
            return null;
        }
    }

    public void generateAndSendUsernameResetCode(UserEntity user) {
        String code = String.valueOf((int) (Math.random() * 900000 + 100000));
        String codeHash = passwordEncoder.encode(code);
        ZonedDateTime expiry = ZonedDateTime.now().plusMinutes(15);

        user.setUsernameResetCode(codeHash);
        user.setUsernameResetExpiry(expiry);
        userRepository.save(user);

        mailService.sendUsernameResetCode(user.getEmail(), code);
    }

    public boolean verifyUsernameReset(UserEntity user, String rawCode, String rawAnswer) {
        boolean codeOk = user.getUsernameResetCode() != null
                && passwordEncoder.matches(rawCode, user.getUsernameResetCode())
                && ZonedDateTime.now().isBefore(user.getUsernameResetExpiry());
        if (!codeOk) return false;

        if (user.getSecurityQuestion() != null) {
            return rawAnswer != null
                    && passwordEncoder.matches(rawAnswer, user.getSecurityAnswerHash());
        }
        return true;
    }

    public Optional<String> getAdminDriveEmail() {
        return userRepository.findById(UUID.fromString(UserController.ALLOWED_ADMIN_UUID))
                .filter(user -> "admin".equals(user.getRole()))
                .map(UserEntity::getEmail);
    }

    public boolean hasPermission(UserEntity user, String permissionKey) {
        try {
            Map<String, Boolean> perms = user.getPermissions();
            if (perms == null) return false;

            if (perms.getOrDefault("full", false)) {
                return true;
            }
            return perms.getOrDefault(permissionKey, false);
        } catch (Exception e) {
            System.err.println("❌ Permissions parse hatası: " + e.getMessage());
            return false;
        }
    }

    public void generateAndSendSecurityResetCode(UserEntity user) {
        String code = String.valueOf((int) (Math.random() * 900000 + 100000));
        String codeHash = passwordEncoder.encode(code);
        ZonedDateTime expiry = ZonedDateTime.now().plusMinutes(15);

        // username reset alanlarını tekrar kullanıyoruz
        user.setUsernameResetCode(codeHash);
        user.setUsernameResetExpiry(expiry);
        userRepository.save(user);

        mailService.sendSecurityResetCode(user.getEmail(), code);
    }

    public boolean verifySecurityReset(UserEntity user, String rawCode, String rawAnswer) {
        boolean codeOk = user.getUsernameResetCode() != null
                && passwordEncoder.matches(rawCode, user.getUsernameResetCode())
                && ZonedDateTime.now().isBefore(user.getUsernameResetExpiry());
        if (!codeOk) return false;

        if (user.getSecurityQuestion() != null && !user.getSecurityQuestion().isBlank()) {
            return rawAnswer != null && passwordEncoder.matches(rawAnswer, user.getSecurityAnswerHash());
        }
        return true;
    }

    public boolean isPasswordStrong(String pw) {
        if (pw == null) return false;
        return pw.matches("^(?=.*[A-Z])(?=.*\\d)(?=.*[^\\w\\s]).{8,}$");
    }

    public Optional<UserEntity> getTeamLeader(String team) {
        if (team == null || team.isBlank()) return Optional.empty();
        return userRepository.findFirstByTeamAndTeamLeaderTrue(team);
    }

    public Optional<String> getTeamLeaderUsername(String team) {
        return getTeamLeader(team).map(UserEntity::getUsername);
    }

    // === PATH-BASED TEAM HIERARCHY HELPERS ===
    private List<String> splitPath(String s) {
        if (s == null) return List.of();
        String norm = s.trim().replaceAll("\\s*>\\s*", "/"); // " > " veya ">" → "/"
        if (norm.isBlank()) return List.of();
        return Arrays.stream(norm.split("/"))
                .map(String::trim)
                .filter(p -> !p.isBlank())
                .toList();
    }

    /** actor target'ın KESİN atalası mı? (aynı seviye değil, aşağısı) */
    private boolean isStrictAncestorPath(String actorTeam, String targetTeam) {
        List<String> a = splitPath(actorTeam);
        List<String> t = splitPath(targetTeam);
        if (a.isEmpty() || t.isEmpty()) return false;
        if (t.size() <= a.size()) return false; // aynı seviye veya yukarısı → hayır
        for (int i = 0; i < a.size(); i++) {
            if (!a.get(i).equalsIgnoreCase(t.get(i))) return false;
        }
        return true;
    }

    /** actor target'ı yönetebilir mi? root admin → true; değilse strict alt şartı */
    public boolean canManageByPath(UserEntity actor, UserEntity target) {
        if (actor == null || target == null) return false;

        boolean isRootAdmin = "admin".equalsIgnoreCase(actor.getRole())
                && actor.getId()!=null
                && UserController.ALLOWED_ADMIN_UUID.equals(actor.getId().toString());
        if (isRootAdmin) return true;

        if (actor.getId()!=null && actor.getId().equals(target.getId())) return false;

        String actorTeam = actor.getTeam();
        String targetTeam = target.getTeam();
        if (actorTeam == null || actorTeam.isBlank()) return false;
        if (targetTeam == null || targetTeam.isBlank()) return false;

        return isStrictAncestorPath(actorTeam, targetTeam);
    }

    /** actor'un path'inin altındaki TÜM kullanıcılar (kendisi hariç) */
    public List<UserEntity> getSubtreeUsers(UserEntity actor) {
        List<UserEntity> all = userRepository.findAll();
        return all.stream()
                .filter(u -> actor.getId()==null || !actor.getId().equals(u.getId()))
                .filter(u -> canManageByPath(actor, u))
                .collect(Collectors.toList());
    }

    // === END HELPERS ===

    private String normPath(String s) {
        if (s == null) return "";
        String t = s.trim().replaceAll("\\s*>\\s*", "/")
                .replaceAll("/+", "/")
                .replaceAll("^/|/$", "");
        return t;
    }

    public int mergeTeamsPersistently(List<String> rawSources, String rawTarget, String actorUsername) {
        String target = normPath(rawTarget);
        if (target.isBlank()) return 0;

        // normalize + self/duplicate filtre
        List<String> sources = rawSources.stream()
                .map(this::normPath)
                .filter(s -> !s.isBlank())
                .filter(s -> !s.equalsIgnoreCase(target))
                .distinct()
                .toList();

        if (sources.isEmpty()) return 0;

        List<UserEntity> all = userRepository.findAll();
        int changed = 0;

        for (UserEntity u : all) {
            String t = normPath(u.getTeam());
            if (t.isBlank()) continue;

            for (String s : sources) {
                // exact match: "İzmir" → "Ege/İzmir"
                if (t.equalsIgnoreCase(s)) {
                    String newPath = target + "/" + s;
                    if (!t.equals(newPath)) {
                        u.setTeam(newPath);
                        changed++;
                    }
                    break;
                }
                // descendant: "İzmir/Karşıyaka" → "Ege/İzmir/Karşıyaka"
                if (t.length() > s.length()
                        && t.substring(0, s.length()).equalsIgnoreCase(s)
                        && (t.charAt(s.length()) == '/')) {
                    String newPath = target + "/" + t;
                    u.setTeam(newPath);
                    changed++;
                    break;
                }
            }
        }

        if (changed > 0) {
            userRepository.saveAll(all);
            // opsiyonel log
            Map<String, Object> log = new HashMap<>();
            log.put("action", "merge-teams");
            log.put("timestamp", ZonedDateTime.now().toString());
            log.put("sources", sources);
            log.put("target", target);
            log.put("affectedUsers", changed);
            findByUsername(actorUsername).ifPresent(actor -> {
                Map<String, Object> actorMap = new HashMap<>();
                actorMap.put("username", actor.getUsername());
                actorMap.put("role", actor.getRole());
                log.put("actor", actorMap);
            });
            try { driveService.appendGeneral(log, getMonthlyFileName()); } catch (Exception ignore) {}
        }
        return changed;
    }

    // Root admin kontrolü (değişmez kural)
    public boolean isRootAdmin(UserEntity u) {
        if (u == null) return false;
        return "admin".equalsIgnoreCase(u.getRole())
                && "136f45ac-f877-4f39-a93b-4112da5967e0".equalsIgnoreCase(
                u.getId() != null ? u.getId().toString() : "");
    }

    // Kullanıcının takım path'i (örn: "Türkiye/Ege/İzmir")
    public String getTeamPath(UserEntity u) {
        return (u != null && u.getTeam() != null) ? u.getTeam().trim() : null;
    }

    // Liderin (veya herhangi bir kullanıcının) alt ağaçtaki TÜM kullanıcı adları
    public List<String> getUsernamesInTeamSubtree(UserEntity base) {
        String basePath = getTeamPath(base);
        if (basePath == null || basePath.isBlank()) {
            // takımsız lider → sadece kendisi
            return List.of(base.getUsername());
        }
        List<UserEntity> users = userRepository.findByTeamStartingWith(basePath);
        Set<String> set = new HashSet<>();
        for (UserEntity u : users) {
            if (u.getUsername() != null && !u.getUsername().isBlank()) {
                set.add(u.getUsername().trim());
            }
        }
        return new ArrayList<>(set);
    }

    /**
     * Müşteri tablosu görünürlük modu:
     *  - GLOBAL : her şeyi gör/ata
     *  - LEADER : kendi path + alt path’teki kullanıcı(lar)ın müşterileri
     *  - SELF   : sadece kendisi
     *  - NONE   : hiçbiri
     * Önce kalıcı politika tablosunu (override) okur; yoksa lider/eleman fallback’i.
     */
    public enum CustomerPolicyMode { GLOBAL, LEADER, SELF, NONE }

    public CustomerPolicyMode getCustomerPolicyMode(String username) {
        // 1) kullanıcıyı bul
        var opt = findByUsername(username);
        if (opt.isEmpty()) return CustomerPolicyMode.NONE;
        var u = opt.get();

        // 2) root admin → GLOBAL
        if (isRootAdmin(u)) return CustomerPolicyMode.GLOBAL;

        // 3) Kalıcı politika override'ını doğrudan repository'den oku (servise dokunmadan)
        try {
            var polOpt = customerPolicyRepository.findByUserId(u.getId());
            if (polOpt.isPresent()) {
                String m = String.valueOf(polOpt.get().getMode())
                        .trim()
                        .toLowerCase(Locale.ROOT);
                return switch (m) {
                    case "global" -> CustomerPolicyMode.GLOBAL;
                    case "leader" -> CustomerPolicyMode.LEADER;
                    case "self"   -> CustomerPolicyMode.SELF;
                    case "none"   -> CustomerPolicyMode.NONE;
                    default -> Boolean.TRUE.equals(u.isTeamLeader()) ? CustomerPolicyMode.LEADER
                                                                     : CustomerPolicyMode.SELF;
                };
            }
        } catch (Exception ignore) {}

        // 4) Override yoksa eski fallback
        if (Boolean.TRUE.equals(u.isTeamLeader())) return CustomerPolicyMode.LEADER;
        return CustomerPolicyMode.SELF;
    }

    /** Lider için izin temizleyici: sadece ALLOWED_LEADER_PERMS anahtarlarını taşır, full ve diğerlerini drop eder */
public Map<String, Boolean> sanitizeLeaderPerms(Map<String, Boolean> raw) {
    Map<String, Boolean> out = new HashMap<>();
    if (raw == null) return out;
    for (String k : ALLOWED_LEADER_PERMS) {
        Boolean v = raw.get(k);
        if (v != null) out.put(k, v);
    }
    // Lider asla full veremez
    out.put("full", false);
    return out;
}

/** Mevcut izinlere, liderin sadece yetkili olduğu anahtarları uygulayarak merge eder. */
public Map<String, Boolean> mergeLeaderPerms(Map<String, Boolean> current, Map<String, Boolean> requested) {
    Map<String, Boolean> base = current != null ? new HashMap<>(current) : new HashMap<>();
    Map<String, Boolean> filtered = sanitizeLeaderPerms(requested);
    // full kesin kapalı
    base.put("full", false);
    // sadece izin verilen anahtarları güncelle
    for (String k : ALLOWED_LEADER_PERMS) {
        if (filtered.containsKey(k)) base.put(k, filtered.get(k));
    }
    return base;
}



// === BULK: set active/passive (service) ===
public int bulkSetActive(List<UUID> ids, boolean active, String actorUsername) {
    if (ids == null || ids.isEmpty()) return 0;

    List<UserEntity> targets = userRepository.findAllById(ids);
    int updated = 0;

    for (UserEntity u : targets) {
        if (u == null) continue;
        boolean before = u.isActive();
        if (before != active) {
            u.setActive(active);
            updated++;
        }
    }

    if (updated > 0) {
        userRepository.saveAll(targets);

        // Opsiyonel log (Drive’a yaz)
        Map<String, Object> log = new HashMap<>();
        log.put("action", "bulk-set-active");
        log.put("timestamp", ZonedDateTime.now().toString());
        log.put("active", active);
        log.put("count", updated);
        log.put("ids", ids.stream().map(UUID::toString).toList());

        findByUsername(actorUsername).ifPresent(actor -> {
            Map<String, Object> actorMap = new HashMap<>();
            actorMap.put("username", actor.getUsername());
            actorMap.put("role", actor.getRole());
            log.put("actor", actorMap);
        });

        try { driveService.appendGeneral(log, getMonthlyFileName()); } catch (Exception ignore) {}
    }
    return updated;
}
// === PATH helpers altına ekleyin ===
/** path normalizasyonu zaten var: normPath(String) */
public boolean isSameTeamPath(UserEntity a, UserEntity b) {
    String at = normPath(a != null ? a.getTeam() : null);
    String bt = normPath(b != null ? b.getTeam() : null);
    if (at.isBlank() || bt.isBlank()) return false;
    return at.equalsIgnoreCase(bt);
}

/** Liderin görmesi gereken kullanıcılar:
 *  - alt ağaç (mevcut kural)
 *  - aynı takımda olup takım lideri OLMAYANLAR
 *  - kendisi hariç
 */
public List<UserEntity> getLeaderScopeUsers(UserEntity leader) {
    List<UserEntity> all = userRepository.findAll();
    return all.stream()
            .filter(u -> leader.getId()==null || !leader.getId().equals(u.getId()))
            .filter(u -> {
                if (canManageByPath(leader, u)) return true; // alt dal
                // aynı seviye + non-leader
                return isSameTeamPath(leader, u) && !u.isTeamLeader();
            })
            .collect(java.util.stream.Collectors.toList());
}

}
