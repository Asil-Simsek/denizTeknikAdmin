package com.denizteknic.backend.config;

import com.denizteknic.backend.model.UserEntity;
import com.denizteknic.backend.service.UserRepository;
import com.denizteknic.backend.service.UserService;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class BootstrapAdminService {

    private final UserRepository userRepository;
    private final UserService userService;

    private static final UUID ADMIN_UUID = UUID.fromString("136f45ac-f877-4f39-a93b-4112da5967e0");

    @Value("${admin.username:admin}")
    private String adminUsername;

    @Value("${admin.password}")
    private String adminPassword;

    @Value("${admin.email:admin@denizteknik.local}")
    private String adminEmail;

    public BootstrapAdminService(UserRepository userRepository, UserService userService) {
        this.userRepository = userRepository;
        this.userService = userService;
    }

   @PostConstruct
@org.springframework.transaction.annotation.Transactional
public void init() {

        userRepository.findById(ADMIN_UUID)
    .filter(u -> "admin".equals(u.getRole()))
    .ifPresentOrElse(
        u -> System.out.println("ℹ️ Admin mevcut: " + u.getUsername()),
        () -> {

                UserEntity admin = new UserEntity();
                admin.setId(ADMIN_UUID);
                admin.setUsername(adminUsername);
                admin.setEmail(adminEmail);
                admin.setRole("admin");
                admin.setActive(true);

                userService.createUser(admin, adminPassword, "system");


                System.out.println("✅ Admin oluşturuldu (UUID sabit, username: " + adminUsername + ")");
            }
        );
    }
}
