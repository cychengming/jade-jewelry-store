package com.yuexi.jadestore.notifications;

import com.yuexi.jadestore.notifications.OrderEmailTemplateRenderer.RenderedEmail;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

/**
 * Transactional email outbox persisted in PostgreSQL.
 * Emails are enqueued atomically inside the business transaction (payment settlement,
 * shipping, refund) and dispatched asynchronously after commit or via Cloud Scheduler retries.
 */
@Service
public class EmailOutboxService {

    private static final Logger log = LoggerFactory.getLogger(EmailOutboxService.class);
    private static final Duration PROCESSING_STALE_AFTER = Duration.ofMinutes(5);

    public record DispatchSummary(int claimed, int sent, int failedOrRetrying) {}

    private record OutboxRow(
            UUID id,
            String eventKey,
            String templateType,
            String recipientEmail,
            String subject,
            String htmlBody,
            String textBody,
            int attempts,
            int maxAttempts
    ) {}

    private final JdbcClient jdbc;
    private final TransactionTemplate transactionTemplate;
    private final EmailSender emailSender;
    private final Clock clock;

    @Autowired
    public EmailOutboxService(
            JdbcClient jdbc,
            PlatformTransactionManager transactionManager,
            EmailSender emailSender
    ) {
        this(jdbc, transactionManager, emailSender, Clock.systemUTC());
    }

    public EmailOutboxService(
            JdbcClient jdbc,
            PlatformTransactionManager transactionManager,
            EmailSender emailSender,
            Clock clock
    ) {
        this.jdbc = jdbc;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.emailSender = emailSender;
        this.clock = clock;
    }

