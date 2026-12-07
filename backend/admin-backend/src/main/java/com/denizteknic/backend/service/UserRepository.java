package com.denizteknic.backend.service;

import com.denizteknic.backend.model.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<UserEntity, UUID> {
    // Takım path (örn: "Türkiye/Ege") için alt ağaçtaki tüm kullanıcıları bulur
List<UserEntity> findByTeamStartingWith(String teamPrefix);

    Optional<UserEntity> findByUsername(String username);
    Optional<UserEntity> findByEmail(String email);
    Optional<UserEntity> findByPasswordResetCode(String code);

    List<UserEntity> findByCreatedBy(String createdBy);

    // 👇 Takım için
    List<UserEntity> findByTeam(String team);
    Optional<UserEntity> findFirstByTeamAndTeamLeaderTrue(String team);
}
