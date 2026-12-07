package com.denizteknic.backend.service;

import java.util.Map;
import com.google.gson.*;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

import com.google.api.client.http.ByteArrayContent;
import com.google.api.services.drive.Drive;
import com.google.api.services.drive.model.File;
import com.google.api.services.drive.model.FileList;
import com.google.auth.http.HttpCredentialsAdapter;
import com.google.auth.oauth2.GoogleCredentials;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Service
public class DriveService {

    private static final String APPLICATION_NAME = "Deniz Teknik Admin";

    private static final String DRIVE_FOLDER_ID = "1wpw0QK1BmtbCtV-1RpfuNbnlTjmd01Wr";

    private final Drive drive;

    // ✅ Gson ayarı (ZonedDateTime düzgün yazılsın)
    private static final Gson gson = new GsonBuilder()
            .registerTypeAdapter(ZonedDateTime.class,
                    (JsonSerializer<ZonedDateTime>) (src, typeOfSrc, context) ->
                            new JsonPrimitive(src.format(DateTimeFormatter.ISO_OFFSET_DATE_TIME))
            )
            .create();

    // ✅ Constructor (güvenli dosya yolu çözümü)
    public DriveService(@Value("${gcp.credentials.file}") String credentialsPath) throws Exception {
        java.io.File keyFile = new java.io.File(credentialsPath);

        if (!keyFile.exists()) {
            throw new java.io.FileNotFoundException("Service account key bulunamadı: " + keyFile.getAbsolutePath());
        }

        GoogleCredentials googleCredentials = GoogleCredentials
                .fromStream(new FileInputStream(keyFile))
                .createScoped(List.of("https://www.googleapis.com/auth/drive"));

        this.drive = new Drive.Builder(
                com.google.api.client.googleapis.javanet.GoogleNetHttpTransport.newTrustedTransport(),
                com.google.api.client.json.gson.GsonFactory.getDefaultInstance(),
                new HttpCredentialsAdapter(googleCredentials)
        )
                .setApplicationName(APPLICATION_NAME)
                .build();
    }

