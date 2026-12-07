package com.denizteknic.backend.model;

import jakarta.persistence.*;
import java.time.ZonedDateTime;
import java.util.UUID;

@Entity
@Table(name = "permission_approvals", schema = "public")
public class PermissionApprovalEntity {

    public enum Status { PENDING, APPROVED, REJECTED }

    @Id
    @Column(columnDefinition = "uuid")
    private UUID id;

    @PrePersist
    public void onCreate() {
        if (id == null) id = java.util.UUID.randomUUID();
        if (status == null) status = Status.PENDING;
        if (createdAt == null) createdAt = ZonedDateTime.now();
    }

    @Column(name = "requester_id", nullable = false, columnDefinition = "uuid")
    private UUID requesterId;

    @Column(name = "target_user_id", nullable = false, columnDefinition = "uuid")
    private UUID targetUserId;

    @Column(name = "action", nullable = false, length = 32)
    private String action; // GRANT_MAIL

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 16)
    private Status status = Status.PENDING;

    @Column(name = "note")
    private String note;

    @Column(name = "created_at", nullable = false)
    private ZonedDateTime createdAt;

    @Column(name = "decided_at")
    private ZonedDateTime decidedAt;

    @Column(name = "decided_by")
    private String decidedBy;

    // Getters/Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getRequesterId() { return requesterId; }
    public void setRequesterId(UUID requesterId) { this.requesterId = requesterId; }
    public UUID getTargetUserId() { return targetUserId; }
    public void setTargetUserId(UUID targetUserId) { this.targetUserId = targetUserId; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public ZonedDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(ZonedDateTime createdAt) { this.createdAt = createdAt; }
    public ZonedDateTime getDecidedAt() { return decidedAt; }
    public void setDecidedAt(ZonedDateTime decidedAt) { this.decidedAt = decidedAt; }
    public String getDecidedBy() { return decidedBy; }
    public void setDecidedBy(String decidedBy) { this.decidedBy = decidedBy; }
}
