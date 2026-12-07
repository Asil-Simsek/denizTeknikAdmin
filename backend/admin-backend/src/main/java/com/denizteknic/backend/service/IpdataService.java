package com.denizteknic.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.Map;

@Service
public class IpdataService {

    @Value("${ipdata.api.key}")
    private String apiKey;

    private final WebClient webClient = WebClient.builder().build();

    public Mono<Boolean> isIpBlocked(String ip) {
        String url = "https://api.ipdata.co/" + ip + "?api-key=" + apiKey;

        return webClient.get()
                .uri(url)
                .retrieve()
                .bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                .map(data -> {
                    System.out.println("🔍 [IPDATA] Kontrol edilen IP: " + ip);
                    System.out.println("📡 [IPDATA] API cevabı: " + data);

                    boolean blocked =
                            isTrue(data, "is_tor") ||
                            isTrue(data, "is_proxy") ||
                            isTrue(data, "is_anonymous") ||
                            isTrue(data, "is_known_attacker") ||
                            isTrue(data, "is_known_abuser") ||
                            isTrue(data, "is_threat") ||
                            isTrue(data, "is_bogon");

                    System.out.println("🚫 [IPDATA] IP engellendi mi? " + blocked);
                    return blocked;
                })
                .onErrorResume(ex -> {
                    System.err.println("❌ [IPDATA] API hatası: " + ex.getMessage());
                    return Mono.just(false); // API hata verirse engelleme yapma
                });
    }

    private boolean isTrue(Map<String, Object> data, String key) {
        Object val = data.get(key);
        return val instanceof Boolean && (Boolean) val;
    }
}
