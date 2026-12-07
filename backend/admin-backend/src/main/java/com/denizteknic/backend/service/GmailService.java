package com.denizteknic.backend.service;

import com.google.api.client.googleapis.json.GoogleJsonResponseException;
import com.google.api.services.gmail.Gmail;
import com.google.api.services.gmail.model.ListMessagesResponse;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class GmailService {

    private final Gmail gmail;
    private final String accountEmail;

    public GmailService(GmailClientProvider provider,
                        @Value("${gmail.accountEmail}") String accountEmail) {
        this.gmail = provider.getClient();
        this.accountEmail = accountEmail;
    }

    public static class MailItem {
        public String id;
        public String threadId;
        public String subject;
        public String from;
        public String to;
        public String date;
        public String snippet;
        public boolean outgoing; // bizden giden mi?
    }

    private static Map<String, String> headersToMap(com.google.api.services.gmail.model.Message msg) {
        if (msg == null || msg.getPayload() == null || msg.getPayload().getHeaders() == null) {
            return Collections.emptyMap();
        }
        return msg.getPayload().getHeaders().stream()
                .collect(Collectors.toMap(
                        com.google.api.services.gmail.model.MessagePartHeader::getName,
                        com.google.api.services.gmail.model.MessagePartHeader::getValue,
                        (a, b) -> a, LinkedHashMap::new
                ));
    }

    // Belirli bir e-posta ile olan tüm yazışmaları (gelen+giden) getirir
    public Map<String, Object> listByCounterparty(String email, Integer max, String pageToken) throws Exception {
        long maxResults = (max == null || max <= 0) ? 20 : max;
        String q = "from:" + email + " OR to:" + email;

        ListMessagesResponse resp = gmail.users().messages().list("me")
                .setQ(q)
                .setMaxResults(maxResults)
                .setPageToken(pageToken)
                .execute();

        List<MailItem> items = new ArrayList<>();
        if (resp.getMessages() != null) {
            for (com.google.api.services.gmail.model.Message m : resp.getMessages()) {
                com.google.api.services.gmail.model.Message full = gmail.users()
                        .messages().get("me", m.getId())
                        .setFormat("metadata") // küçük harf doğru
                        .setMetadataHeaders(Arrays.asList("Subject", "From", "To", "Date", "Message-Id"))
                        .execute();

                MailItem it = new MailItem();
                it.id = full.getId();
                it.threadId = full.getThreadId();
                it.snippet = full.getSnippet();

                Map<String, String> headers = headersToMap(full);
                it.subject = headers.getOrDefault("Subject", "(konu yok)");
                it.from = headers.getOrDefault("From", "");
                it.to = headers.getOrDefault("To", "");
                it.date = headers.getOrDefault("Date", "");
          
                // outgoing'i bizim hesapla kıyasla
                it.outgoing = it.from.toLowerCase().contains(accountEmail.toLowerCase());

                items.add(it);
            }
        }

        Map<String, Object> result = new HashMap<>();
        result.put("items", items);
        result.put("nextPageToken", resp.getNextPageToken());
        return result;
    }

    public List<MailItem> getThread(String threadId) throws Exception {
        com.google.api.services.gmail.model.Thread t =
                gmail.users().threads().get("me", threadId).execute();

        List<MailItem> result = new ArrayList<>();
        if (t.getMessages() != null) {
            for (com.google.api.services.gmail.model.Message msg : t.getMessages()) {
                Map<String, String> headers = headersToMap(msg);

                MailItem it = new MailItem();
                it.id = msg.getId();
                it.threadId = msg.getThreadId();
                it.snippet = msg.getSnippet();
                it.subject = headers.getOrDefault("Subject", "(konu yok)");
                it.from = headers.getOrDefault("From", "");
                it.to = headers.getOrDefault("To", "");
                it.date = headers.getOrDefault("Date", "");
                it.outgoing = it.from.toLowerCase().contains(accountEmail.toLowerCase());
                result.add(it);
            }
        }
        return result;
    }

    // ID thread veya message olabilir; otomatik çözer
    public com.google.api.services.gmail.model.Message replyToThreadOrMessage(
            String threadOrMessageId, String to, String subject, String body
    ) throws Exception {
        
        String threadId = threadOrMessageId;
        try {
            // Thread olarak var mı?
            gmail.users().threads().get("me", threadOrMessageId)
                    .setFields("id").execute();
        } catch (GoogleJsonResponseException ex) {
            // Değilse messageId olabilir → message'ı çek, threadId'yi al
            com.google.api.services.gmail.model.Message m =
                    gmail.users().messages().get("me", threadOrMessageId)
                            .setFormat("metadata")
                            .setMetadataHeaders(java.util.List.of("Message-Id", "References", "Subject"))
                            .execute();
            threadId = m.getThreadId();
        }
        return replyToThread(threadId, to, subject, body);
    }

    // Gerçek reply (In-Reply-To / References + threadId)
  // Gerçek reply (In-Reply-To / References + threadId)
public com.google.api.services.gmail.model.Message replyToThread(
        String threadId, String to, String subject, String body
) throws Exception {

    // 1) Alıcıyı güvenli biçimde normalize et
    String toAddr;
    try {
        InternetAddress[] arr = InternetAddress.parse(to, false);
        if (arr.length == 0 || arr[0].getAddress() == null || arr[0].getAddress().isBlank()) {
            throw new IllegalArgumentException("Geçersiz alıcı e-postası.");
        }
        toAddr = arr[0].getAddress().trim();
    } catch (Exception ex) {
        throw new IllegalArgumentException("Geçersiz alıcı e-postası.");
    }

    // 2) Thread'i çek
    com.google.api.services.gmail.model.Thread t =
            gmail.users().threads().get("me", threadId).execute();

    if (t.getMessages() == null || t.getMessages().isEmpty()) {
        throw new IllegalArgumentException("Thread boş veya bulunamadı");
    }

    // En son mesajı bul
    com.google.api.services.gmail.model.Message last =
            t.getMessages().stream()
                    .max(Comparator.comparingLong(m -> Optional
                            .ofNullable(m.getInternalDate()).orElse(0L)))
                    .orElse(t.getMessages().get(0));

    Map<String, String> h = last.getPayload().getHeaders().stream()
            .collect(Collectors.toMap(
                    com.google.api.services.gmail.model.MessagePartHeader::getName,
                    com.google.api.services.gmail.model.MessagePartHeader::getValue,
                    (a, b) -> a, LinkedHashMap::new
            ));

    String lastMsgId = Optional.ofNullable(h.get("Message-Id"))
            .orElse(h.get("Message-ID"));
    String refs = h.get("References");

    // 3) MIME oluştur
    Properties props = new Properties();
    Session session = Session.getInstance(props, null);
    MimeMessage mime = new MimeMessage(session);

    // From: token sahibinin profili
    String me = gmail.users().getProfile("me").execute().getEmailAddress();
    mime.setFrom(new InternetAddress(me));

    // To:
    mime.setRecipients(jakarta.mail.Message.RecipientType.TO, InternetAddress.parse(toAddr, false));

    mime.setSubject(subject != null ? subject : "(no subject)", StandardCharsets.UTF_8.name());
    // HTML istiyorsan: mime.setContent(body != null ? body : "", "text/html; charset=UTF-8");
    mime.setText(body != null ? body : "", StandardCharsets.UTF_8.name());

    // Reply headers
    if (lastMsgId != null && !lastMsgId.isBlank()) {
        mime.setHeader("In-Reply-To", lastMsgId);
        if (refs != null && !refs.isBlank()) {
            if (!refs.contains(lastMsgId)) {
                mime.setHeader("References", refs + " " + lastMsgId);
            } else {
                mime.setHeader("References", refs);
            }
        } else {
            mime.setHeader("References", lastMsgId);
        }
    }

    // 4) Gmail RAW
    ByteArrayOutputStream baos = new ByteArrayOutputStream();
    mime.writeTo(baos);
    String raw = java.util.Base64.getUrlEncoder().withoutPadding()
            .encodeToString(baos.toByteArray());

    com.google.api.services.gmail.model.Message gm =
            new com.google.api.services.gmail.model.Message();
    gm.setRaw(raw);
    gm.setThreadId(threadId);

    // 5) Gönder + anlamlı hata mesajı
    try {
        return gmail.users().messages().send("me", gm).execute();
    } catch (com.google.api.client.googleapis.json.GoogleJsonResponseException ex) {
        String reason = (ex.getDetails() != null ? ex.getDetails().getMessage() : ex.getMessage());
        throw new IllegalArgumentException("Gmail API hatası: " + reason, ex);
    }
}

}





