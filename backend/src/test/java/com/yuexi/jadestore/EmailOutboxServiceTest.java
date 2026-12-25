package com.yuexi.jadestore;

import com.yuexi.jadestore.notifications.EmailOutboxService;
import com.yuexi.jadestore.notifications.EmailSender;
import com.yuexi.jadestore.notifications.OrderEmailTemplateRenderer;
import com.yuexi.jadestore.notifications.OrderEmailTemplateRenderer.OrderEmailItem;
import com.yuexi.jadestore.notifications.OrderEmailTemplateRenderer.RenderedEmail;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class EmailOutboxServiceTest {

    private static final class MutableClock extends Clock {
        private Instant current;

        MutableClock(Instant initial) {
            this.current = initial;
        }

        void advance(Duration delta) {
            this.current = this.current.plus(delta);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return current;
        }
    }

    private JdbcClient jdbc;
    private DataSourceTransactionManager txManager;
    private MutableClock clock;

    @BeforeEach
    void setUp() {
        String dbName = "outbox_" + UUID.randomUUID().toString().replace("-", "");
        DriverManagerDataSource ds = new DriverManagerDataSource(
                "jdbc:h2:mem:" + dbName + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
                "sa",
                ""
        );
        this.jdbc = JdbcClient.create(ds);
        this.txManager = new DataSourceTransactionManager(ds);
        this.clock = new MutableClock(Instant.parse("2026-12-24T08:00:00Z"));

        jdbc.sql("""
                CREATE TABLE email_outbox (
                    id              UUID PRIMARY KEY,
                    event_key       VARCHAR(160) NOT NULL UNIQUE,
                    template_type   VARCHAR(40)  NOT NULL,
                    recipient_email VARCHAR(255) NOT NULL,
                    subject         VARCHAR(255) NOT NULL,
                    html_body       TEXT         NOT NULL,
                    text_body       TEXT         NOT NULL,
                    status          VARCHAR(20)  NOT NULL,
                    attempts        INT          NOT NULL,
                    max_attempts    INT          NOT NULL,
                    next_attempt_at TIMESTAMP WITH TIME ZONE  NOT NULL,
                    provider_msg_id VARCHAR(160),
                    last_error      TEXT,
                    sent_at         TIMESTAMP WITH TIME ZONE,
                    created_at      TIMESTAMP WITH TIME ZONE  NOT NULL,
                    updated_at      TIMESTAMP WITH TIME ZONE  NOT NULL
                )
                """).update();
    }

    @Test
    void enqueuesIdempotentlyAndDispatchesToSent() {
        AtomicInteger sends = new AtomicInteger();
        EmailSender sender = (to, subject, html, text) -> {
            int n = sends.incrementAndGet();
            return new EmailSender.SendResult("re_msg_" + n, "RESEND_LIVE");
        };
        EmailOutboxService service = new EmailOutboxService(jdbc, txManager, sender, clock);

        RenderedEmail email = OrderEmailTemplateRenderer.renderOrderShipped(
                "YX-2026-123456",
                "SF Express",
                "SF123456789",
                "https://yuexiatelier.com/orders/lookup?orderNumber=YX-2026-123456&token=tok_abc"
        );

        service.enqueue("ORDER_SHIPPED:1:SF123456789", "ORDER_SHIPPED", "Buyer@Example.sg", email);
        service.enqueue("ORDER_SHIPPED:1:SF123456789", "ORDER_SHIPPED", "Buyer@Example.sg", email);

        long count = jdbc.sql("SELECT COUNT(*) FROM email_outbox").query(Long.class).single();
        assertThat(count).isEqualTo(1L);

        var summary = service.dispatchDueEmails(10);
        assertThat(summary.claimed()).isEqualTo(1);
        assertThat(summary.sent()).isEqualTo(1);
        assertThat(summary.failedOrRetrying()).isZero();
        assertThat(sends.get()).isEqualTo(1);

        String status = jdbc.sql("SELECT status FROM email_outbox").query(String.class).single();
        String msgId = jdbc.sql("SELECT provider_msg_id FROM email_outbox").query(String.class).single();
        assertThat(status).isEqualTo("SENT");
        assertThat(msgId).isEqualTo("re_msg_1");
    }

    @Test
    void retriesWithBackoffAndMarksFailedAfterMaxAttempts() {
        AtomicBoolean shouldFail = new AtomicBoolean(true);
        EmailSender sender = (to, subject, html, text) -> {
            if (shouldFail.get()) {
                throw new IllegalStateException("Resend 503 temporary outage");
            }
            return new EmailSender.SendResult("re_recovered", "RESEND_LIVE");
        };
        EmailOutboxService service = new EmailOutboxService(jdbc, txManager, sender, clock);

        RenderedEmail email = new RenderedEmail("Subject", "<p>Hi</p>", "Hi");
        service.enqueue("ORDER_CONFIRMED:retry-1", "ORDER_CONFIRMED", "collector@example.sg", email);

        for (int attempt = 1; attempt <= 4; attempt++) {
            var res = service.dispatchDueEmails(10);
            assertThat(res.claimed()).isEqualTo(1);
            assertThat(res.failedOrRetrying()).isEqualTo(1);

            String status = jdbc.sql("SELECT status FROM email_outbox").query(String.class).single();
            assertThat(status).isEqualTo("PENDING");

            // Not yet due immediately
            assertThat(service.dispatchDueEmails(10).claimed()).isZero();

            // Advance past max 16-min backoff
            clock.advance(Duration.ofMinutes(20));
        }

        // 5th attempt hits max_attempts = 5 -> FAILED
        var finalFail = service.dispatchDueEmails(10);
        assertThat(finalFail.claimed()).isEqualTo(1);
        assertThat(finalFail.failedOrRetrying()).isEqualTo(1);

        String finalStatus = jdbc.sql("SELECT status FROM email_outbox").query(String.class).single();
        int attempts = jdbc.sql("SELECT attempts FROM email_outbox").query(Integer.class).single();
        assertThat(finalStatus).isEqualTo("FAILED");
        assertThat(attempts).isEqualTo(5);
    }

    @Test
    void recoversStaleProcessingRowsAfterFiveMinutes() {
        EmailSender sender = (to, subject, html, text) -> new EmailSender.SendResult("re_stale_ok", "RESEND_LIVE");
        EmailOutboxService service = new EmailOutboxService(jdbc, txManager, sender, clock);

        OffsetDateTime staleUpdatedAt = OffsetDateTime.ofInstant(clock.instant().minus(Duration.ofMinutes(6)), ZoneOffset.UTC);
        jdbc.sql("""
                INSERT INTO email_outbox (
                    id, event_key, template_type, recipient_email, subject, html_body, text_body,
                    status, attempts, max_attempts, next_attempt_at, created_at, updated_at
                ) VALUES (
                    :id, 'ORDER_CONFIRMED:stale', 'ORDER_CONFIRMED', 'vip@example.sg',
                    'Subject', '<p>Body</p>', 'Body', 'PROCESSING', 0, 5, :ts, :ts, :ts
                )
                """)
                .param("id", UUID.randomUUID())
                .param("ts", staleUpdatedAt)
                .update();

        var summary = service.dispatchDueEmails(10);
        assertThat(summary.claimed()).isEqualTo(1);
        assertThat(summary.sent()).isEqualTo(1);
    }

    @Test
    void escapesHtmlSpecialCharactersInRenderedTemplates() {
        RenderedEmail confirmed = OrderEmailTemplateRenderer.renderOrderConfirmed(
                "YX-2026-888888",
                485000,
                "SGD",
                649900L,
                "https://yuexiatelier.com/orders/lookup?orderNumber=YX-2026-888888&token=tok_1",
                List.of(new OrderEmailItem(
                        "SKU<1>",
                        "Imperial <script>alert(1)</script> Bangle",
                        "帝王绿手镯",
                        "56mm & \"Classic\"",
                        "56毫米",
                        485000,
                        1
                ))
        );

        assertThat(confirmed.htmlBody()).doesNotContain("<script>alert(1)</script>");
        assertThat(confirmed.htmlBody()).contains("&lt;script&gt;alert(1)&lt;/script&gt;");
        assertThat(confirmed.htmlBody()).contains("SGD 6499.00");
        assertThat(confirmed.textBody()).contains("YX-2026-888888");
    }
}