    /**
     * Enqueues an email idempotently inside the active transaction using event_key.
     * Registers a best-effort post-commit async dispatch so emails go out promptly
     * without slowing down webhooks or admin mutations.
     */
    public void enqueue(
            String eventKey,
            String templateType,
            String recipientEmail,
            RenderedEmail email
    ) {
        if (eventKey == null || eventKey.isBlank()
                || recipientEmail == null || recipientEmail.isBlank()
                || email == null) {
            return;
        }

        String normalizedKey = truncate(eventKey.trim(), 160);
        long existingCount = jdbc.sql("""
                SELECT COUNT(*) FROM email_outbox WHERE event_key = :eventKey
                """)
                .param("eventKey", normalizedKey)
                .query(Long.class)
                .single();
        if (existingCount > 0) {
            return;
        }

        OffsetDateTime now = OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
        int inserted = jdbc.sql("""
                INSERT INTO email_outbox (
                    id, event_key, template_type, recipient_email, subject, html_body, text_body,
                    status, attempts, max_attempts, next_attempt_at, created_at, updated_at
                ) VALUES (
                    :id, :eventKey, :templateType, :recipientEmail, :subject, :htmlBody, :textBody,
                    'PENDING', 0, 5, :now, :now, :now
                )
                """)
                .param("id", UUID.randomUUID())
                .param("eventKey", normalizedKey)
                .param("templateType", templateType)
                .param("recipientEmail", recipientEmail.trim().toLowerCase())
                .param("subject", truncate(email.subject(), 255))
                .param("htmlBody", email.htmlBody())
                .param("textBody", email.textBody())
                .param("now", now)
                .update();

        if (inserted > 0 && TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    CompletableFuture.runAsync(() -> {
                        try {
                            dispatchDueEmails(10);
                        } catch (Exception ex) {
                            log.warn("Async post-commit email dispatch failed: {}", ex.getMessage());
                        }
                    });
                }
            });
        }
    }

    /**
     * Claims due PENDING outbox rows and dispatches them via EmailSender outside the DB lock.
     */
    public DispatchSummary dispatchDueEmails(int maxBatch) {
        int safeBatch = Math.min(Math.max(1, maxBatch), 50);
        List<OutboxRow> claimed = transactionTemplate.execute(status -> claimDueRows(safeBatch));
        if (claimed == null || claimed.isEmpty()) {
            return new DispatchSummary(0, 0, 0);
        }

        int sentCount = 0;
        int failedCount = 0;
        for (OutboxRow row : claimed) {
            try {
                var result = emailSender.send(row.recipientEmail(), row.subject(), row.htmlBody(), row.textBody());
                OffsetDateTime doneAt = OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
                jdbc.sql("""
                        UPDATE email_outbox
                        SET status = 'SENT',
                            provider_msg_id = :msgId,
                            sent_at = :doneAt,
                            last_error = NULL,
                            updated_at = :doneAt
                        WHERE id = :id
                        """)
                        .param("msgId", truncate(result.providerMessageId(), 160))
                        .param("doneAt", doneAt)
                        .param("id", row.id())
                        .update();
                sentCount++;
            } catch (Exception ex) {
                int nextAttempts = row.attempts() + 1;
                boolean terminal = nextAttempts >= row.maxAttempts();
                Duration backoff = Duration.ofMinutes(1L << Math.min(nextAttempts, 4));
                OffsetDateTime failAt = OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
                OffsetDateTime nextAttempt = failAt.plus(backoff);

                jdbc.sql("""
                        UPDATE email_outbox
                        SET status = :status,
                            attempts = :attempts,
                            next_attempt_at = :nextAttempt,
                            last_error = :lastError,
                            updated_at = :failAt
                        WHERE id = :id
                        """)
                        .param("status", terminal ? "FAILED" : "PENDING")
                        .param("attempts", nextAttempts)
                        .param("nextAttempt", nextAttempt)
                        .param("lastError", truncate(ex.getMessage(), 500))
                        .param("failAt", failAt)
                        .param("id", row.id())
                        .update();

                failedCount++;
                log.warn("Email outbox delivery failed (eventKey={}, attempt={}/{}): {}",
                        row.eventKey(), nextAttempts, row.maxAttempts(), ex.getMessage());
            }
        }

        return new DispatchSummary(claimed.size(), sentCount, failedCount);
    }

    private List<OutboxRow> claimDueRows(int limit) {
        OffsetDateTime now = OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
        OffsetDateTime staleCutoff = now.minus(PROCESSING_STALE_AFTER);

        jdbc.sql("""
                UPDATE email_outbox
                SET status = 'PENDING', updated_at = :now
                WHERE status = 'PROCESSING' AND updated_at <= :staleCutoff
                """)
                .param("now", now)
                .param("staleCutoff", staleCutoff)
                .update();

        List<OutboxRow> rows = jdbc.sql("""
                SELECT id, event_key, template_type, recipient_email, subject, html_body, text_body, attempts, max_attempts
                FROM email_outbox
                WHERE status = 'PENDING' AND next_attempt_at <= :now
                ORDER BY next_attempt_at ASC, created_at ASC
                LIMIT :limit
                FOR UPDATE SKIP LOCKED
                """)
                .param("now", now)
                .param("limit", limit)
                .query((rs, rowNum) -> new OutboxRow(
                        rs.getObject("id", UUID.class),
                        rs.getString("event_key"),
                        rs.getString("template_type"),
                        rs.getString("recipient_email"),
                        rs.getString("subject"),
                        rs.getString("html_body"),
                        rs.getString("text_body"),
                        rs.getInt("attempts"),
                        rs.getInt("max_attempts")
                ))
                .list();

        for (OutboxRow row : rows) {
            jdbc.sql("""
                    UPDATE email_outbox
                    SET status = 'PROCESSING', updated_at = :now
                    WHERE id = :id
                    """)
                    .param("now", now)
                    .param("id", row.id())
                    .update();
        }
        return rows;
    }

    private static String truncate(String value, int maxLen) {
        if (value == null) {
            return "";
        }
        return value.length() > maxLen ? value.substring(0, maxLen) : value;
    }
}
