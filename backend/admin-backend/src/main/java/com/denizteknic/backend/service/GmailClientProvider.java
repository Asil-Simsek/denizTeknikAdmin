package com.denizteknic.backend.service;

import com.google.api.client.googleapis.javanet.GoogleNetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.google.api.client.http.HttpRequestInitializer;
import com.google.api.services.gmail.Gmail;
import com.google.auth.http.HttpCredentialsAdapter;
import com.google.auth.oauth2.UserCredentials;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class GmailClientProvider {

    private final Gmail gmail;

    public GmailClientProvider(
            @Value("${gmail.clientId}") String clientId,
            @Value("${gmail.clientSecret}") String clientSecret,
            @Value("${gmail.refreshToken}") String refreshToken
    ) throws Exception {

        UserCredentials userCreds = UserCredentials.newBuilder()
                .setClientId(clientId)
                .setClientSecret(clientSecret)
                .setRefreshToken(refreshToken)   // scope refresh token içinde
                .build();
userCreds.refreshAccessToken();
     HttpRequestInitializer init = request -> {
    new HttpCredentialsAdapter(userCreds).initialize(request);
    request.setConnectTimeout(30_000);
    request.setReadTimeout(30_000);
};


        this.gmail = new Gmail.Builder(
                GoogleNetHttpTransport.newTrustedTransport(),
                GsonFactory.getDefaultInstance(),
                init
        ).setApplicationName("Deniz Teknik Admin")
         .build();
    }

    public Gmail getClient() {
        return gmail;
    }
}
