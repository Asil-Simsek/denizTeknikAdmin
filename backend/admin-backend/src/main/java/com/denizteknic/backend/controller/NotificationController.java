package com.denizteknic.backend.controller;

import com.denizteknic.backend.service.DriveService;
import com.denizteknic.backend.service.NotificationService;
import com.denizteknic.backend.service.PdfExportService;
import com.denizteknic.backend.service.UserService;

import com.denizteknic.backend.security.JWTUtil;


import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.ContentDisposition;

import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import java.nio.charset.StandardCharsets;
import java.util.Map;


@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

  


   
    private final JWTUtil jwtUtil;          
    private final UserService userService; 
   private final NotificationService service;



public NotificationController(NotificationService service, DriveService driveService, PdfExportService pdfExportService, JWTUtil jwtUtil,
            UserService userService ) {
    this.service = service;

  
      this.userService = userService;
      this.jwtUtil = jwtUtil;
}

@GetMapping
public Flux<Map<String, Object>> getAll(@CookieValue(name = "token", required = false) String token) {
    if (token == null || !jwtUtil.isTokenValid(token)) {
        return Flux.empty();
    }

    String username = jwtUtil.extractUsername(token);

    return userService.findByUsername(username)
            .map(user -> {
                boolean isAdmin = "admin".equalsIgnoreCase(user.getRole());
                return service.getNotificationsForUser(username, isAdmin)
                        // 1) REMINDER tipini tamamen gizle (çan paneli gösterecek)
                        .filter(n -> {
                            String type = String.valueOf(n.getOrDefault("type", "contact"));
                            return !"reminder".equals(type);
                        })
                        // 2) Diğer tipler için mevcut izin filtresi
                        .filter(n -> {
                            String type = String.valueOf(n.getOrDefault("type", "contact"));
                            if ("settings".equals(type)) {
                                return userService.hasPermission(user, "general") || userService.hasPermission(user, "full");
                            }
                            if ("regions".equals(type)) {
                                return userService.hasPermission(user, "regions") || userService.hasPermission(user, "full");
                            }
                            if ("site_content".equals(type)) {
                                return userService.hasPermission(user, "content") || userService.hasPermission(user, "full");
                            }
                            // contact / delete → herkese (recipient filtresi üstte)
                            return true;
                        });
            })
            .orElse(Flux.empty());
}





    @PostMapping
    public Mono<Void> create(@RequestBody Map<String, Object> body) {
        return service.createNotification(
                (String) body.get("message"),
                Long.valueOf(body.get("contactId").toString())
        );
    }

    @PatchMapping("/{id}/read")
    public Mono<Void> markAsRead(@PathVariable String id) {
        return service.markAsRead(id);
    }

    @DeleteMapping("/{id}")
    public Mono<Void> delete(@PathVariable String id) {
        return service.deleteNotification(id);
    }

   

@GetMapping("/export/pdf")
public Mono<ResponseEntity<byte[]>> exportPdfFromDrive() {
    return Mono.fromCallable(() -> {
    
      


        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("DenizTeknikBildirimler.pdf").build());

        return new ResponseEntity<>( headers, HttpStatus.OK);
    });
}




    // ✅ Admin tek bildirim silerse
    @DeleteMapping("/admin/{id}")
    public Mono<Void> deleteByAdmin(
            @PathVariable String id,
            @CookieValue(name = "token", required = false) String token
    ) {
        if (!isAdmin(token)) {
            return Mono.error(new RuntimeException("❌ Yetkisiz erişim"));
        }
        return service.deleteNotificationAsAdmin(id);
    }

   

  

 



private boolean isAdmin(String token) {
    try {
        Claims claims = Jwts.parserBuilder()
                .setSigningKey("denizteknik_secret_key_denizteknik_secret_key"
                        .getBytes(StandardCharsets.UTF_8))
                .build()
                .parseClaimsJws(token)
                .getBody();

        System.out.println("📌 JWT Claims: " + claims);

        String role = (String) claims.get("role");
        String uuid = (String) claims.get("id");

        System.out.println("🔎 role=" + role + " uuid=" + uuid);

        return "admin".equals(role) &&
               "136f45ac-f877-4f39-a93b-4112da5967e0".equals(uuid);
    } catch (Exception e) {
        e.printStackTrace();
        return false;
    }
}


}