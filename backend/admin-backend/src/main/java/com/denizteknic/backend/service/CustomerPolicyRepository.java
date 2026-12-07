package com.denizteknic.backend.service;

import com.denizteknic.backend.model.CustomerPolicyEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CustomerPolicyRepository extends JpaRepository<CustomerPolicyEntity, UUID> {
    Optional<CustomerPolicyEntity> findByUserId(UUID userId);
    List<CustomerPolicyEntity> findByUserIdIn(Iterable<UUID> userIds);
}
