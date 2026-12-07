package com.denizteknic.backend.service;

import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.*;

@Service
public class ContactExportService {

    private final JdbcTemplate jdbcTemplate;

    @Autowired
    public ContactExportService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // 🔹 Tüm kayıtları tarih sırasıyla al
    public List<Map<String,Object>> fetchAllContacts() {
        String sql = "SELECT * FROM contact_form ORDER BY created_at ASC";
        return jdbcTemplate.queryForList(sql);
    }

    // 🔹 Seçilen kayıtları ID’ye göre sil
    public void deleteContactsByIds(List<Long> ids) {
        if (ids.isEmpty()) return;
        String inSql = String.join(",", Collections.nCopies(ids.size(), "?"));
        jdbcTemplate.update("DELETE FROM contact_form WHERE id IN (" + inSql + ")", ids.toArray());
    }
}
