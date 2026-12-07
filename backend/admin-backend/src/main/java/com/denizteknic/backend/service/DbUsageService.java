package com.denizteknic.backend.service;

import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.Map;

@Service
public class DbUsageService {
    private final WebClient webClient;

    public DbUsageService(WebClient webClient) {
        this.webClient = webClient;
    }

    public Mono<Long> getUsageBytes() {
        // Önce parametreli fonksiyonu dene, olmazsa parametresize düş
        return webClient.post()
                .uri("/rpc/db_usage_bytes_all")
                .bodyValue(Map.of("schema_name", "public"))
                .retrieve()
                .bodyToMono(Long.class)
                .onErrorResume(e -> webClient.post()
                        .uri("/rpc/db_usage_bytes")
                        .retrieve()
                        .bodyToMono(Long.class));
    }
}
