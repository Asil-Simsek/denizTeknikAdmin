package com.denizteknic.backend.service;

import com.denizteknic.backend.controller.UserController;
import com.denizteknic.backend.model.CustomerPolicyEntity;
import com.denizteknic.backend.model.UserEntity;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class CustomerPolicyService {

    private final CustomerPolicyRepository repo;
    private final UserService userService;

    public CustomerPolicyService(CustomerPolicyRepository repo, UserService userService) {
        this.repo = repo;
        this.userService = userService;
    }

    public Optional<CustomerPolicyEntity> get(UUID userId) {
        return repo.findByUserId(userId);
    }

    // CustomerPolicyService.java

public CustomerPolicyEntity upsertForUser(UserEntity requester, UserEntity target, String mode, String note) {
    // Root admin hedefi değiştirilemez (mevcut kural)
    boolean targetIsRoot = "admin".equalsIgnoreCase(target.getRole())
            && target.getId()!=null
            && UserController.ALLOWED_ADMIN_UUID.equals(String.valueOf(target.getId()));
    if (targetIsRoot) {
        throw new IllegalStateException("Root admin politikası değiştirilemez");
    }

    // Yetki matrisi: root admin serbest; lider → sadece alt ağaç (mevcut kurallar)
    boolean requesterIsRoot = "admin".equalsIgnoreCase(requester.getRole())
            && requester.getId()!=null
            && UserController.ALLOWED_ADMIN_UUID.equals(String.valueOf(requester.getId()));
    if (!requesterIsRoot) {
        if (!requester.isTeamLeader()) {
            throw new SecurityException("Bu işlem yalnızca takım liderleri veya root admin içindir");
        }
        if (!userService.canManageByPath(requester, target)) {
            throw new SecurityException("Sadece hiyerarşinizin altındaki kullanıcılar için politika belirleyebilirsiniz");
        }
    }

    // ✨ MODE normalizasyonu + doğrulama
    String normalized = mode == null ? "" : mode.trim().toLowerCase(Locale.ROOT);
    if (!(normalized.equals("leader") || normalized.equals("global") || normalized.equals("self") || normalized.equals("none"))) {
        throw new IllegalArgumentException("Geçersiz politika modu");
    }

    // 🚫 Liderler 'global' veremez (root değilse engelle)
    if (!requesterIsRoot && normalized.equals("global")) {
        throw new SecurityException("Global yetkisi yalnızca root admin tarafından verilebilir");
    }

    CustomerPolicyEntity e = repo.findByUserId(target.getId()).orElseGet(CustomerPolicyEntity::new);
    e.setUserId(target.getId());
    e.setMode(normalized);   // <- normalize edilmiş hali kaydet
    e.setNote(note);
    e.setUpdatedBy(requester.getUsername());

    return repo.save(e);
}


    public void deleteForUser(UserEntity requester, UserEntity target) {
        boolean targetIsRoot = "admin".equalsIgnoreCase(target.getRole())
                && target.getId()!=null
                && UserController.ALLOWED_ADMIN_UUID.equals(String.valueOf(target.getId()));
        if (targetIsRoot) {
            throw new IllegalStateException("Root admin politikası değiştirilemez");
        }

        boolean requesterIsRoot = "admin".equalsIgnoreCase(requester.getRole())
                && requester.getId()!=null
                && UserController.ALLOWED_ADMIN_UUID.equals(String.valueOf(requester.getId()));
        if (!requesterIsRoot) {
            if (!requester.isTeamLeader()) {
                throw new SecurityException("Bu işlem yalnızca takım liderleri veya root admin içindir");
            }
            if (!userService.canManageByPath(requester, target)) {
                throw new SecurityException("Sadece hiyerarşinizin altındaki kullanıcılar için politika silebilirsiniz");
            }
        }

        repo.findByUserId(target.getId()).ifPresent(p -> repo.deleteById(target.getId()));
    }
}
