package com.denizteknic.backend.service;

import com.denizteknic.backend.model.PermissionApprovalEntity;
import com.denizteknic.backend.model.PermissionApprovalEntity.Status;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PermissionApprovalRepository extends JpaRepository<PermissionApprovalEntity, UUID> {
    List<PermissionApprovalEntity> findByStatusOrderByCreatedAtAsc(Status status);
     long countByRequesterIdAndTargetUserIdAndAction(UUID requesterId, UUID targetUserId, String action);
}

