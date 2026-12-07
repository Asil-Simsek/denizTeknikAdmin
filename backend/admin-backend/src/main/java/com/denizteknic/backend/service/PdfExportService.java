package com.denizteknic.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import java.io.ByteArrayOutputStream;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

import java.util.List;
import java.util.Map;
import java.awt.Color;

import com.lowagie.text.Font; 
@Service
public class PdfExportService {

    private final ObjectMapper mapper = new ObjectMapper();

    // TR tarih formatı
    private static final DateTimeFormatter TR_FORMAT =
            DateTimeFormatter.ofPattern("HH:mm:ss - dd/MM/yyyy '(Turkiye Saatiyle GMT+03:00)'");

    // İzin mapping
    private static final Map<String, String> PERM_LABELS = Map.of(
            "full", "Tam Yetki",
            "general", "Iletisim Ayarlari",
            "regions", "Hizmet Bolgeleri",
            "content", "Icerik Yonetimi",
            "users", "Kullanici Hesap Ayarlari",
             "mail", "Mail Gonderme",      // 🔹 EKLENDİ
        "delete", "Silme Islemleri" ,
        "database", "Veri Tabani"
    );

    private String normalizeText(String input) {
        if (input == null) return "";
        return input.replace("İ", "I")
                .replace("ı", "i")
                .replace("Ş", "S")
                .replace("ş", "s")
                .replace("Ğ", "G")
                .replace("ğ", "g")
                .replace("Ü", "U")
                .replace("ü", "u")
                .replace("Ö", "O")
                .replace("ö", "o")
                .replace("Ç", "C")
                .replace("ç", "c");
    }

    private String toYesNo(Object value) {
        if (value instanceof Boolean b) {
            return b ? "Evet" : "Hayir";
        }
        return str(value);
    }
private String n(Object o) { 
    return normalizeText(str(o)); 
}
    private String formatPermissions(Map<?, ?> perms) {
        StringBuilder sb = new StringBuilder();
        for (String key : PERM_LABELS.keySet()) {
            String label = PERM_LABELS.get(key);
            boolean value = perms != null && Boolean.TRUE.equals(perms.get(key));
            sb.append(label).append("=").append(value ? "Evet" : "Hayir").append(", ");
        }
        return sb.toString();
    }

    public byte[] generatePdfFromJson(String jsonContent, String fileName) {
        try {
            List<Map<String, Object>> logs =
                    mapper.readValue(jsonContent, new TypeReference<>() {});
            return generatePdf(logs, fileName);
        } catch (Exception e) {
            e.printStackTrace();
            throw new RuntimeException("JSON parse edilemedi", e);
        }
    }

    public byte[] generatePdf(List<Map<String, Object>> logs, String fileName) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 36, 36, 54, 36);
            PdfWriter.getInstance(doc, baos);
            doc.open();

            String titleText = "Deniz Teknik Raporu\n(" + fileName.replace(".json", "") + ")";
            Paragraph title = new Paragraph(titleText,
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14,Color.RED));
            title.setAlignment(Element.ALIGN_CENTER);
            doc.add(title);
            doc.add(new Paragraph(" "));

