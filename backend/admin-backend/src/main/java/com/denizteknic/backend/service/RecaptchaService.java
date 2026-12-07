package com.denizteknic.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

@Service
public class RecaptchaService {

  @Value("${recaptcha.secret}")
  private String secret;

  private final WebClient wc = WebClient.create();

  // remoteIp ile doğrulama
 public Mono<Boolean> verify(String token, String remoteIp) {
    return wc.post()
      .uri("https://www.google.com/recaptcha/api/siteverify")
      .contentType(MediaType.APPLICATION_FORM_URLENCODED)
      .body(BodyInserters.fromFormData("secret", secret)
                         .with("response", token)
                         .with("remoteip", remoteIp == null ? "" : remoteIp))
      .retrieve()
      .bodyToMono(GoogleResponse.class)
      .map(response -> {
          System.out.println("✅ reCAPTCHA yanıtı: " + response);  // 🔍 log added
          return response.isSuccess();
      });
}
}
