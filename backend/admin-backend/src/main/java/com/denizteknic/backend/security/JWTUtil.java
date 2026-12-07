package com.denizteknic.backend.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Date;


@Component
public class JWTUtil {

    // Gizli anahtar kodda tutulmaz; application.properties icinde jwt.secret olarak tanimlanir (en az 32 karakter).
    @Value("${jwt.secret}")
    private String secret;

    private Key getSigningKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    // 🔑 Token üretirken username + id + role koy
    public String generateToken(String username, String id, String role, long customExpirationMs) {
        return Jwts.builder()
                .setSubject(username) // sub = kullanıcı adı
                .claim("id", id)      // uuid
                .claim("role", role)  // role
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + customExpirationMs))
                .signWith(getSigningKey(), SignatureAlgorithm.HS256)
                .compact();
    }

    // Token'dan username (sub) al
    public String extractUsername(String token) {
        return getAllClaims(token).getSubject();
    }

    // Token geçerli mi?
    public boolean isTokenValid(String token) {
        try {
            getAllClaims(token);
            return true;
        } catch (JwtException e) {
            return false;
        }
    }

    // Token'daki tüm claim'leri al
    public Claims getAllClaims(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(getSigningKey())
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    // Role ve ID almak için yardımcı metodlar
    public String getRole(String token) {
        return (String) getAllClaims(token).get("role");
    }

    public String getUserId(String token) {
        return (String) getAllClaims(token).get("id");
    }
}
