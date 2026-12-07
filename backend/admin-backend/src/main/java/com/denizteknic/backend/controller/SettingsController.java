package com.denizteknic.backend.controller;

import com.denizteknic.backend.model.SettingsRequest;
import com.denizteknic.backend.service.SettingsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;
import com.denizteknic.backend.security.JWTUtil;
@RestController
@RequestMapping("/api/settings")
@CrossOrigin(origins = "http://localhost:5174") // Admin panelin portu
public class SettingsController {

    @Autowired
    private SettingsService settingsService;
  private final JWTUtil jwtUtil;
      public SettingsController(SettingsService settingsService, JWTUtil jwtUtil) {
        this.settingsService = settingsService;
        this.jwtUtil = jwtUtil;
    }

    @GetMapping
    public Mono<ResponseEntity<SettingsRequest>> getSettings() {
        return settingsService.getSettings()
                .map(ResponseEntity::ok)
                .defaultIfEmpty(ResponseEntity.noContent().build());
    }
@PostMapping
public Mono<ResponseEntity<Void>> updateSettings(
        @RequestBody SettingsRequest request,
        @CookieValue(name = "token", required = false) String token) {

    String currentUser;
    if (token != null && jwtUtil.isTokenValid(token)) {
        currentUser = jwtUtil.extractUsername(token); // ✅ username çıkar
    } else {
        currentUser = "system";
    }

    return settingsService.saveSettings(request, currentUser)
            .thenReturn(ResponseEntity.ok().build());
}




}
