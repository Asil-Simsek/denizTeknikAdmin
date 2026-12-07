package com.denizteknic.backend.service;

import com.denizteknic.backend.controller.UserController;
import com.denizteknic.backend.model.PermissionApprovalEntity;
import com.denizteknic.backend.model.UserEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class PermissionApprovalService {

    private final PermissionApprovalRepository repo;
    private final UserRepository userRepository;

    public PermissionApprovalService(PermissionApprovalRepository repo, UserRepository userRepository) {
        this.repo = repo;
        this.userRepository = userRepository;
    }

    // Lider talebi oluşturur
  // Lider talebi oluşturur
public PermissionApprovalEntity createGrantMailRequest(UserEntity requester, UserEntity target, String note) {
    // ✅ Aynı (requester, target, "GRANT_MAIL") için maksimum 2 bekleyen talep
    long pending = repo.countByRequesterIdAndTargetUserIdAndAction(
            requester.getId(),
            target.getId(),
            "GRANT_MAIL"
    );
    if (pending >= 2) {
        throw new IllegalStateException("Aynı kullanıcı için en fazla 2 bekleyen mail izni talebiniz olabilir.");
    }

    PermissionApprovalEntity e = new PermissionApprovalEntity();
    e.setRequesterId(requester.getId());
    e.setTargetUserId(target.getId());
    e.setAction("GRANT_MAIL");
    e.setNote(note);
    return repo.save(e);
}


    public List<PermissionApprovalEntity> listPending() {
        return repo.findByStatusOrderByCreatedAtAsc(PermissionApprovalEntity.Status.PENDING);
    }

    @Transactional
    public PermissionApprovalEntity approve(UUID id, UserEntity admin) {
        var e = repo.findById(id).orElseThrow();
        // İşlemi uygula (mail izni ver)
        grantMailPermission(e.getTargetUserId());
        // Kararı yanıt nesnesine yaz
        e.setStatus(PermissionApprovalEntity.Status.APPROVED);
        e.setDecidedAt(ZonedDateTime.now());
        e.setDecidedBy(admin.getUsername());
        // KAYDI SİL (karar anında)
        repo.delete(e);
        return e;
    }

    @Transactional
    public PermissionApprovalEntity reject(UUID id, UserEntity admin) {
        var e = repo.findById(id).orElseThrow();
        e.setStatus(PermissionApprovalEntity.Status.REJECTED);
        e.setDecidedAt(ZonedDateTime.now());
        e.setDecidedBy(admin.getUsername());
        repo.delete(e);
        return e;
    }

    // Basit izin verici: target kullanıcının permissions.map.mail=true yap
    private void grantMailPermission(UUID targetUserId) {
        var opt = userRepository.findById(targetUserId);
        if (opt.isEmpty()) return;
        var u = opt.get();
        var p = u.getPermissions() == null ? new java.util.HashMap<String, Boolean>() : new java.util.HashMap<>(u.getPermissions());
        p.put("mail", true);
        u.setPermissions(p);
        userRepository.save(u);
    }

    // Root admin kontrol yardımcı (isteğe bağlı)
    public static boolean isRoot(UserEntity u) {
        return u != null
            && "admin".equalsIgnoreCase(u.getRole())
            && u.getId()!=null
            && UserController.ALLOWED_ADMIN_UUID.equals(String.valueOf(u.getId()));
    }
}
