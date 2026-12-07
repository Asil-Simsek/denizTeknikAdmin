package com.denizteknic.backend.model;

// ReminderQueueRow.java
import java.time.OffsetDateTime;
import java.util.UUID;

public record ReminderQueueRow(
    UUID id,
    Long contactId,
    String ownerUsername,
    String note,
    OffsetDateTime dueAt,
    String deliveryMode
) {}
