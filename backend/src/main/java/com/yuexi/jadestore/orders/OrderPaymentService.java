package com.yuexi.jadestore.orders;

import com.yuexi.jadestore.admin.AuditLogRepository;
import com.yuexi.jadestore.checkout.PaymentGateway.VerifiedWebhookEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Handles Airwallex webhook settlement (idempotent), stock reservation commit/release,
 * and automatic 30-minute checkout lock expiry in PostgreSQL.
 */
@Service
public class OrderPaymentService {

    private static final Logger log = LoggerFactory.getLogger(OrderPaymentService.class);

    private final JdbcClient jdbc;
    private final AuditLogRepository auditLogRepository;

    public OrderPaymentService(JdbcClient jdbc, AuditLogRepository auditLogRepository) {
        this.jdbc = jdbc;
        this.auditLogRepository = auditLogRepository;
    }

    public record WebhookProcessResult(
            boolean duplicate,
            String eventType,
            String orderNumber,
            String orderStatus
    ) {}

    /**
     * Processes a verified Airwallex webhook event idempotently using processed_webhook_events.
     */
    @Transactional
    public WebhookProcessResult handleVerifiedWebhook(String provider, VerifiedWebhookEvent event) {
        // 1. Idempotency gate: ignore already-processed event IDs
        int inserted = jdbc.sql("""
                INSERT INTO processed_webhook_events (provider, provider_event_id, event_type)
                VALUES (:provider, :eventId, :eventType)
                ON CONFLICT (provider, provider_event_id) DO NOTHING
                """)
                .param("provider", provider)
                .param("eventId", event.providerEventId())
                .param("eventType", event.eventType())
                .update();

        if (inserted == 0) {
            log.info("Ignoring duplicate {} webhook event {}", provider, event.providerEventId());
            return new WebhookProcessResult(true, event.eventType(), null, null);
        }

        // 2. Locate order by provider_payment_id (PaymentIntent ID) with FOR UPDATE lock
        var orderOpt = jdbc.sql("""
                SELECT id, order_number, status, total_cents
                FROM orders
                WHERE provider_payment_id = :payId
                FOR UPDATE
                """)
                .param("payId", event.providerPaymentId())
                .query((rs, i) -> new Object[]{
                        rs.getObject("id", UUID.class),
                        rs.getString("order_number"),
                        rs.getString("status"),
                        rs.getLong("total_cents")
                })
                .optional();

        if (orderOpt.isEmpty()) {
            log.warn("Webhook {} referenced unknown payment intent {}", event.providerEventId(), event.providerPaymentId());
            return new WebhookProcessResult(false, event.eventType(), null, "NOT_FOUND");
        }

        UUID orderId = (UUID) orderOpt.get()[0];
        String orderNumber = (String) orderOpt.get()[1];
        String currentStatus = (String) orderOpt.get()[2];
        long totalCents = (long) orderOpt.get()[3];

        if ("payment_intent.succeeded".equals(event.eventType())) {
            if (!"PENDING_PAYMENT".equals(currentStatus)) {
                return new WebhookProcessResult(false, event.eventType(), orderNumber, currentStatus);
            }

            // Transition order PENDING_PAYMENT -> PAID and record FX / presentment snapshot
            jdbc.sql("""
                    UPDATE orders
                    SET status = 'PAID',
                        presentment_currency = :presCurr,
                        presentment_amount_minor = :presMinor,
                        settlement_currency = :settCurr,
                        fx_rate_snapshot = :fxRate,
                        updated_at = NOW()
                    WHERE id = :oid
                    """)
                    .param("presCurr", event.presentmentCurrency())
                    .param("presMinor", event.presentmentAmountMinor())
                    .param("settCurr", event.settlementCurrency())
                    .param("fxRate", event.fxRateSnapshot())
                    .param("oid", orderId)
                    .update();

            // Commit ACTIVE checkout reservations: decrement both stock_qty & reserved_qty
            List<Object[]> activeLocks = jdbc.sql("""
                    SELECT r.id AS rid, r.variant_id AS vid, r.quantity, v.product_id AS pid
                    FROM inventory_reservations r
                    JOIN product_variants v ON v.id = r.variant_id
                    WHERE r.order_id = :oid AND r.reservation_type = 'CHECKOUT_LOCK' AND r.status = 'ACTIVE'
                    FOR UPDATE OF r, v
                    """)
                    .param("oid", orderId)
                    .query((rs, i) -> new Object[]{
                            rs.getObject("rid", UUID.class),
                            rs.getObject("vid", UUID.class),
                            rs.getInt("quantity"),
                            rs.getObject("pid", UUID.class)
                    })
                    .list();

            for (Object[] lock : activeLocks) {
                UUID resId = (UUID) lock[0];
                UUID variantId = (UUID) lock[1];
                int qty = (int) lock[2];
                UUID productId = (UUID) lock[3];

                jdbc.sql("""
                        UPDATE product_variants
                        SET stock_qty = GREATEST(0, stock_qty - :qty),
                            reserved_qty = GREATEST(0, reserved_qty - :qty),
                            version = version + 1,
                            updated_at = NOW()
                        WHERE id = :vid
                        """)
                        .param("qty", qty)
                        .param("vid", variantId)
                        .update();

                jdbc.sql("UPDATE inventory_reservations SET status = 'COMMITTED' WHERE id = :rid")
                        .param("rid", resId)
                        .update();

                Long remaining = jdbc.sql("SELECT COALESCE(SUM(stock_qty), 0) FROM product_variants WHERE product_id = :pid")
                        .param("pid", productId)
                        .query(Long.class)
                        .single();
                if (remaining != null && remaining == 0) {
                    jdbc.sql("UPDATE products SET status = 'SOLD_OUT', updated_at = NOW() WHERE id = :pid")
                            .param("pid", productId)
                            .update();
                }
            }

            auditLogRepository.append(
                    "airwallex-webhook@system",
                    "PAYMENT_SETTLED",
                    "ORDER",
                    orderNumber,
                    "Verified Airwallex webhook " + event.providerEventId()
                            + " (" + event.presentmentCurrency() + ", $" + (totalCents / 100.0) + " USD). Stock committed."
            );

            return new WebhookProcessResult(false, event.eventType(), orderNumber, "PAID");
        }

        if ("payment_intent.cancelled".equals(event.eventType())
                || "payment_intent.payment_failed".equals(event.eventType())) {
            if (!"PENDING_PAYMENT".equals(currentStatus)) {
                return new WebhookProcessResult(false, event.eventType(), orderNumber, currentStatus);
            }

            releaseOrderLocksAndCancel(orderId, orderNumber, "RELEASED",
                    "Airwallex webhook " + event.eventType() + " (" + event.providerEventId() + ") — checkout lock released.");

            return new WebhookProcessResult(false, event.eventType(), orderNumber, "CANCELLED");
        }

        return new WebhookProcessResult(false, event.eventType(), orderNumber, currentStatus);
    }

