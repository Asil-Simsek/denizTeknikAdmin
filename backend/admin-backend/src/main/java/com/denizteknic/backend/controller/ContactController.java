package com.denizteknic.backend.controller;

import com.denizteknic.backend.model.Contact;
import com.denizteknic.backend.security.JWTUtil;
import com.denizteknic.backend.service.ContactService;
import com.denizteknic.backend.service.MailService;
import reactor.core.publisher.Mono;
import org.springframework.http.codec.multipart.FilePart;
import org.springframework.http.codec.multipart.FormFieldPart;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.io.IOException;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import reactor.core.publisher.Flux;
import java.util.List;
import java.util.Map;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/contact")
public class ContactController {
  private final JWTUtil jwtUtil;
    private final ContactService contactService;
 private final MailService mailService;
    public ContactController(ContactService contactService,JWTUtil jwtUtil,MailService mailService) {
        this.contactService = contactService;
         this.jwtUtil = jwtUtil;
                 this.mailService = mailService;
    }

  @GetMapping
public Flux<Contact> getAll(
        @CookieValue(name = "token", required = false) String token
) {
    String currentUser = null;
    if (token != null && jwtUtil.isTokenValid(token)) {
        currentUser = jwtUtil.extractUsername(token);
    }
    if (currentUser == null || currentUser.isBlank()) {
        // kimlik yoksa hiçbir şey döndürme
        return Flux.empty();
    }
    return contactService.getAllContacts(currentUser);
}


    @PatchMapping("/{id}")
public Mono<Contact> update(
        @PathVariable Long id,
        @RequestBody Map<String, Object> updates,
        @CookieValue(name = "token", required = false) String token
) {
    String currentUser = jwtUtil.extractUsername(token); // 👈 burada
    return contactService.updateContact(id, updates, currentUser);
}

@DeleteMapping("/{id}")
public Mono<Contact> delete(
        @PathVariable Long id,
        @CookieValue(name = "token", required = false) String token
) {
    String currentUser = jwtUtil.extractUsername(token);
    return contactService.deleteContact(id, currentUser);
}



@GetMapping("/{id}")
public Mono<Contact> getOne(@PathVariable Long id) {
    return contactService.getContactById(id);
}


    @PostMapping
public Mono<Contact> create(
        @RequestBody Contact contact,
        @CookieValue(name = "token", required = false) String token
) {
   String currentUser = (token != null && jwtUtil.isTokenValid(token))
            ? jwtUtil.extractUsername(token)
            : null;

    System.out.println("📥 Gelen POST verisi: " + contact);

    return contactService.createContact(contact, currentUser)
            .doOnSuccess(c -> System.out.println("✅ Supabase kayıt başarılı: " + c))
            .doOnError(e -> {
                System.err.println("❌ Supabase kayıt HATASI:");
                e.printStackTrace();
            });
}