    private void ensureLogTime(Map<String, Object> notif) {
        if (!notif.containsKey("logTime")) {
            notif.put("logTime", ZonedDateTime.now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
        }
    }

    // 🔹 Genel append (settings gibi her zaman yazılsın)
    public void appendGeneral(Map<String, Object> newNotif, String fileName) {
        ensureLogTime(newNotif);
        appendInternal(newNotif, fileName, false);
    }

    // 🔹 Contact form append (aynı recordId + action varsa yazılmasın)
    public void appendContactForm(Map<String, Object> newNotif, String fileName) {
        ensureLogTime(newNotif);
        try {
            FileList result = drive.files().list()
                    .setQ("name='" + fileName + "' and '" + DRIVE_FOLDER_ID + "' in parents and trashed=false")
                    .setSpaces("drive")
                    .setFields("files(id, name)")
                    .setSupportsAllDrives(true)
                    .setIncludeItemsFromAllDrives(true)
                    .execute();

            if (result.getFiles().isEmpty()) {
                // 📄 JSON dosyası yoksa oluştur
                File fileMetadata = new File();
                fileMetadata.setName(fileName);
                fileMetadata.setParents(List.of(DRIVE_FOLDER_ID));

                String initialJson = "[" + gson.toJson(newNotif) + "]";
                ByteArrayContent content = new ByteArrayContent(
                        "application/json",
                        initialJson.getBytes(StandardCharsets.UTF_8)
                );
                drive.files().create(fileMetadata, content)
                        .setSupportsAllDrives(true)
                        .setFields("id, parents")
                        .execute();
                System.out.println("✅ Yeni JSON oluşturuldu: " + fileName);
            } else {
                String fileId = result.getFiles().get(0).getId();

                // 📥 JSON indir
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                drive.files().get(fileId).executeMediaAndDownloadTo(baos);
                String existingJson = baos.toString(StandardCharsets.UTF_8);

                JsonArray arr = existingJson.isBlank()
                        ? new JsonArray()
                        : JsonParser.parseString(existingJson).getAsJsonArray();

                // 🔍 Duplicate kontrol (recordId + action)
                String newRecordId = newNotif.containsKey("recordId") ? String.valueOf(newNotif.get("recordId")) : null;
                String newAction = newNotif.containsKey("action") ? String.valueOf(newNotif.get("action")) : null;

                if ("insert".equals(newAction)) {
                    if (newRecordId != null) {
                        boolean exists = false;
                        for (var el : arr) {
                            if (el.getAsJsonObject().has("recordId") &&
                                    el.getAsJsonObject().has("action") &&
                                    newRecordId.equals(el.getAsJsonObject().get("recordId").getAsString()) &&
                                    "insert".equals(el.getAsJsonObject().get("action").getAsString())) {
                                exists = true;
                                break;
                            }
                        }
                        if (exists) {
                            System.out.println("⚠️ Zaten kayıtlı insert, eklenmedi: recordId=" + newRecordId);
                            return;
                        }
                    }
                }

                // ✅ Yeni kaydı ekle
                arr.add(gson.toJsonTree(newNotif));

                // 📤 JSON’u güncelle
                ByteArrayContent content = new ByteArrayContent(
                        "application/json",
                        arr.toString().getBytes(StandardCharsets.UTF_8)
                );
                drive.files().update(fileId, null, content)
                        .setSupportsAllDrives(true)
                        .execute();
                System.out.println("♻️ JSON güncellendi: " + fileName);
            }
        } catch (Exception e) {
            e.printStackTrace();
            throw new RuntimeException("❌ JSON append hatası", e);
        }
    }

    // 🔹 Ortak metod
    private void appendInternal(Map<String, Object> newNotif, String fileName, boolean checkDuplicate) {
        ensureLogTime(newNotif);
        try {
            FileList result = drive.files().list()
                    .setQ("name='" + fileName + "' and '" + DRIVE_FOLDER_ID + "' in parents and trashed=false")
                    .setSpaces("drive")
                    .setFields("files(id, name)")
                    .setSupportsAllDrives(true)
                    .setIncludeItemsFromAllDrives(true)
                    .execute();

            if (result.getFiles().isEmpty()) {
                // 📄 JSON yok → oluştur
                File fileMetadata = new File();
                fileMetadata.setName(fileName);
                fileMetadata.setParents(List.of(DRIVE_FOLDER_ID));

                String initialJson = "[" + gson.toJson(newNotif) + "]";
                ByteArrayContent content = new ByteArrayContent(
                        "application/json",
                        initialJson.getBytes(StandardCharsets.UTF_8)
                );
                drive.files().create(fileMetadata, content)
                        .setSupportsAllDrives(true)
                        .setFields("id, parents")
                        .execute();
                System.out.println("✅ Yeni JSON oluşturuldu: " + fileName);
            } else {
                String fileId = result.getFiles().get(0).getId();

                // 📥 JSON indir
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                drive.files().get(fileId)
                        .setSupportsAllDrives(true)
                        .executeMediaAndDownloadTo(baos);
                String existingJson = baos.toString(StandardCharsets.UTF_8);

                JsonArray arr = existingJson.isBlank()
                        ? new JsonArray()
                        : JsonParser.parseString(existingJson).getAsJsonArray();

                // 🔍 Duplicate kontrol (isteğe bağlı)
                if (checkDuplicate) {
                    String newRecordId = newNotif.containsKey("recordId") ? String.valueOf(newNotif.get("recordId")) : null;
                    if (newRecordId != null) {
                        boolean exists = false;
                        for (var el : arr) {
                            if (el.getAsJsonObject().has("recordId") &&
                                    newRecordId.equals(el.getAsJsonObject().get("recordId").getAsString())) {
                                exists = true;
                                break;
                            }
                        }
                        if (exists) {
                            System.out.println("⚠️ Zaten kayıtlı, eklenmedi: " + newRecordId);
                            return;
                        }
                    }
                }

                // ✅ Yeni kaydı ekle
                arr.add(gson.toJsonTree(newNotif));

                // 📤 JSON’u güncelle
                ByteArrayContent content = new ByteArrayContent(
                        "application/json",
                        arr.toString().getBytes(StandardCharsets.UTF_8)
                );
                drive.files().update(fileId, null, content)
                        .setSupportsAllDrives(true)
                        .execute();
                System.out.println("♻️ JSON güncellendi: " + fileName);
            }
        } catch (Exception e) {
            e.printStackTrace();
            throw new RuntimeException("❌ JSON append hatası", e);
        }
    }

    public String downloadJson(String fileName) {
        try {
            FileList result = drive.files().list()
                    .setQ("name='" + fileName + "' and '" + DRIVE_FOLDER_ID + "' in parents and trashed=false")
                    .setSpaces("drive")
                    .setFields("files(id, name)")
                    .setSupportsAllDrives(true)
                    .setIncludeItemsFromAllDrives(true)
                    .execute();

            if (result.getFiles().isEmpty()) {
                return "[]";
            }

            String fileId = result.getFiles().get(0).getId();
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            drive.files().get(fileId)
                    .setSupportsAllDrives(true)
                    .executeMediaAndDownloadTo(baos);
            return baos.toString(StandardCharsets.UTF_8);

        } catch (Exception e) {
            throw new RuntimeException("❌ JSON download hatası", e);
        }
    }

    public void clearJson(String fileName) {
        try {
            FileList result = drive.files().list()
                    .setQ("name='" + fileName + "' and '" + DRIVE_FOLDER_ID + "' in parents and trashed=false")
                    .setSpaces("drive")
                    .setFields("files(id, name)")
                    .setSupportsAllDrives(true)
                    .setIncludeItemsFromAllDrives(true)
                    .execute();

            if (!result.getFiles().isEmpty()) {
                String fileId = result.getFiles().get(0).getId();

                ByteArrayContent content = new ByteArrayContent(
                        "application/json",
                        "[]".getBytes(StandardCharsets.UTF_8)
                );
                drive.files().update(fileId, null, content)
                        .setSupportsAllDrives(true)
                        .execute();
                System.out.println("🗑️ JSON içeriği temizlendi: " + fileName);
            }
        } catch (Exception e) {
            throw new RuntimeException("❌ JSON temizleme hatası", e);
        }
    }
}
