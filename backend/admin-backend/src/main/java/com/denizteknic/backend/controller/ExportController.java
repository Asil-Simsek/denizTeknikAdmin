package com.denizteknic.backend.controller;

import com.denizteknic.backend.model.UserEntity;
import com.denizteknic.backend.service.ContactExportService;
import com.denizteknic.backend.service.DbUsageService;
import com.denizteknic.backend.service.DriveService;
import com.denizteknic.backend.service.PdfExportService;
import com.denizteknic.backend.service.MailService;
import com.denizteknic.backend.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.*;

@RestController
@RequestMapping("/api/export")
public class ExportController {

    private final DriveService driveService;
    private final PdfExportService pdfExportService;
    private final MailService emailService;
    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final ContactExportService contactExportService;
    private final DbUsageService dbUsageService;
private static final long CAPACITY_BYTES = 500L * 1024L * 1024L; // 500 MB


    // Sabit Admin UUID
    private static final UUID ADMIN_UUID = UUID.fromString("136f45ac-f877-4f39-a93b-4112da5967e0");

    public ExportController(DriveService driveService,
                            PdfExportService pdfExportService,
                            MailService emailService,
                            UserService userService,
                            PasswordEncoder passwordEncoder,
                            ContactExportService contactExportService, DbUsageService dbUsageService) {
        this.driveService = driveService;
        this.pdfExportService = pdfExportService;
        this.emailService = emailService;
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.contactExportService = contactExportService;
        this.dbUsageService = dbUsageService;
    }

    // ✅ Yeni ZIP şifresi üret
    @PostMapping("/password/new")
    public Mono<ResponseEntity<Map<String, String>>> generateNewPassword() {
        String zipPassword = generateRandomPassword();
        return Mono.just(ResponseEntity.ok(Map.of("zipPassword", zipPassword)));
    }

    private String generateRandomPassword() {
        int length = 32;
        String chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+";
        StringBuilder sb = new StringBuilder();
        java.security.SecureRandom random = new java.security.SecureRandom();
        for (int i = 0; i < length; i++) {
            sb.append(chars.charAt(random.nextInt(chars.length())));
        }
        return sb.toString();
    }

    // ✅ PDF export ve mail gönderme
    @PostMapping("/pdf/send")
    public Mono<ResponseEntity<Map<String, String>>> exportAndSendPdf(@RequestBody Map<String, Object> body) {
        String rawPassword = (String) body.get("password");
        Object filesObj = body.get("files");

        List<String> fileNames = new ArrayList<>();
        if (filesObj instanceof List<?>) {
            for (Object f : (List<?>) filesObj) {
                if (f instanceof String s) {
                    fileNames.add(s);
                }
            }
        }

        boolean clearAfter = Boolean.TRUE.equals(body.get("clearAfter"));

        try {
            // 🔐 Admin kontrolü
            Optional<UserEntity> adminOpt = userService.findById(ADMIN_UUID);
            if (adminOpt.isEmpty() || !"admin".equals(adminOpt.get().getRole())) {
                return Mono.just(ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("error", "❌ Admin bulunamadı")));
            }
            UserEntity admin = adminOpt.get();

            if (!passwordEncoder.matches(rawPassword, admin.getPasswordHash())) {
                return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("error", "❌ Hatalı şifre")));
            }

            // ✅ Seçilen her dosya için PDF üret
            Map<String, byte[]> pdfMap = new HashMap<>();

            for (String fileName : fileNames) {
                String json = driveService.downloadJson(fileName);

                // 🔎 Debug: JSON uzunluğunu logla
                System.out.println("📂 " + fileName + " boyutu: " + json.length());

                // ✅ PdfExportService ile doğrudan parse + PDF
                byte[] pdf = pdfExportService.generatePdfFromJson(json, fileName);

                // JSON ismini PDF ismine çevir
                String pdfName = fileName.replace(".json", ".pdf");
                pdfMap.put(pdfName, pdf);

                if (clearAfter) {
                    driveService.clearJson(fileName);
                }
            }

            String zipPassword = (String) body.get("zipPassword");
            if (zipPassword == null || zipPassword.isBlank()) {
                return Mono.just(ResponseEntity.badRequest()
                        .body(Map.of("error", "❌ ZIP parolası gönderilmedi")));
            }

            // ✅ PDF’leri şifreli ZIP yap
            byte[] encryptedZip = createEncryptedZip(pdfMap, zipPassword);

            // 📧 Mail gönder
        emailService.sendEncryptedZipToAdmin(
        encryptedZip,
        admin.getEmail(),
        "DenizTeknik-Export.zip"
);


            return Mono.just(ResponseEntity.ok(Map.of(
                    "message", "✅ Seçilen dosyalar ZIP olarak gönderildi",
                    "zipPassword", zipPassword
            )));
        } catch (Exception e) {
            e.printStackTrace();
            return Mono.just(ResponseEntity.internalServerError()
                    .body(Map.of("error", "❌ Export sırasında hata: " + e.getMessage())));
        }
    }

  @PostMapping("/customers/cleanup")
