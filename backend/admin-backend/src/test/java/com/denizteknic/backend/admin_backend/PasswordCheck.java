package com.denizteknic.backend.admin_backend;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

public class PasswordCheck {
    public static void main(String[] args) {
        String raw = "SuperSecret123"; // denemek istediğin düz parola
        String hash = "$2a$10$rihBqCeiWaqe6fGkrFnnvuFFP8nLL.0hBV.2DjNV2OgXeB5zwRPtO";

        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        boolean result = encoder.matches(raw, hash);
        System.out.println("Parola doğru mu? " + result);
    }
}