    /**
     * Releases expired ACTIVE reservations (both 30-min CHECKOUT_LOCK and expired ADMIN_VIP_HOLD)
     * and cancels any PENDING_PAYMENT orders whose checkout lock timed out.
     */
    @Transactional
    public int releaseExpiredReservations() {
        List<Object[]> expired = jdbc.sql("""
                SELECT id, reservation_type, order_id, variant_id, quantity
                FROM inventory_reservations
                WHERE status = 'ACTIVE' AND expires_at <= NOW()
                FOR UPDATE SKIP LOCKED
                """)
                .query((rs, i) -> new Object[]{
                        rs.getObject("id", UUID.class),
                        rs.getString("reservation_type"),
                        rs.getObject("order_id", UUID.class),
                        rs.getObject("variant_id", UUID.class),
                        rs.getInt("quantity")
                })
                .list();

        if (expired.isEmpty()) {
            return 0;
        }

        for (Object[] row : expired) {
            UUID resId = (UUID) row[0];
            String type = (String) row[1];
            UUID orderId = (UUID) row[2];
            UUID variantId = (UUID) row[3];
            int qty = (int) row[4];

            jdbc.sql("""
                    UPDATE product_variants
                    SET reserved_qty = GREATEST(0, reserved_qty - :qty),
                        version = version + 1,
                        updated_at = NOW()
                    WHERE id = :vid
                    """)
                    .param("qty", qty)
                    .param("vid", variantId)
                    .update();

            jdbc.sql("UPDATE inventory_reservations SET status = 'EXPIRED' WHERE id = :rid")
                    .param("rid", resId)
                    .update();

            if ("CHECKOUT_LOCK".equals(type) && orderId != null) {
                int cancelled = jdbc.sql("""
                        UPDATE orders
                        SET status = 'CANCELLED', updated_at = NOW()
                        WHERE id = :oid AND status = 'PENDING_PAYMENT'
                        """)
                        .param("oid", orderId)
                        .update();
                if (cancelled > 0) {
                    String orderNum = jdbc.sql("SELECT order_number FROM orders WHERE id = :oid")
                            .param("oid", orderId)
                            .query(String.class)
                            .optional()
                            .orElse(orderId.toString());
                    auditLogRepository.append(
                            "scheduler@system",
                            "RESERVATION_EXPIRED",
                            "ORDER",
                            orderNum,
                            "30-minute checkout lock expired; order cancelled and jade inventory released."
                    );
                }
            }
        }

        log.info("Released {} expired inventory reservation(s).", expired.size());
        return expired.size();
    }

    private void releaseOrderLocksAndCancel(UUID orderId, String orderNumber, String lockNextStatus, String auditSummary) {
        List<Object[]> locks = jdbc.sql("""
                SELECT id, variant_id, quantity
                FROM inventory_reservations
                WHERE order_id = :oid AND reservation_type = 'CHECKOUT_LOCK' AND status = 'ACTIVE'
                FOR UPDATE
                """)
                .param("oid", orderId)
                .query((rs, i) -> new Object[]{
                        rs.getObject("id", UUID.class),
                        rs.getObject("variant_id", UUID.class),
                        rs.getInt("quantity")
                })
                .list();

        for (Object[] lock : locks) {
            UUID resId = (UUID) lock[0];
            UUID variantId = (UUID) lock[1];
            int qty = (int) lock[2];

            jdbc.sql("""
                    UPDATE product_variants
                    SET reserved_qty = GREATEST(0, reserved_qty - :qty),
                        version = version + 1,
                        updated_at = NOW()
                    WHERE id = :vid
                    """)
                    .param("qty", qty)
                    .param("vid", variantId)
                    .update();

            jdbc.sql("UPDATE inventory_reservations SET status = :st WHERE id = :rid")
                    .param("st", lockNextStatus)
                    .param("rid", resId)
                    .update();
        }

        jdbc.sql("UPDATE orders SET status = 'CANCELLED', updated_at = NOW() WHERE id = :oid AND status = 'PENDING_PAYMENT'")
                .param("oid", orderId)
                .update();

        auditLogRepository.append(
                "airwallex-webhook@system",
                "PAYMENT_CANCELLED",
                "ORDER",
                orderNumber,
                auditSummary
        );
    }
}
