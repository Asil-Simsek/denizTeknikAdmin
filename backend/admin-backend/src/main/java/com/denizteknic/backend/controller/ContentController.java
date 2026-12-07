package com.denizteknic.backend.controller;

import com.denizteknic.backend.model.ContentRequest;
import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.ContentService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/api/content")
@CrossOrigin(origins = "http://localhost:5174")
public class ContentController {

    private final ContentService contentService;
    private final JWTUtil jwtUtil;

    public ContentController(ContentService contentService, JWTUtil jwtUtil) {
        this.contentService = contentService;
        this.jwtUtil = jwtUtil;
    }

    // 📌 CREATE
    @PostMapping
    public Mono<ResponseEntity<Void>> createContent(
            @RequestBody ContentRequest request,
            @CookieValue(name = "token", required = false) String token) {

        String currentUser = (token != null && jwtUtil.isTokenValid(token))
                ? jwtUtil.extractUsername(token)
                : "system";

        return contentService.createContent(request, currentUser)
                .thenReturn(ResponseEntity.ok().build());
    }

    // 📌 GET
    @GetMapping
    public Mono<ResponseEntity<Object>> getAllContent() {
        return contentService.getAllContent()
                .map(json -> {
                    try {
                        return ResponseEntity.ok(new org.json.JSONArray(json).toList());
                    } catch (Exception e) {
                        return ResponseEntity.internalServerError().body("JSON parse hatası");
                    }
                });
    }

    // 📌 UPDATE
    @PatchMapping("/update")
    public Mono<ResponseEntity<Void>> updateContent(
            @RequestBody ContentRequest request,
            @CookieValue(name = "token", required = false) String token) {

        String currentUser = (token != null && jwtUtil.isTokenValid(token))
                ? jwtUtil.extractUsername(token)
                : "system";

        return contentService.updateContent(request, currentUser)
                .thenReturn(ResponseEntity.ok().build());
    }

    // 📌 REVERT
    @PatchMapping("/revert")
    public Mono<ResponseEntity<Void>> revertContent(
            @RequestParam String section,
            @CookieValue(name = "token", required = false) String token) {

        String currentUser = (token != null && jwtUtil.isTokenValid(token))
                ? jwtUtil.extractUsername(token)
                : "system";

        return contentService.revertContent(section, currentUser)
                .thenReturn(ResponseEntity.ok().build());
    }
}
