package com.denizteknic.backend.service;

// ReminderDispatcher.java
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.denizteknic.backend.model.ReminderQueueRow;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class ReminderDispatcher {

  private final JdbcTemplate jdbc;
  private final NotificationService notificationService;

  @Value("${reminders.dispatch.enabled:true}")
  private boolean enabled;

  @Value("${reminders.dispatch.batch-size:200}")
  private int batchSize;

  public ReminderDispatcher(JdbcTemplate jdbc, NotificationService notificationService) {
    this.jdbc = jdbc;
    this.notificationService = notificationService;
  }

  private static final RowMapper<ReminderQueueRow> RM = new RowMapper<>() {
    @Override public ReminderQueueRow mapRow(ResultSet rs, int rowNum) throws SQLException {
      return new ReminderQueueRow(
          rs.getObject("id", java.util.UUID.class),
          rs.getLong("contact_id"),
          rs.getString("owner_username"),
          rs.getString("note"),
          rs.getObject("due_at", java.time.OffsetDateTime.class),
          rs.getString("delivery_mode")
      );
    }
  };

@Scheduled(cron = "0 0/15 * * * *", zone = "Europe/Istanbul")
  public void run() {
    if (!enabled) return;
    dispatchOnce();
  }

  @Transactional
  public void dispatchOnce() {
    // 1) Zamanı gelenleri kilitle (skip locked)
    final var toMove = jdbc.query("""
        select id, contact_id, owner_username, note, due_at, delivery_mode
        from public.reminder_queue
        where dispatched_at is null
          and fire_at <= now()
        order by fire_at asc
        for update skip locked
        limit ?
        """, RM, batchSize);

    if (toMove.isEmpty()) return;

    // 2) reminders'a INSERT (idempotent için on conflict do nothing)
    // (delivery_mode'u da aktaralım; yoksa reminders default'u devreye girer)
    jdbc.batchUpdate("""
        insert into public.reminders (contact_id, owner_username, note, due_at, delivery_mode, status)
        values (?, ?, ?, ?, coalesce(?, 'daily'), 'open')
        on conflict do nothing
        """, toMove, 200, (ps, r) -> {
      ps.setLong(1, r.contactId());
      ps.setString(2, r.ownerUsername());
      ps.setString(3, Optional.ofNullable(r.note()).orElse(""));
      ps.setObject(4, r.dueAt()); // timestamptz
      ps.setString(5, r.deliveryMode());
    });

    // 3) Kuyruktakileri dispatched_at ile işaretle
    final var ids = toMove.stream().map(ReminderQueueRow::id).toList();
    jdbc.update("""
        update public.reminder_queue
           set dispatched_at = now()
         where id = any(?)
        """, (ps) -> {
      // UUID[] parametresi
      var conn = ps.getConnection();
      var arr = conn.createArrayOf("uuid", ids.toArray());
      ps.setArray(1, arr);
    });

    // 4) Commit’ten SONRA push gönder (rollback halinde gönderilmesin)
    final var copy = List.copyOf(toMove);
    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
      @Override public void afterCommit() {
        sendPushes(copy);
      }
    });
  }

  private void sendPushes(List<ReminderQueueRow> rows) {
    // TR biçim:  dd.MM.yyyy HH:mm (24s)
    var fmt = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm")
    .withLocale(Locale.forLanguageTag("tr-TR"));
    for (var r : rows) {
      try {
        String title = "Takip zamanı";
        String text  = (Optional.ofNullable(r.note()).orElse("Takip")) + " — " + fmt.format(r.dueAt());
        String url   = "/"; // ilgili detaya götürecek path’i verin: ör. /?contactId=...
        notificationService.sendWebPushToAdmin(title, text, url);
      } catch (Exception e) {
        // logla ama akışı bozma
      }
    }
  }
}