public Mono<ResponseEntity<Map<String, String>>> cleanupCustomers(@RequestBody Map<String, Object> body) {
    String rawPassword = (String) body.get("password");
    String option = (String) body.get("option"); // "customer_full", "customer_half", "customer_quarter"
    String zipPassword = (String) body.get("zipPassword");
    boolean clearAfter = Boolean.TRUE.equals(body.get("clearAfter"));

    try {
        // 🔐 Admin doğrulama
        Optional<UserEntity> adminOpt = userService.findById(ADMIN_UUID);
        if (adminOpt.isEmpty()) {
            return Mono.just(ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error","Admin bulunamadı")));
        }
        UserEntity admin = adminOpt.get();
        if (!passwordEncoder.matches(rawPassword, admin.getPasswordHash())) {
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error","❌ Hatalı şifre")));
        }

        // 1️⃣ DB’den tüm kayıtları çek
        List<Map<String,Object>> allRows = contactExportService.fetchAllContacts();
        if (allRows.isEmpty()) {
            return Mono.just(ResponseEntity.ok(Map.of("message","Tablo boş")));
        }

        // 2️⃣ Tarihe göre sıralı (created_at ASC)
        int size = allRows.size();
        int takeCount = switch (option) {
            case "customer_full" -> size;
            case "customer_half" -> size / 2;
            case "customer_quarter" -> size / 4;
            default -> 0;
        };

        List<Map<String,Object>> selected = allRows.subList(0, takeCount);

        // 3️⃣ Excel üret (özel method ile)
        byte[] excelBytes = pdfExportService.generateContactExcel(selected);

        // 4️⃣ Şifreli ZIP yap
        Map<String, byte[]> fileMap = Map.of("MusteriTablosu.xlsx", excelBytes);
        byte[] encryptedZip = createEncryptedZip(fileMap, zipPassword);

        // 5️⃣ Mail gönder
  emailService.sendEncryptedZipToAdmin(
        encryptedZip,
        admin.getEmail(),
        "MusteriTablosu.zip"
);


        // 6️⃣ clearAfter seçildiyse DB’den sil
        if (clearAfter) {
            List<Long> idsToDelete = selected.stream()
                    .map(r -> ((Number) r.get("id")).longValue())
                    .toList();
            if (!idsToDelete.isEmpty()) {
                contactExportService.deleteContactsByIds(idsToDelete);
            }
        }

        return Mono.just(ResponseEntity.ok(Map.of(
                "message","✅ "+takeCount+" kayıt indirildi" + (clearAfter ? " ve silindi." : "."),
                "zipPassword", zipPassword
        )));
    } catch (Exception e) {
        e.printStackTrace();
        return Mono.just(ResponseEntity.internalServerError()
                .body(Map.of("error","❌ Hata: "+e.getMessage())));
    }
}



    // ✅ Şifreli ZIP oluşturma
  private byte[] createEncryptedZip(Map<String, byte[]> files, String password) throws Exception {
    java.io.File tempZip = java.io.File.createTempFile("report", ".zip");

    try (net.lingala.zip4j.ZipFile zipFile =
                 new net.lingala.zip4j.ZipFile(tempZip, password.toCharArray())) {

        for (Map.Entry<String, byte[]> entry : files.entrySet()) {
            // her dosya için yeni parametre nesnesi
            net.lingala.zip4j.model.ZipParameters params =
                    new net.lingala.zip4j.model.ZipParameters();
            params.setEncryptFiles(true);
            params.setEncryptionMethod(net.lingala.zip4j.model.enums.EncryptionMethod.AES);
            // ZIP İÇİNDE GÖRÜNECEK GERÇEK İSİM
            params.setFileNameInZip(entry.getKey());

            // geçici dosyayı .tmp olarak yaz
            java.io.File tmp = java.io.File.createTempFile("dt-export-", ".tmp");
            java.nio.file.Files.write(tmp.toPath(), entry.getValue());

            zipFile.addFile(tmp, params);
            tmp.deleteOnExit();
        }
    }

    byte[] zipBytes = java.nio.file.Files.readAllBytes(tempZip.toPath());
    tempZip.deleteOnExit();
    return zipBytes;
}

@GetMapping("/db-usage")
public Mono<ResponseEntity<Map<String, Object>>> getDbUsage() {
    return dbUsageService.getUsageBytes()
        .defaultIfEmpty(0L)
        .map(used -> {
            int percent = (int) Math.round(Math.min(100.0, (used * 100.0) / CAPACITY_BYTES));
            Map<String, Object> body = new HashMap<>();
            body.put("totalBytes", used);         // Long
            body.put("capacityBytes", CAPACITY_BYTES); // Long
            body.put("percent", percent);         // Integer
            return ResponseEntity.ok(body);
        })
        .onErrorResume(e -> {
            Map<String, Object> err = new HashMap<>();
            err.put("error", "db-usage failed: " + e.getMessage());
            return Mono.just(ResponseEntity.status(500).body(err));
        });
}


}