    // 🔹 Tek müşteriye mail gönder
// 🔹 Tek müşteriye mail gönder
// 🔹 Tek müşteriye mail gönder (multipart + FormFieldPart güvenli)
@PostMapping(value = "/{id}/send-email", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
public Mono<ResponseEntity<String>> sendEmailToOne(
        @PathVariable Long id,
        @RequestPart("subject") FormFieldPart subjectPart,                         // ✅
        @RequestPart("body")    FormFieldPart bodyPart,                            // ✅
        @RequestPart(value = "attachments", required = false) MultipartFile[] attachments, // opsiyonel (kullanmasan da dursun)
        @RequestPart(value = "storedFiles", required = false) List<FormFieldPart> storedFilesParts // ✅
) {
    final String subject = subjectPart.value();
    final String body    = bodyPart.value();

    // storedFiles text part'larından isimleri al
    java.util.List<String> storedNames = (storedFilesParts == null)
            ? java.util.Collections.emptyList()
            : storedFilesParts.stream().map(FormFieldPart::value).toList();

    // tmp klasörden dosya nesnelerini hazırla
    java.util.List<java.io.File> storedFilesList = new java.util.ArrayList<>();
    if (!storedNames.isEmpty()) {
        String uploadDir = System.getProperty("java.io.tmpdir") + "/denizteknik-uploads/";
        for (String name : storedNames) {
            storedFilesList.add(new java.io.File(uploadDir, name));
        }
    }

    java.util.List<org.springframework.web.multipart.MultipartFile> attachList =
            (attachments != null ? java.util.Arrays.asList(attachments) : java.util.Collections.emptyList());

    // MailService'te zaten bulk var; tekliyi de oradan yürüterek storedFiles'ı da desteklemiş oluruz:
    return contactService.getContactById(id)
            .flatMap(c -> {
                mailService.sendBulkMail(
                        java.util.List.of(c.getEmail()),
                        subject,
                        body,
                        attachList,
                        storedFilesList
                );
                return Mono.just(ResponseEntity.ok("Mail gönderildi: " + c.getEmail()));
            })
            .switchIfEmpty(Mono.just(ResponseEntity.notFound().build()));
}


// 🔹 Dosya yükleme (önizleme için)
@PostMapping(value = "/upload-attachment", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
public Mono<ResponseEntity<?>> uploadAttachment(@RequestPart("file") FilePart file) {
    try {
        String uploadDir = System.getProperty("java.io.tmpdir") + "/denizteknik-uploads/";
        Path dir = Paths.get(uploadDir);
        Files.createDirectories(dir);

        // Dosya adı
        String originalName = file.filename();
        Path target = dir.resolve(originalName);

        // WebFlux'ta kaydetme
        return file.transferTo(target)
                .then(Mono.fromSupplier(() -> {
                    try {
                        long size = Files.size(target);
                        if (size > 25L * 1024 * 1024) {
                            try { Files.deleteIfExists(target); } catch (IOException ignored) {}
                            return ResponseEntity.badRequest().body("❌ Dosya 25 MB'dan büyük: " + originalName);
                        }
                    } catch (IOException e) {
                        return ResponseEntity.badRequest().body("❌ Boyut okunamadı: " + e.getMessage());
                    }

                    // FE için JSON dön
                    return ResponseEntity.ok(Map.of(
                            "originalName", originalName,
                            "storedName", target.getFileName().toString()
                    ));
                }));

    } catch (Exception e) {
        return Mono.just(ResponseEntity.badRequest().body("❌ Yüklenemedi: " + e.getMessage()));
    }
}
// 🔹 Toplu mail gönder (WebFlux - multipart güvenli)
@PostMapping(value = "/send-bulk-email", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
public Mono<ResponseEntity<String>> sendBulkEmail(
        @RequestPart("recipients") FormFieldPart recipientsPart,                 // <-- FormFieldPart
        @RequestPart("subject")    FormFieldPart subjectPart,                    // <-- FormFieldPart
        @RequestPart("body")       FormFieldPart bodyPart,                       // <-- FormFieldPart
        @RequestPart(value = "attachments", required = false) MultipartFile[] attachments,
        @RequestPart(value = "storedFiles", required = false) List<FormFieldPart> storedFilesParts
) {
    // JSON string -> List<String>
    java.util.List<String> recipients;
    try {
        recipients = new com.fasterxml.jackson.databind.ObjectMapper()
                .readValue(recipientsPart.value(),
                        new com.fasterxml.jackson.core.type.TypeReference<java.util.List<String>>() {});
    } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
        return Mono.just(ResponseEntity.badRequest().body("recipients parse edilemedi"));
    }

    final String subject = subjectPart.value();
    final String body    = bodyPart.value();

    // storedFiles text part'larından isimleri al
    java.util.List<String> storedNames = (storedFilesParts == null)
            ? java.util.Collections.emptyList()
            : storedFilesParts.stream().map(FormFieldPart::value).toList();

    // tmp klasörden dosyaları hazırla
    java.util.List<java.io.File> storedFilesList = new java.util.ArrayList<>();
    if (!storedNames.isEmpty()) {
        String uploadDir = System.getProperty("java.io.tmpdir") + "/denizteknik-uploads/";
        for (String name : storedNames) {
            storedFilesList.add(new java.io.File(uploadDir, name));
        }
    }

    // Mail gönder
    mailService.sendBulkMail(
            recipients,
            subject,
            body,
            (attachments != null ? java.util.Arrays.asList(attachments) : java.util.Collections.emptyList()),
            storedFilesList
    );

    return Mono.just(ResponseEntity.ok("Mail gönderildi"));
}

}