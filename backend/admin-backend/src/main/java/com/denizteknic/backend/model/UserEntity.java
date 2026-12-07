    package com.denizteknic.backend.model;

    import jakarta.persistence.*;
    import java.time.ZonedDateTime;
    import java.util.HashMap;
    import java.util.Map;
    import java.util.UUID;
    import org.hibernate.annotations.GenericGenerator;

    import com.denizteknic.backend.coverter.PermissionsConverter;
    import com.fasterxml.jackson.annotation.JsonProperty;

    @Entity
    @Table(name = "users", schema = "public")
    public class UserEntity {
    public UserEntity() {}
        @Id
        @GeneratedValue(generator = "UUID")
        @GenericGenerator(
            name = "UUID",
            strategy = "org.hibernate.id.UUIDGenerator"
        )
        @Column(columnDefinition = "uuid", updatable = false, nullable = false)
        private UUID id;
    @Column
    private String role;
        @Column(nullable = false, unique = true)
        private String username;
    @Column(name = "created_by")
    private String createdBy;

    public String getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(String createdBy) {
        this.createdBy = createdBy;
    }

        @Column(name = "password_hash", nullable = false)
        private String passwordHash;

        @Column
        private String email;

        @Column(name = "security_question")
        private String securityQuestion;

        @Column(name = "security_answer_hash")
        private String securityAnswerHash;

        @Column(name = "twofa_code")
        private String twoFACode;

        @Column(name = "twofa_expiry")
        private ZonedDateTime twoFAExpiry;

        @Column(name = "is_active", nullable = false)
        private boolean isActive;

        @Column(name = "created_at", nullable = false)
        private ZonedDateTime createdAt;

        @Column(name = "updated_at", nullable = false)
        private ZonedDateTime updatedAt;


        @Column(name = "password_reset_code")
        private String passwordResetCode;

        @Column(name = "password_reset_expiry")
        private ZonedDateTime passwordResetExpiry;

        public UUID getId() {
            return id;
        }
@Column(name = "username_reset_code")
private String usernameResetCode;

@Column(name = "username_reset_expiry")
private ZonedDateTime usernameResetExpiry;

public String getUsernameResetCode() {
    return usernameResetCode;
}

public void setUsernameResetCode(String usernameResetCode) {
    this.usernameResetCode = usernameResetCode;
}

public ZonedDateTime getUsernameResetExpiry() {
    return usernameResetExpiry;
}

public void setUsernameResetExpiry(ZonedDateTime usernameResetExpiry) {
    this.usernameResetExpiry = usernameResetExpiry;
}

        public void setId(UUID id) {
            this.id = id;
        }

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getPasswordHash() {
            return passwordHash;
        }

        public void setPasswordHash(String passwordHash) {
            this.passwordHash = passwordHash;
        }

        public String getEmail() {
            return email;
        }

        public void setEmail(String email) {
            this.email = email;
        }

        public String getSecurityQuestion() {
            return securityQuestion;
        }

        public void setSecurityQuestion(String securityQuestion) {
            this.securityQuestion = securityQuestion;
        }

        public String getSecurityAnswerHash() {
            return securityAnswerHash;
        }

        public void setSecurityAnswerHash(String securityAnswerHash) {
            this.securityAnswerHash = securityAnswerHash;
        }

        public String getTwoFACode() {
            return twoFACode;
        }

        public void setTwoFACode(String twoFACode) {
            this.twoFACode = twoFACode;
        }

        public ZonedDateTime getTwoFAExpiry() {
            return twoFAExpiry;
        }

        public void setTwoFAExpiry(ZonedDateTime twoFAExpiry) {
            this.twoFAExpiry = twoFAExpiry;
        }

        public boolean isActive() {
            return isActive;
        }

        public void setActive(boolean isActive) {
            this.isActive = isActive;
        }

        public ZonedDateTime getCreatedAt() {
            return createdAt;
        }

        public void setCreatedAt(ZonedDateTime createdAt) {
            this.createdAt = createdAt;
        }

        public ZonedDateTime getUpdatedAt() {
            return updatedAt;
        }

        public void setUpdatedAt(ZonedDateTime updatedAt) {
            this.updatedAt = updatedAt;
        }

        @PrePersist
        protected void onCreate() {
            this.createdAt = ZonedDateTime.now();
            this.updatedAt = this.createdAt;
        }

        @PreUpdate
        protected void onUpdate() {
            this.updatedAt = ZonedDateTime.now();
        }

        // password reset code
    public String getPasswordResetCode() {
        return passwordResetCode;
    }
    public void setPasswordResetCode(String passwordResetCode) {
        this.passwordResetCode = passwordResetCode;
    }

    // password reset expiry
    public ZonedDateTime getPasswordResetExpiry() {
        return passwordResetExpiry;
    }
    public void setPasswordResetExpiry(ZonedDateTime passwordResetExpiry) {
        this.passwordResetExpiry = passwordResetExpiry;
    }




    @Convert(converter = PermissionsConverter.class)
    @Column(name = "permissions")
    private Map<String, Boolean> permissions;


    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public Map<String, Boolean> getPermissions() {
        return permissions;
    }

    public void setPermissions(Map<String, Boolean> permissions) {
        this.permissions = permissions;
    }


    @Transient
    @JsonProperty("permissionsMap")
    private Map<String, Boolean> permissionsMap;


    @PostLoad
    private void loadPermissionsMap() {
        if (this.permissions != null) {
            try {
            
            this.permissionsMap = this.permissions != null ? new HashMap<>(this.permissions) : new HashMap<>();

            } catch (Exception e) {
                this.permissionsMap = new HashMap<>();
            }
        }
    }

    public void setPermissionsMap(Map<String, Boolean> permissionsMap) {
        try {
        this.permissions = permissionsMap;

            this.permissionsMap = permissionsMap;
        } catch (Exception e) {
            this.permissionsMap = new HashMap<>();
        }
    }
    @Column(name = "last_ip")
    private String lastIp;

    @Column(name = "device_name")
    private String deviceName;

    @Column(name = "last_online")
    private ZonedDateTime lastOnline;

    // Getter / Setter
    public String getLastIp() { return lastIp; }
    public void setLastIp(String lastIp) { this.lastIp = lastIp; }

    public String getDeviceName() { return deviceName; }
    public void setDeviceName(String deviceName) { this.deviceName = deviceName; }

    public ZonedDateTime getLastOnline() { return lastOnline; }
    public void setLastOnline(ZonedDateTime lastOnline) { this.lastOnline = lastOnline; }
 

    @Column(name = "location")
    private String location;


    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
@Column(name = "last_offline")
private ZonedDateTime lastOffline;


@Column(name = "push_endpoint")
private String pushEndpoint;

@Column(name = "push_p256dh")
private String pushP256dh;

@Column(name = "push_auth")
private String pushAuth;

public String getPushEndpoint() { return pushEndpoint; }
public void setPushEndpoint(String pushEndpoint) { this.pushEndpoint = pushEndpoint; }
public String getPushP256dh() { return pushP256dh; }
public void setPushP256dh(String pushP256dh) { this.pushP256dh = pushP256dh; }
public String getPushAuth() { return pushAuth; }
public void setPushAuth(String pushAuth) { this.pushAuth = pushAuth; }

// Bildirim tercihleri
@Column(name = "push_bg_pref", length = 16)
private String pushBgPref = "1h";


@Column(name = "push_bg_next_at")
private ZonedDateTime pushBgNextAt;

public String getPushBgPref() { return pushBgPref; }
public void setPushBgPref(String pushBgPref) { this.pushBgPref = pushBgPref; }

public ZonedDateTime getPushBgNextAt() { return pushBgNextAt; }
public void setPushBgNextAt(ZonedDateTime pushBgNextAt) { this.pushBgNextAt = pushBgNextAt; }

public ZonedDateTime getLastOffline() {
    return lastOffline;
}

public void setLastOffline(ZonedDateTime lastOffline) {
    this.lastOffline = lastOffline;
}


@Column(name = "team")
private String team;

@Column(name = "is_team_leader", nullable = false)
private boolean teamLeader = false;

public String getTeam() { return team; }
public void setTeam(String team) { this.team = team; }

public boolean isTeamLeader() { return teamLeader; }
public void setTeamLeader(boolean teamLeader) { this.teamLeader = teamLeader; }
    }