for (int i = 0; i < logs.size(); i++) {
    Map<String, Object> log = logs.get(i);
    final String table = str(log.get("table")).trim().toLowerCase(java.util.Locale.ROOT);

    if ("users".equals(table)) {
        renderUserAccountLog(doc, log);
    } else if ("settings".equals(table)) {
        renderSettingsLog(doc, log);
    } else if ("contact_form".equals(table)) {
        renderContactLog(doc, log);
    } else if ("service_regions".equals(table)) {
        renderServiceRegionsLog(doc, log);
    } else if ("site_content".equals(table)) {
        // ⬇️ update/revert before+after çiftini tek başlık altında birleştirir
        i = renderSiteContentLogCombined(doc, logs, i);
    }
}




            doc.close();
            return baos.toByteArray();
        } catch (Exception e) {
            e.printStackTrace();
            throw new RuntimeException("PDF olusturulamadi", e);
        }
    }

    /**
     * Kullanıcı Hesap Yönetimi logunu PDF'e yazar
     */
    private void renderUserAccountLog(Document doc, Map<String, Object> log) throws DocumentException {
        String action = str(log.get("action"));
        String timestamp = str(log.get("timestamp"));

        String formattedTime = timestamp;
        try {
            ZonedDateTime zdt = ZonedDateTime.parse(timestamp);
            formattedTime = zdt.format(TR_FORMAT);
        } catch (Exception ignored) {}

        // INSERT
        if ("insert".equals(action)) {
            Map<?, ?> actor = (Map<?, ?>) log.get("actor");
            Map<?, ?> target = (Map<?, ?>) log.get("target");

            Paragraph header = new Paragraph(
                    normalizeText(str(target.get("username")) + " Eklendi (" + formattedTime + ")"),
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11,Color.RED)
            );
            doc.add(header);

            renderUserSection(doc, "Ekleyen Kullanici", actor);
            renderUserSection(doc, "Eklenen Kullanici", target);

            doc.add(new Paragraph(" "));
        }

        // UPDATE
        if ("update".equals(action)) {
            Map<?, ?> actor = (Map<?, ?>) log.get("actor");
            Map<?, ?> before = (Map<?, ?>) log.get("before");
            Map<?, ?> after = (Map<?, ?>) log.get("after");

            Paragraph header = new Paragraph(
                    normalizeText(str(after.get("username")) + " Guncellendi (" + formattedTime + ")"),
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11,Color.RED)
            );
            doc.add(header);

            renderUserSection(doc, "Guncellemeyi Yapan Kullanici", actor);
            renderUserSection(doc, "Guncellenen Kullanici Oncesi", before);
            renderUserSection(doc, "Guncellenen Kullanici Sonrasi", after);

            doc.add(new Paragraph(" "));
        }

        // DELETE
        if ("delete".equals(action)) {
            Map<?, ?> actor = (Map<?, ?>) log.get("actor");
            Map<?, ?> deletedUser = (Map<?, ?>) log.get("deletedUser");

            Paragraph header = new Paragraph(
                    normalizeText(str(deletedUser.get("username")) + " Silindi (" + formattedTime + ")"),
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11,Color.RED)
            );
            doc.add(header);

            renderUserSection(doc, "Silen Kullanici", actor);
            renderUserSection(doc, "Silinen Kullanici", deletedUser);

            doc.add(new Paragraph(" "));
        }
    }
    private void renderSettingsLog(Document doc, Map<String, Object> log) throws DocumentException {
    String action = str(log.get("action"));
    String timestamp = str(log.get("timestamp"));

    String formattedTime = timestamp;
    try {
        ZonedDateTime zdt = ZonedDateTime.parse(timestamp);
        formattedTime = zdt.format(TR_FORMAT);
    } catch (Exception ignored) {}

    // Başlık rengi kırmızı
    Font redHeader = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, Color.RED);

    if ("update".equals(action)) {
        Map<?, ?> actor = (Map<?, ?>) log.get("actor");
        Map<?, ?> before = (Map<?, ?>) log.get("before");
        Map<?, ?> after = (Map<?, ?>) log.get("after");

        Paragraph header = new Paragraph(
                "Iletisim Ayarlari Guncellendi (" + formattedTime + ")",
                redHeader
        );
        doc.add(header);

        renderActorSection(doc, actor);

        // Önceki bilgiler
        if (before != null) {
            renderSettingsSection(doc, "Guncellenen Iletisim Bilgileri Oncesi", before);
        }

        // Sonraki bilgiler
        if (after != null) {
            renderSettingsSection(doc, "Guncellenen Iletisim Bilgileri Sonrasi", after);
        }

        doc.add(new Paragraph(" "));
    }
}



/**
 * Güncellemeyi yapan kullanıcı (actor) bilgilerini yazar
 */
