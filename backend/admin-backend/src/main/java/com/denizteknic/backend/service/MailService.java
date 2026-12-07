package com.denizteknic.backend.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import jakarta.mail.internet.MimeMessage;

@Service
public class MailService {

    private final JavaMailSender mailSender;

    @Autowired
    public MailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    // 🔹 2FA maili
    public void send2FACode(String toEmail, String code) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(toEmail);
        message.setSubject("Deniz Teknik 2FA Doğrulama Kodu");
        message.setText("Doğrulama kodunuz: " + code + "\nKod 5 dakika geçerlidir.");
        mailSender.send(message);
    }

    // 🔹 Şifre reset maili
    public void sendPasswordResetCode(String toEmail, String code) {
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setTo(toEmail);
        msg.setSubject("Deniz Teknik Şifre Sıfırlama Kodu");
        msg.setText("Şifre sıfırlama kodunuz: " + code + "\nKod 15 dakika geçerlidir.");
        mailSender.send(msg);
    }

    // 🔹 Username reset maili
    public void sendUsernameResetCode(String toEmail, String code) {
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setTo(toEmail);
        msg.setSubject("Deniz Teknik Kullanıcı Adı Değiştirme Kodu");
        msg.setText("Kullanıcı adı değiştirme kodunuz: " + code + "\nKod 15 dakika geçerlidir.");
        mailSender.send(msg);
    }

    // 🔹 Admin'e PDF gönder (email parametreyle gelir)
    public void sendPdfToAdmin(byte[] pdfBytes, String adminEmail) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true);

            helper.setTo(adminEmail);
            helper.setSubject("📋 Deniz Teknik Veri Raporu");
            helper.setText("Merhaba,\n\nİstediğiniz rapor ekte PDF olarak gönderilmiştir.\n\nSaygılar,\nDeniz Teknik");

            helper.addAttachment("Veriler.pdf",
                    new org.springframework.core.io.ByteArrayResource(pdfBytes));

            mailSender.send(message);
            System.out.println("✅ PDF admin mailine gönderildi: " + adminEmail);

        } catch (Exception e) {
            throw new RuntimeException("❌ PDF mail gönderilemedi", e);
        }
    }

    // 🔹 Admin'e şifreli ZIP gönder


public void sendEncryptedZipToAdmin(byte[] zipBytes, String toEmail, String attachmentName) {
    try {
        MimeMessage mime = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(mime, true, java.nio.charset.StandardCharsets.UTF_8.name());
        helper.setTo(toEmail);
        helper.setSubject("Deniz Teknik - Şifreli Export");
        helper.setText("Şifreli ZIP ektedir. Parola 30 sn geçerlidir.", false);

        // ✅ İSİM + MİME TİPİ — kritiktir
        helper.addAttachment(
                (attachmentName == null || attachmentName.isBlank()) ? "export.zip" : attachmentName,
                new ByteArrayResource(zipBytes),
                "application/zip"
        );

        mailSender.send(mime);
    } catch (Exception e) {
        throw new RuntimeException("Mail gönderilemedi", e);
    }
}

// MailService.java
// 🔹 Tek bir müşteriye mail gönder
public void sendMailToCustomer(String to, String subject, String body, List<MultipartFile> attachments) {
    try {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

        helper.setTo(to);
        helper.setSubject(subject);
        helper.setText(body, true);

        if (attachments != null) {
            for (MultipartFile file : attachments) {
                if (file.getSize() > 25 * 1024 * 1024) {
                    throw new RuntimeException("Dosyanız çok büyük: " + file.getOriginalFilename());
                }
                helper.addAttachment(file.getOriginalFilename(), file);
            }
        }

        mailSender.send(message);
    } catch (Exception e) {
        throw new RuntimeException("Mail gönderilemedi", e);
    }
}


// 🔹 Birden fazla müşteriye toplu mail gönder
public void sendBulkMail(List<String> emails,
                         String subject,
                         String body,
                         List<MultipartFile> attachments,
                         List<java.io.File> storedFiles) {
 
    try {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

        helper.setBcc(emails.toArray(new String[0]));
        helper.setSubject(subject);
        helper.setText(body, true);

      if (attachments != null) {
    for (MultipartFile file : attachments) {
        if (file.getSize() > 25 * 1024 * 1024) {
            throw new RuntimeException("Dosyanız çok büyük: " + file.getOriginalFilename());
        }
        helper.addAttachment(file.getOriginalFilename(), file);
    }
}

// Eğer dosyalar temp klasörden geldiyse
if (storedFiles != null) {
    for (java.io.File f : storedFiles) {
        if (f.length() > 25 * 1024 * 1024) {
            throw new RuntimeException("Dosyanız çok büyük: " + f.getName());
        }
        helper.addAttachment(f.getName(), new org.springframework.core.io.FileSystemResource(f));
    }
}


        mailSender.send(message);
    } catch (Exception e) {
        throw new RuntimeException("Toplu mail gönderilemedi", e);
    }
}

// 🔹 Güvenlik sorusu reset maili
public void sendSecurityResetCode(String toEmail, String code) {
    SimpleMailMessage msg = new SimpleMailMessage();
    msg.setTo(toEmail);
    msg.setSubject("Deniz Teknik Güvenlik Sorusu Değiştirme Kodu");
    msg.setText("Güvenlik sorusu değişimi için kodunuz: " + code + "\nKod 15 dakika geçerlidir.");
    mailSender.send(msg);
}

}
