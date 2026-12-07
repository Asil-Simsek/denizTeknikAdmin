package com.denizteknic.backend.controller;

import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.PermissionApprovalService;
import com.denizteknic.backend.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/permission-approvals")
public class PermissionApprovalController {

    private final PermissionApprovalService svc;
    private final UserService userService;
    private final JWTUtil jwt;

    public PermissionApprovalController(PermissionApprovalService svc, UserService userService, JWTUtil jwt) {
        this.svc = svc;
        this.userService = userService;
        this.jwt = jwt;
    }

    // Admin panel listesi (PENDING)
    @GetMapping
    public ResponseEntity<?> listPending(@CookieValue(name = "token", required = false) String token) {
        if (token == null || !jwt.isTokenValid(token)) return ResponseEntity.status(401).body("Yetkisiz");
        var adminOpt = userService.findByUsername(jwt.extractUsername(token));
        if (adminOpt.isEmpty()) return ResponseEntity.status(401).body("Yetkisiz");

        var admin = adminOpt.get();
        if (!PermissionApprovalService.isRoot(admin)) return ResponseEntity.status(403).body("Sadece root admin");

        // Pending kayıtları çek
        var list = svc.listPending();

        // İlgili tüm userId’leri topla
        Set<UUID> ids = new HashSet<>();
        for (var e : list) {
            if (e.getRequesterId() != null) ids.add(e.getRequesterId());
            if (e.getTargetUserId() != null) ids.add(e.getTargetUserId());
        }

        // Tek seferde kullanıcıları çek → id -> username map
        Map<UUID, String> idToUsername = userService.findAllByIds(ids)
                .stream()
                .filter(u -> u.getId() != null && u.getUsername() != null)
                .collect(java.util.stream.Collectors.toMap(
                        com.denizteknic.backend.model.UserEntity::getId,
                        com.denizteknic.backend.model.UserEntity::getUsername
                ));

        // DTO: username’leri ekleyip dön (null güvenli)
        var dto = list.stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.getId());
            m.put("requesterId", e.getRequesterId());
            m.put("requesterUsername", idToUsername.getOrDefault(e.getRequesterId(), "(unknown)"));
            m.put("targetUserId", e.getTargetUserId());
            m.put("targetUsername", idToUsername.getOrDefault(e.getTargetUserId(), "(unknown)"));
            m.put("action", e.getAction());     // null olabilir, sorun değil
            m.put("note", e.getNote());         // null olabilir, sorun değil
            m.put("createdAt", e.getCreatedAt());
            return m;
        }).toList();

        return ResponseEntity.ok(dto);
    }

    // Onay
    @PatchMapping("/{id}/approve")
    public ResponseEntity<?> approve(@PathVariable UUID id, @CookieValue(name = "token", required = false) String token) {
        if (token == null || !jwt.isTokenValid(token)) return ResponseEntity.status(401).body("Yetkisiz");
        var adminOpt = userService.findByUsername(jwt.extractUsername(token));
        if (adminOpt.isEmpty()) return ResponseEntity.status(401).body("Yetkisiz");
        var admin = adminOpt.get();
        if (!PermissionApprovalService.isRoot(admin)) return ResponseEntity.status(403).body("Sadece root admin");

        var result = svc.approve(id, admin);
        // Kayıt silinmiştir; sadece bilgilendirme döneriz
        return ResponseEntity.ok(Map.of(
                "id", result.getId(),
                "status", "APPROVED"
        ));
    }

    // Ret
    @PatchMapping("/{id}/reject")
    public ResponseEntity<?> reject(@PathVariable UUID id, @CookieValue(name = "token", required = false) String token) {
        if (token == null || !jwt.isTokenValid(token)) return ResponseEntity.status(401).body("Yetkisiz");
        var adminOpt = userService.findByUsername(jwt.extractUsername(token));
        if (adminOpt.isEmpty()) return ResponseEntity.status(401).body("Yetkisiz");
        var admin = adminOpt.get();
        if (!PermissionApprovalService.isRoot(admin)) return ResponseEntity.status(403).body("Sadece root admin");

        var result = svc.reject(id, admin);
        return ResponseEntity.ok(Map.of(
                "id", result.getId(),
                "status", "REJECTED"
        ));
    }

    // Liderin mail izni talebi oluşturması
    @PostMapping("/mail")
    public ResponseEntity<?> requestGrantMail(
            @RequestBody Map<String, Object> body,
            @CookieValue(name = "token", required = false) String token
    ) {
        if (token == null || !jwt.isTokenValid(token)) {
            return ResponseEntity.status(401).body("Yetkisiz");
        }
        var reqOpt = userService.findByUsername(jwt.extractUsername(token));
        if (reqOpt.isEmpty()) return ResponseEntity.status(401).body("Yetkisiz");
        var requester = reqOpt.get();

        // targetUserId beklenir
        Object targetIdObj = body.get("targetUserId");
        if (targetIdObj == null) return ResponseEntity.badRequest().body("targetUserId zorunlu");

        UUID targetId;
        try {
            targetId = UUID.fromString(String.valueOf(targetIdObj));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body("Geçersiz targetUserId");
        }

        var targetOpt = userService.findById(targetId);
        if (targetOpt.isEmpty()) return ResponseEntity.status(404).body("Hedef kullanıcı bulunamadı");
        var target = targetOpt.get();

        String note = String.valueOf(body.getOrDefault("note", "Lider mail izni talebi"));

        try {
            var saved = svc.createGrantMailRequest(requester, target, note);
            return ResponseEntity.ok(Map.of(
                    "id", saved.getId(),
                    "requesterId", saved.getRequesterId(),
                    "targetUserId", saved.getTargetUserId(),
                    "action", saved.getAction(),
                    "note", saved.getNote(),
                    "createdAt", saved.getCreatedAt()
            ));
        } catch (IllegalStateException limit) {
            // ✅ Limit aşıldı → 409
            return ResponseEntity.status(409).body(limit.getMessage());
        }
    }
}
