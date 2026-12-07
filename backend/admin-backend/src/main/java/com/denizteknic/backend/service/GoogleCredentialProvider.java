package com.denizteknic.backend.service;

import com.google.auth.oauth2.GoogleCredentials;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.FileInputStream;
import java.io.IOException;

@Component
public class GoogleCredentialProvider {

    @Value("${gcp.credentials.file}")
    private String credentialsPath;

    public GoogleCredentials getCredentials() throws IOException {
        try (FileInputStream serviceAccountStream = new FileInputStream(credentialsPath)) {
            return GoogleCredentials.fromStream(serviceAccountStream)
                    .createScoped("https://www.googleapis.com/auth/drive.file");
        }
    }
}