private void renderActorSection(Document doc, Map<?, ?> actor) throws DocumentException {
    if (actor == null) return;

    doc.add(new Paragraph("• Guncellemeyi Yapan Kullanici:",
            FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));

    doc.add(new Paragraph("   Kullanici Adi: " + normalizeText(str(actor.get("username"))),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Kullanici Rolu: " + str(actor.get("role")),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Hesap Aktif Durumu: " + boolToStr(actor.get("isActive")),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));

    Object permsObj = actor.get("permissions");
    if (permsObj instanceof Map<?, ?> perms) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<?, ?> e : perms.entrySet()) {
            String label = PERM_LABELS.getOrDefault(e.getKey().toString(), e.getKey().toString());
            sb.append(label).append("=").append(boolToStr(e.getValue())).append(", ");
        }
        doc.add(new Paragraph("   Kullanici Yetkileri: " + sb,
                FontFactory.getFont(FontFactory.HELVETICA, 9)));
    }
}

private void renderActorSectionNoActive(Document doc, Map<?, ?> actor) throws DocumentException {
    if (actor == null) return;

    doc.add(new Paragraph("• Guncellemeyi Yapan Kullanici:",
            FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));

    doc.add(new Paragraph("   Kullanici Adi: " + normalizeText(str(actor.get("username"))),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Kullanici Rolu: " + str(actor.get("role")),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));

    // ❌ Bilerek "Hesap Aktif Durumu" YAZMIYORUZ
    // ❌ Yetkiler de bu loglarda yok; gerekirse burada da atlanıyor.
}


/**
 * İletişim bilgilerini (before/after) yazdırır
 */
private void renderSettingsSection(Document doc, String title, Map<?, ?> data) throws DocumentException {
    if (data == null) return;

    doc.add(new Paragraph("• " + title + ":",
            FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));

    doc.add(new Paragraph("   Adres: " + str(data.get("address")),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Telefon: " + str(data.get("phone")),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Email: " + str(data.get("email")),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Vergi No: " + str(data.get("taxNo")),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Mersis No: " + str(data.get("mersisNo")),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
}

private void renderContactLog(Document doc, Map<String, Object> log) throws DocumentException {
    // action normalize
    String action = str(log.get("action")).trim().toLowerCase(java.util.Locale.ROOT);

    // Zaman: kök yoksa actor.logTime'a düş
    String whenRaw = str(log.get("logTime"));
    if (whenRaw.isEmpty()) whenRaw = str(log.get("timestamp"));
    @SuppressWarnings("unchecked")
    Map<String,Object> actor    = (log.get("actor") instanceof Map) ? (Map<String,Object>) log.get("actor") : null;
    if (whenRaw.isEmpty() && actor != null) {
        whenRaw = str(actor.get("logTime"));
    }
    String formattedTime = whenRaw;
    try {
        java.time.ZonedDateTime zdt = java.time.ZonedDateTime.parse(whenRaw);
        formattedTime = zdt.format(TR_FORMAT);
    } catch (Exception ignored) {}

    // Ortak objeler
    @SuppressWarnings("unchecked")
    Map<String,Object> customer = (log.get("customer") instanceof Map) ? (Map<String,Object>) log.get("customer"): null;
    @SuppressWarnings("unchecked")
    Map<String,Object> before   = (log.get("before")  instanceof Map) ? (Map<String,Object>) log.get("before")  : null;
    @SuppressWarnings("unchecked")
    Map<String,Object> after    = (log.get("after")   instanceof Map) ? (Map<String,Object>) log.get("after")   : null;
    @SuppressWarnings("unchecked")
    Map<String,Object> deleted  = (log.get("deleted") instanceof Map) ? (Map<String,Object>) log.get("deleted") : null;


    String actorName = actor != null ? n(actor.get("username")) : "";
Font redHeader = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, Color.RED);

if ("insert".equals(action) && customer != null) {
    String name = n(customer.get("name"));
    Paragraph header = new Paragraph(
        actorName + " adli kullanici " + name + " kaydini OLUSTURDU (" + formattedTime + ")",
        redHeader);

        doc.add(header);

        renderActorSection(doc, actor);
        renderContactSection(doc, "Eklenen Musteri", customer);
        doc.add(new Paragraph(" "));
        return;
    }

    if ("update".equals(action) && (before != null || after != null)) {
     String name = (after != null && after.get("name") != null) ? n(after.get("name"))
           : (before != null ? n(before.get("name")) : "");
Paragraph header = new Paragraph(
    actorName + " adli kullanici " + name + " kaydini GUNCELLEDI (" + formattedTime + ")",
    redHeader);

        doc.add(header);

        renderActorSection(doc, actor);
        if (before != null) renderContactSection(doc, "Guncelleme Oncesi", before);
        if (after  != null) renderContactSection(doc, "Guncelleme Sonrasi", after);
        doc.add(new Paragraph(" "));
        return;
    }

    if ("delete".equals(action) && deleted != null) {
    String name = n(deleted.get("name"));
Paragraph header = new Paragraph(
    actorName + " adli kullanici " + name + " kaydini SILDI (" + formattedTime + ")",
    redHeader);

        doc.add(header);

        renderActorSection(doc, actor);
        renderContactSection(doc, "Silinen Musteri", deleted);
        doc.add(new Paragraph(" "));
    }
}





private void renderContactSection(Document doc, String title, Map<?, ?> data) throws DocumentException {
    if (data == null) return;

    doc.add(new Paragraph("• " + title + ":", FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));

    doc.add(new Paragraph("   Isim: "   + n(data.get("name")),       FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Telefon: "+ n(data.get("phone")),      FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Email: "  + n(data.get("email")),      FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Il: "     + n(data.get("province")),   FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Ilce: "   + n(data.get("district")),   FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Tur: "    + n(data.get("type")),       FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Model: "  + n(data.get("model")),      FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Mesaj: "  + n(data.get("msg")),        FontFactory.getFont(FontFactory.HELVETICA, 9)));

Object price = data.get("price");
doc.add(new Paragraph("   Fiyat: "  + (price == null ? "Belirtilmedi" : n(price)), FontFactory.getFont(FontFactory.HELVETICA, 9)));

doc.add(new Paragraph("   Satis: "  + toYesNo(data.get("sold")),   FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Okundu: " + toYesNo(data.get("read")),   FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Kaynak: " + n(data.get("source")),       FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Eklenme Tarihi: " + n(data.get("created_at")), FontFactory.getFont(FontFactory.HELVETICA, 9)));
doc.add(new Paragraph("   Musteri Notu: " + n(data.get("contact_notes")), FontFactory.getFont(FontFactory.HELVETICA, 9)));

}

/**
 * Boolean değerleri "Evet"/"Hayir" yapar
 */
private String boolToStr(Object obj) {
    if (obj instanceof Boolean b) {
        return b ? "Evet" : "Hayir";
    }
    return str(obj);
}

    private void renderUserSection(Document doc, String title, Map<?, ?> data) throws DocumentException {
        if (data == null) return;

        doc.add(new Paragraph("• " + title + ":",
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));

        doc.add(new Paragraph("   Kullanici Adi: " + normalizeText(str(data.get("username"))),
                FontFactory.getFont(FontFactory.HELVETICA, 9)));
        doc.add(new Paragraph("   Kullanici Rolu: " + normalizeText(str(data.get("role"))),
                FontFactory.getFont(FontFactory.HELVETICA, 9)));
        doc.add(new Paragraph("   Hesap Aktif Durumu: " + toYesNo(data.get("isActive")),
                FontFactory.getFont(FontFactory.HELVETICA, 9)));

        Object permsObj = data.get("permissions");
        Map<?, ?> perms = permsObj instanceof Map<?, ?> ? (Map<?, ?>) permsObj : null;

        doc.add(new Paragraph("   Kullanici Yetkileri: " + formatPermissions(perms),
                FontFactory.getFont(FontFactory.HELVETICA, 9)));
    }

    private String str(Object obj) {
        return obj == null ? "" : obj.toString();
    }

    @SuppressWarnings("unchecked")
private java.util.List<String> parseStringArray(Object v) {
    String s = str(v);
    if (s == null || s.isBlank()) return java.util.List.of();
    try {
        // s örn: ["B1","B2"] gibi bir JSON string
        return mapper.readValue(s, new TypeReference<java.util.List<String>>() {});
    } catch (Exception e) {
        // Emniyetli fallback
        s = s.trim();
        if (s.startsWith("[") && s.endsWith("]")) s = s.substring(1, s.length() - 1);
        if (s.isBlank()) return java.util.List.of();
        String[] parts = s.split("\\s*,\\s*");
        java.util.List<String> out = new java.util.ArrayList<>();
        for (String p : parts) {
            p = p.replaceAll("^\"|\"$", ""); // baş/son tırnakları sil
            out.add(p);
        }
        return out;
    }
}


    public byte[] generateContactExcel(List<Map<String, Object>> rows) throws Exception {
    try (Workbook workbook = new XSSFWorkbook()) {
        Sheet sheet = workbook.createSheet("Müşteri Tablosu");

        // Kolon başlıkları
        String[] headers = {
            "Okunma Durumu", "İsim", "Telefon", "Email",
            "İl/İlçe", "Model", "Fiyat", "Satış",
            "Kaynak", "Eklenme Tarihi"
        };

        Row headerRow = sheet.createRow(0);
        for (int i = 0; i < headers.length; i++) {
            headerRow.createCell(i).setCellValue(headers[i]);
        }

        int rowIdx = 1;
        for (Map<String, Object> data : rows) {
            Row row = sheet.createRow(rowIdx++);

            // Okunma Durumu
            boolean read = Boolean.TRUE.equals(data.get("read"));
            row.createCell(0).setCellValue(read ? "Okundu" : "Okunmadı");

            // İsim
            row.createCell(1).setCellValue(str(data.get("name")));

            // Telefon
            row.createCell(2).setCellValue(str(data.get("phone")));

            // Email
            row.createCell(3).setCellValue(str(data.get("email")));

            // İl/İlçe
            String province = str(data.get("province"));
            String district = str(data.get("district"));
            row.createCell(4).setCellValue(province + " / " + district);

            // Model
            row.createCell(5).setCellValue(str(data.get("model")));

            // Fiyat
            Object priceObj = data.get("price");
            if (priceObj != null) {
                try {
                    double price = Double.parseDouble(priceObj.toString());
                    row.createCell(6).setCellValue(price);
                } catch (NumberFormatException e) {
                    row.createCell(6).setCellValue(str(priceObj));
                }
            } else {
                row.createCell(6).setCellValue("-");
            }

            // Satış
            boolean sold = Boolean.TRUE.equals(data.get("sold"));
            row.createCell(7).setCellValue(sold ? "Satıldı" : "Satılmadı");

            // Kaynak
            row.createCell(8).setCellValue(str(data.get("source")));

            // Eklenme Tarihi
            Object createdAt = data.get("created_at");
            row.createCell(9).setCellValue(createdAt != null ? createdAt.toString() : "-");
        }

        // Otomatik kolon genişliği
        for (int i = 0; i < headers.length; i++) {
            sheet.autoSizeColumn(i);
        }

        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        workbook.write(bos);
        return bos.toByteArray();
    }
}

private void renderServiceRegionsLog(Document doc, Map<String, Object> log) throws DocumentException {


    // 1) action normalize (before/after → update/delete)
  String rawAction = str(log.get("action")).trim().toLowerCase(java.util.Locale.ROOT);
// ❌ "delete_after" satırlarını tamamen atla
if ("delete_after".equals(rawAction)) return;

    String action = switch (rawAction) {
        case "update_before", "update_after" -> "update";
        case "delete_before", "delete_after" -> "delete";
        default -> rawAction; // insert vb.
    };

    // 2) zaman
    String whenRaw = str(log.get("logTime"));
    if (whenRaw.isEmpty()) whenRaw = str(log.get("timestamp"));
    String formattedTime = whenRaw;
    try {
        java.time.ZonedDateTime zdt = java.time.ZonedDateTime.parse(whenRaw);
        formattedTime = zdt.format(TR_FORMAT);
    } catch (Exception ignored) {}

    // 3) actor (bu loglarda sadece username/role var)
    java.util.Map<String,Object> actor = new java.util.HashMap<>();
    if (log.get("username") != null) actor.put("username", log.get("username"));
    if (log.get("role") != null)     actor.put("role",     log.get("role"));

    // 4) bölge verisi (data altında ya da kök anahtarlar)
    @SuppressWarnings("unchecked")
    java.util.Map<String,Object> region =
        (log.get("data") instanceof java.util.Map) ? (java.util.Map<String,Object>) log.get("data")
        : coalesceRegionFromTopLevel(log); // kök anahtarlardan toparla

    String province = region != null ? n(region.get("province")) : "";
    String district = region != null ? n(region.get("district")) : "";
    String actorName = n(actor.get("username"));
    com.lowagie.text.Font redHeader = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, java.awt.Color.RED);

    // 5) başlık + gövde
    if ("insert".equals(action)) {
        Paragraph header = new Paragraph(
            actorName + " adli kullanici " + province + " / " + district + " hizmet bolgesini OLUSTURDU (" + formattedTime + ")",
            redHeader
        );
        doc.add(header);
   renderActorSectionNoActive(doc, actor);

        if (region != null) renderServiceRegionSection(doc, "Eklenen Hizmet Bolgesi", region);
        addOptionalMessage(doc, log);
        doc.add(new Paragraph(" "));
        return;
    }

    if ("update".equals(action)) {
        String statusSuffix = "";
        if (region != null && region.get("enabled") instanceof Boolean b) {
            statusSuffix = b ? " (Durum: Hizmete acildi)" : " (Durum: Hizmet disi)";
        }
        Paragraph header = new Paragraph(
            actorName + " adli kullanici " + province + " / " + district + " hizmet bolgesini GUNCELLEDI (" + formattedTime + ")" + statusSuffix,
            redHeader
        );
        doc.add(header);
   renderActorSectionNoActive(doc, actor);

        // Bu loglar before/after olarak ayrı ayrı geliyor → hangisiyse onu bas
        if ("update_before".equals(rawAction) && region != null) {
            renderServiceRegionSection(doc, "Guncelleme Oncesi", region);
        }
        if ("update_after".equals(rawAction) && region != null) {
            renderServiceRegionSection(doc, "Guncelleme Sonrasi", region);
        }

        addOptionalMessage(doc, log);
        doc.add(new Paragraph(" "));
        return;
    }

    if ("delete".equals(action)) {
        Paragraph header = new Paragraph(
            actorName + " adli kullanici " + province + " / " + district + " hizmet bolgesini SILDI (" + formattedTime + ")",
            redHeader
        );
        doc.add(header);
     renderActorSectionNoActive(doc, actor);

        // delete_before'da data vardır → Silinen Hizmet Bolgesi bas
        if ("delete_before".equals(rawAction) && region != null) {
            renderServiceRegionSection(doc, "Silinen Hizmet Bolgesi", region);
        }

        addOptionalMessage(doc, log); // delete_after'da genelde sadece message olur
        doc.add(new Paragraph(" "));
    }
}

// ========== site_content yardımcıları (YENİ) ==========

@SuppressWarnings("unchecked")
private Map<String,Object> coalesceContentFromLog(Map<String,Object> log) {
    // Normalde data altında geliyor; yine de emniyet
    if (log.get("data") instanceof Map<?,?> m) return (Map<String,Object>) m;
    Map<String,Object> m = new java.util.HashMap<>();
    if (log.get("section") != null) m.put("section", log.get("section"));
    if (log.get("title")   != null) m.put("title",   log.get("title"));
    if (log.get("body")    != null) m.put("body",    log.get("body"));
    return m;
}

private String extractWhen(Map<String,Object> log) {
    String whenRaw = str(log.get("logTime"));
    if (whenRaw.isEmpty()) whenRaw = str(log.get("timestamp"));
    try {
        java.time.ZonedDateTime zdt = java.time.ZonedDateTime.parse(whenRaw);
        return zdt.format(TR_FORMAT);
    } catch (Exception ignored) { return whenRaw; }
}

private String extractSection(Map<String,Object> content) {
    return n(content != null ? content.get("section") : "");
}

private boolean sameSection(Map<String,Object> a, Map<String,Object> b) {
    return extractSection(a).equalsIgnoreCase(extractSection(b));
}

private String contentVerb(String normAction) {
    return switch (normAction) {
        case "insert" -> "OLUSTURDU";
        case "update" -> "GUNCELLEDI";
        case "revert" -> "GERI ALDI";
        default -> normAction.toUpperCase(java.util.Locale.ROOT);
    };
}

private void renderSiteContentHeaderAndActor(Document doc, String user, String role,
                                             String section, String verb, String formattedTime)
        throws DocumentException {
    String headerTxt = n(user) + " adli kullanici "
            + (section.isEmpty() ? "" : (section + " "))
            + "icerigini " + verb + " (" + formattedTime + ")";
    Paragraph header = new Paragraph(
            headerTxt,
            FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, java.awt.Color.RED)
    );
    doc.add(header);

    // Aktör (isActive vs. yazmadan)
    java.util.Map<String,Object> actor = new java.util.HashMap<>();
    actor.put("username", user);
    actor.put("role", role);
    renderActorSectionNoActive(doc, actor);
}

/**
 * site_content loglarını işler. update/revert için before+after'ı
 * TEK başlık + TEK "Guncellemeyi Yapan" altında birleştirir.
 * Dönüş: Tüketilen son index (tek kayıtsa i, çiftse i+1).
 */
private int renderSiteContentLogCombined(Document doc, java.util.List<Map<String,Object>> logs, int i)
        throws DocumentException {

    Map<String,Object> cur = logs.get(i);
    String rawAction = str(cur.get("action")).trim().toLowerCase(java.util.Locale.ROOT);
    String norm = switch (rawAction) {
        case "insert_before", "insert_after" -> "insert";
        case "update_before", "update_after" -> "update";
        case "revert_before", "revert_after" -> "revert";
        default -> rawAction;
    };

    String user = n(cur.get("username"));
    String role = n(cur.get("role"));
    Map<String,Object> curData  = coalesceContentFromLog(cur);
    String section = extractSection(curData);
    String time    = extractWhen(cur);

    Map<String,Object> next = (i + 1 < logs.size()) ? logs.get(i + 1) : null;
    String nextRaw = next != null ? str(next.get("action")).trim().toLowerCase(java.util.Locale.ROOT) : "";
    Map<String,Object> nextData = next != null ? coalesceContentFromLog(next) : null;
    boolean pairable = next != null
            && "site_content".equals(str(next.get("table")).trim().toLowerCase(java.util.Locale.ROOT))
            && sameSection(curData, nextData);

    // ==== INSERT ====
    if ("insert".equals(norm)) {
        // Tek başlık, tek aktör, tek "Eklenen Icerik"
        renderSiteContentHeaderAndActor(doc, user, role, section, contentVerb("insert"), time);
        // insert_before + insert_after ardışıksa veriyi ikisinden de alabiliriz; after genelde son hali taşır
        Map<String,Object> dataToShow =
                ("insert_before".equals(rawAction) && "insert_after".equals(nextRaw) && pairable)
                        ? nextData : curData;

        renderContentPairsSection(doc, "Eklenen Icerik", dataToShow);
        doc.add(new Paragraph(" "));
        if ("insert_before".equals(rawAction) && "insert_after".equals(nextRaw) && pairable) return i + 1;
        return i;
    }

    // ==== UPDATE ====
    if ("update".equals(norm)) {
        if ("update_before".equals(rawAction) && "update_after".equals(nextRaw) && pairable) {
            renderSiteContentHeaderAndActor(doc, user, role, section, contentVerb("update"), time);
            renderContentPairsSection(doc, "Guncelleme Oncesi", curData);
            doc.add(new Paragraph(" "));
            renderContentPairsSection(doc, "Guncelleme Sonrasi", nextData);
            doc.add(new Paragraph(" "));
            return i + 1; // çifti tükettik
        } else {
            renderSiteContentHeaderAndActor(doc, user, role, section, contentVerb("update"), time);
            String block = "update_before".equals(rawAction) ? "Guncelleme Oncesi" : "Guncelleme Sonrasi";
            renderContentPairsSection(doc, block, curData);
            doc.add(new Paragraph(" "));
            return i;
        }
    }

    // ==== REVERT ====
    if ("revert".equals(norm)) {
        if ("revert_before".equals(rawAction) && "revert_after".equals(nextRaw) && pairable) {
            renderSiteContentHeaderAndActor(doc, user, role, section, contentVerb("revert"), time);
            renderContentPairsSection(doc, "Geri Alma Oncesi", curData);
            doc.add(new Paragraph(" "));
            renderContentPairsSection(doc, "Geri Alma Sonrasi", nextData);
            doc.add(new Paragraph(" "));
            return i + 1; // çifti tükettik
        } else {
            renderSiteContentHeaderAndActor(doc, user, role, section, contentVerb("revert"), time);
            String block = "revert_before".equals(rawAction) ? "Geri Alma Oncesi" : "Geri Alma Sonrasi";
            renderContentPairsSection(doc, block, curData);
            doc.add(new Paragraph(" "));
            return i;
        }
    }

    // Diğer beklenmeyen durumlar → tek parça
    renderSiteContentHeaderAndActor(doc, user, role, section, contentVerb(norm), time);
    renderContentPairsSection(doc, "Icerik", curData);
    doc.add(new Paragraph(" "));
    return i;
}


/** Başlık–İçerik çiftlerini sıra numarasına göre eşleştirerek yazdırır. */
private void renderContentPairsSection(Document doc, String title, java.util.Map<?, ?> data) throws DocumentException {
    if (data == null) return;

    String section = n(data.get("section"));
    java.util.List<String> titles = parseStringArray(data.get("title"));
    java.util.List<String> bodies = parseStringArray(data.get("body"));

    doc.add(new Paragraph("• " + title + (section.isEmpty() ? "" : " (" + section + ")") + ":",
            FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));

    // Anonslar: body yok → sadece başlıkları yaz
    if ("anonslar".equalsIgnoreCase(section)) {
        for (int i = 0; i < titles.size(); i++) {
            doc.add(new Paragraph("   #" + (i+1) + " Baslik: " + n(titles.get(i)),
                    FontFactory.getFont(FontFactory.HELVETICA, 9)));
        }
        return;
    }

   int max = Math.max(titles.size(), bodies.size());

 for (int i = 0; i < max; i++) {
    String t = i < titles.size() ? n(titles.get(i)).trim() : "";
    String b = i < bodies.size() ? n(bodies.get(i)).trim() : "";
    if (t.isEmpty() && b.isEmpty()) continue; // tamamen boşsa yazma

    doc.add(new Paragraph("   #" + (i+1) + " Baslik: " + (t.isEmpty() ? "-" : t),
            FontFactory.getFont(FontFactory.HELVETICA, 9)));
    if (!"anonslar".equalsIgnoreCase(section)) {
        doc.add(new Paragraph("      Icerik: " + (b.isEmpty() ? "-" : b),
                FontFactory.getFont(FontFactory.HELVETICA, 9)));
    }
}
}


@SuppressWarnings("unchecked")
private java.util.Map<String,Object> coalesceRegionFromTopLevel(java.util.Map<String,Object> log) {
    boolean any = log.containsKey("id") || log.containsKey("province") || log.containsKey("district") || log.containsKey("enabled");
    if (!any) return null;
    java.util.Map<String,Object> m = new java.util.HashMap<>();
    if (log.get("id") != null)       m.put("id", log.get("id"));
    if (log.get("province") != null) m.put("province", log.get("province"));
    if (log.get("district") != null) m.put("district", log.get("district"));
    if (log.get("enabled") != null)  m.put("enabled", log.get("enabled"));
    return m;
}

private void renderServiceRegionSection(Document doc, String title, java.util.Map<?, ?> data) throws DocumentException {
    if (data == null) return;
    doc.add(new Paragraph("• " + title + ":", FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10)));
    if (data.get("id") != null) {
        doc.add(new Paragraph("   ID: " + n(data.get("id")), FontFactory.getFont(FontFactory.HELVETICA, 9)));
    }
    doc.add(new Paragraph("   Il: "     + n(data.get("province")),  FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Ilce: "   + n(data.get("district")),  FontFactory.getFont(FontFactory.HELVETICA, 9)));
    doc.add(new Paragraph("   Aktif: "  + toYesNo(data.get("enabled")), FontFactory.getFont(FontFactory.HELVETICA, 9)));
}

private void addOptionalMessage(Document doc, java.util.Map<String,Object> log) throws DocumentException {
    String msg = n(log.get("message"));
    if (!msg.isEmpty()) {
        doc.add(new Paragraph("   Mesaj: " + msg, FontFactory.getFont(FontFactory.HELVETICA, 9)));
    }
}

}
