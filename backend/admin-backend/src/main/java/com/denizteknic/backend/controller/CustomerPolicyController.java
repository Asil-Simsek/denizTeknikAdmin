package com.denizteknic.backend.controller;

import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.UserService;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/customer-policy")
public class CustomerPolicyController {

    private final JWTUtil jwtUtil;
    private final UserService userService;

    public CustomerPolicyController(JWTUtil jwtUtil, UserService userService) {
        this.jwtUtil = jwtUtil;
        this.userService = userService;
    }

    @GetMapping("/me")
    public Map<String, Object> me(@CookieValue(name = "token", required = false) String token) {
        String username = (token != null && jwtUtil.isTokenValid(token))
                ? jwtUtil.extractUsername(token)
                : null;
        if (username == null || username.isBlank()) {
            return Map.of("mode", "NONE");
        }
        var mode = userService.getCustomerPolicyMode(username);
        return Map.of("mode", mode.name());
    }
}
