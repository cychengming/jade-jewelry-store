package com.yuexi.jadestore.orders;

import com.yuexi.jadestore.admin.AuditLogRepository;
import com.yuexi.jadestore.catalog.ProductDtos.PaginatedResponse;
import com.yuexi.jadestore.checkout.AirwallexPaymentGateway;
import com.yuexi.jadestore.checkout.PaymentGateway;
import com.yuexi.jadestore.config.AppProperties;
import com.yuexi.jadestore.config.TextSanitizer;
import com.yuexi.jadestore.notifications.EmailOutboxService;
import com.yuexi.jadestore.notifications.OrderEmailTemplateRenderer;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.Year;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.UUID;

@RestController
public class OrderController {

    private static final SecureRandom RANDOM = new SecureRandom();

    public record ShippingAddressDto(
            @NotBlank String fullName,
            @NotBlank String line1,
            @NotBlank String city,
            String state,
            String postalCode,
            @NotBlank String country,
            @NotBlank String phone
    ) {}

    public record CheckoutItemInput(
            @NotNull UUID variantId,
            @Min(1) int quantity
    ) {}

    public record CheckoutRequest(
            @NotBlank @Email String customerEmail,
            @NotBlank @Pattern(regexp = "^(SEA_SG_MY|SEA_OTHER|INTL_GLOBAL)$") String shippingZoneCode,
            @NotBlank @Pattern(regexp = "^(paynow|sea_wallets|alipay|wechat_pay|card)$") String paymentMethodType,
            Boolean acceptedCustomsDap,
            @NotNull @Valid ShippingAddressDto shippingAddress,
            @NotEmpty @Valid List<CheckoutItemInput> items
    ) {}

    public record ShipRequest(
            @NotBlank String trackingCarrier,
            @NotBlank String trackingNumber
    ) {}

    public record RefundRequest(
            @Positive long refundAmountCents,
            boolean restockItems,
            @NotBlank String reason
    ) {}

    public record OrderItemDto(
            UUID variantId,
            UUID productId,
            String slug,
            String sku,
            String snapshotTitleEn,
            String snapshotTitleZh,
            String variantLabelEn,
            String variantLabelZh,
            long unitPriceCents,
            int quantity,
            boolean isUnique,
            String thumbnailUrl
    ) {}

    public record OrderDto(
            UUID id,
            String orderNumber,
            String lookupToken,
            String customerEmail,
            String status,
            String incoterms,
            long subtotalCents,
            long shippingCents,
            long totalCents,
            long refundedCents,
            String paymentProvider,
            String providerCheckoutId,
            String providerPaymentId,
            String paymentMethodType,
            String shippingZoneCode,
            ShippingAddressDto shippingAddress,
            String trackingCarrier,
            String trackingNumber,
            Instant shippedAt,
            List<OrderItemDto> items,
            Instant createdAt
    ) {}

    public record CheckoutSessionResponse(
            OrderDto order,
            String checkoutUrl,
            Instant reservationExpiresAt,
            String mode
    ) {}

    public record SandboxActionRequest(
            @NotBlank String orderNumber,
            @NotBlank String lookupToken,
            @Pattern(regexp = "^(paynow|sea_wallets|alipay|wechat_pay|card)$") String paymentMethodType
    ) {}

    private final JdbcClient jdbc;
    private final AuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper;
    private final PaymentGateway paymentGateway;
    private final AirwallexPaymentGateway airwallexGateway;
    private final OrderPaymentService orderPaymentService;
    private final AppProperties appProperties;
    private final LookupTokenCipher lookupTokenCipher;
    private final EmailOutboxService emailOutboxService;

    public OrderController(
            JdbcClient jdbc,
            AuditLogRepository auditLogRepository,
            ObjectMapper objectMapper,
            PaymentGateway paymentGateway,
            AirwallexPaymentGateway airwallexGateway,
            OrderPaymentService orderPaymentService,
            AppProperties appProperties,
            LookupTokenCipher lookupTokenCipher,
            EmailOutboxService emailOutboxService
    ) {
        this.jdbc = jdbc;
        this.auditLogRepository = auditLogRepository;
        this.objectMapper = objectMapper;
        this.paymentGateway = paymentGateway;
        this.airwallexGateway = airwallexGateway;
        this.orderPaymentService = orderPaymentService;
        this.appProperties = appProperties;
        this.lookupTokenCipher = lookupTokenCipher;
        this.emailOutboxService = emailOutboxService;
    }

    /**
     * Phase 1 of two-phase atomic checkout:
     * - Locks variant rows with SELECT ... FOR UPDATE
     * - Atomically reserves stock in product_variants.reserved_qty + inventory_reservations (30-min TTL)
     * - Creates PENDING_PAYMENT order + Airwallex PaymentIntent / Hosted Checkout session
     * Final stock commit happens ONLY upon HMAC-verified webhook payment_intent.succeeded.
     */
    @PostMapping("/api/v1/checkout/sessions")
    @Transactional
    public CheckoutSessionResponse createCheckoutSession(@Valid @RequestBody CheckoutRequest req) throws Exception {
        List<UUID> sortedVariantIds = req.items().stream()
                .map(CheckoutItemInput::variantId)
                .distinct()
                .sorted()
                .toList();
        orderPaymentService.releaseExpiredReservationsForVariants(sortedVariantIds);

        List<CheckoutItemInput> orderedItems = req.items().stream()
                .sorted(Comparator.comparing(CheckoutItemInput::variantId))
                .toList();

        long subtotalCents = 0L;
        record ResolvedLine(
                UUID variantId, UUID productId, String sku, String titleEn, String titleZh,
                String labelEn, String labelZh, long unitPrice, int qty, boolean isUnique
        ) {}
        List<ResolvedLine> lines = new ArrayList<>();

        for (CheckoutItemInput item : orderedItems) {
            var row = jdbc.sql("""
                    SELECT v.id AS vid, v.product_id AS pid, v.sku, v.label_en, v.label_zh,
                           v.price_cents_usd, v.stock_qty, v.reserved_qty,
                           p.title_en, p.title_zh, p.is_unique, p.status
                    FROM product_variants v
                    JOIN products p ON p.id = v.product_id
                    WHERE v.id = :vid
                    FOR UPDATE OF v
                    """)
                    .param("vid", item.variantId())
                    .query((rs, i) -> new Object[]{
                            rs.getObject("vid", UUID.class),
                            rs.getObject("pid", UUID.class),
                            rs.getString("sku"),
                            rs.getString("label_en"),
                            rs.getString("label_zh"),
                            rs.getLong("price_cents_usd"),
                            rs.getInt("stock_qty"),
                            rs.getInt("reserved_qty"),
                            rs.getString("title_en"),
                            rs.getString("title_zh"),
                            rs.getBoolean("is_unique"),
                            rs.getString("status")
                    })
                    .optional()
                    .orElseThrow(() -> new NoSuchElementException("Variant not found: " + item.variantId()));

            int stockQty = (int) row[6];
            int reservedQty = (int) row[7];
            int available = Math.max(0, stockQty - reservedQty);
            String productStatus = (String) row[11];
            if (!"PUBLISHED".equals(productStatus) || available < item.quantity()) {
                throw new IllegalStateException("Insufficient stock for SKU " + row[2] + " (available: " + available + ").");
            }

            long unitPrice = (long) row[5];
            subtotalCents += unitPrice * item.quantity();
            lines.add(new ResolvedLine(
                    (UUID) row[0], (UUID) row[1], (String) row[2],
                    (String) row[8], (String) row[9], (String) row[3], (String) row[4],
                    unitPrice, item.quantity(), (boolean) row[10]
            ));
        }

        // Server-side shipping calculation from PostgreSQL shipping_zones
        var zone = jdbc.sql("SELECT flat_rate_cents, free_threshold_cents FROM shipping_zones WHERE code = :code AND enabled = TRUE")
                .param("code", req.shippingZoneCode())
                .query((rs, i) -> new long[]{rs.getLong("flat_rate_cents"), rs.getLong("free_threshold_cents")})
                .optional()
                .orElseThrow(() -> new IllegalArgumentException("Unsupported shipping zone: " + req.shippingZoneCode()));

        long shippingCents = subtotalCents >= zone[1] ? 0L : zone[0];
        long totalCents = subtotalCents + shippingCents;

        UUID orderId = UUID.randomUUID();
        String orderNumber = "YX-" + Year.now(ZoneOffset.UTC).getValue() + "-" + (100000 + RANDOM.nextInt(900000));
        byte[] rawToken = new byte[12];
        RANDOM.nextBytes(rawToken);
        String plainToken = "tok_" + HexFormat.of().formatHex(rawToken);
        String tokenHash = sha256Hex(plainToken);
        String tokenEnc = lookupTokenCipher.encrypt(plainToken);

        String frontendBase = appProperties.payments().frontendBaseUrl();
        String returnUrl = frontendBase + "/orders/lookup?orderNumber="
                + URLEncoder.encode(orderNumber, StandardCharsets.UTF_8)
                + "&token=" + URLEncoder.encode(plainToken, StandardCharsets.UTF_8)
                + "&fresh=1";
        String cancelUrl = frontendBase + "/checkout?cancelled=1";

        var gatewaySession = paymentGateway.createHostedCheckout(
                orderNumber,
                totalCents,
                req.customerEmail().trim().toLowerCase(),
                returnUrl,
                cancelUrl
        );

        String addressJson = objectMapper.writeValueAsString(req.shippingAddress());
        int ttlMinutes = Math.max(5, appProperties.payments().reservationTtlMinutes());
        OffsetDateTime expiresAt = OffsetDateTime.now().plusMinutes(ttlMinutes);

        jdbc.sql("""
                INSERT INTO orders (
                    id, order_number, lookup_token_hash, lookup_token_enc, customer_email, status, incoterms,
                    subtotal_cents, shipping_cents, total_cents, refunded_cents,
                    payment_provider, provider_checkout_id, provider_payment_id,
                    payment_method_type, shipping_zone_code, shipping_address_json
                ) VALUES (
                    :id, :orderNum, :tokenHash, :tokenEnc, :email, 'PENDING_PAYMENT', 'DAP',
                    :sub, :ship, :tot, 0,
                    :provider, :chkId, :payId,
                    :method, :zone, CAST(:addr AS jsonb)
                )
                """)
                .param("id", orderId)
                .param("orderNum", orderNumber)
                .param("tokenHash", tokenHash)
                .param("tokenEnc", tokenEnc)
                .param("email", req.customerEmail().trim().toLowerCase())
                .param("sub", subtotalCents)
                .param("ship", shippingCents)
                .param("tot", totalCents)
                .param("provider", paymentGateway.providerName())
                .param("chkId", gatewaySession.providerCheckoutId())
                .param("payId", gatewaySession.providerPaymentId())
                .param("method", req.paymentMethodType())
                .param("zone", req.shippingZoneCode())
                .param("addr", addressJson)
                .update();

        for (ResolvedLine line : lines) {
            jdbc.sql("""
                    INSERT INTO order_items (
                        order_id, variant_id, product_id, sku,
                        snapshot_title_en, snapshot_title_zh, variant_label_en, variant_label_zh,
                        unit_price_cents, quantity, is_unique
                    ) VALUES (
                        :oid, :vid, :pid, :sku, :tEn, :tZh, :lEn, :lZh, :price, :qty, :uniq
                    )
                    """)
                    .param("oid", orderId)
                    .param("vid", line.variantId())
                    .param("pid", line.productId())
                    .param("sku", line.sku())
                    .param("tEn", line.titleEn())
                    .param("tZh", line.titleZh())
                    .param("lEn", line.labelEn())
                    .param("lZh", line.labelZh())
                    .param("price", line.unitPrice())
                    .param("qty", line.qty())
                    .param("uniq", line.isUnique())
                    .update();

            // Reserve stock atomically (does not decrement physical stock_qty until webhook succeeds)
            jdbc.sql("""
                    UPDATE product_variants
                    SET reserved_qty = reserved_qty + :qty,
                        version = version + 1,
                        updated_at = NOW()
                    WHERE id = :vid
                    """)
                    .param("qty", line.qty())
                    .param("vid", line.variantId())
                    .update();

            jdbc.sql("""
                    INSERT INTO inventory_reservations (
                        reservation_type, order_id, variant_id, quantity, status, note, expires_at
                    ) VALUES (
                        'CHECKOUT_LOCK', :oid, :vid, :qty, 'ACTIVE', :note, :expiresAt
                    )
                    """)
                    .param("oid", orderId)
                    .param("vid", line.variantId())
                    .param("qty", line.qty())
                    .param("note", "Checkout lock for " + orderNumber)
                    .param("expiresAt", expiresAt)
                    .update();
        }

        auditLogRepository.append(
                "checkout@system",
                "CHECKOUT_RESERVED",
                "ORDER",
                orderNumber,
                "Reserved stock for " + ttlMinutes + " min (intent " + gatewaySession.providerPaymentId()
                        + ", $" + (totalCents / 100.0) + " USD). Awaiting Airwallex webhook."
        );

        String mode = gatewaySession.checkoutUrl() != null ? "AIRWALLEX_LIVE" : "LOCAL_SANDBOX";
        return new CheckoutSessionResponse(
                loadOrder(orderId, plainToken),
                gatewaySession.checkoutUrl(),
                expiresAt.toInstant(),
                mode
        );
    }

    /**
     * Local sandbox helper (disabled in production): generates a genuine HMAC-SHA256 signed
     * Airwallex payment_intent.succeeded webhook payload and routes it through the exact same
     * verification & idempotent settlement pipeline as live Airwallex webhooks.
     */
    @PostMapping("/api/v1/checkout/sandbox-confirm")
    public OrderDto confirmSandboxCheckout(@Valid @RequestBody SandboxActionRequest req) throws Exception {
        if (!airwallexGateway.isSandboxMode()) {
            throw new IllegalStateException("Sandbox confirmation is disabled in production mode.");
        }
        OrderDto pending = lookupGuestOrder(req.orderNumber(), req.lookupToken());
        if (req.paymentMethodType() != null && !req.paymentMethodType().isBlank()) {
            jdbc.sql("UPDATE orders SET payment_method_type = :method, updated_at = NOW() WHERE id = :oid")
                    .param("method", req.paymentMethodType())
                    .param("oid", pending.id())
                    .update();
        }

        String method = req.paymentMethodType() != null ? req.paymentMethodType() : pending.paymentMethodType();
        String presCurr = switch (method) {
            case "paynow" -> "SGD";
            case "sea_wallets" -> "MYR";
            case "alipay", "wechat_pay" -> "CNY";
            default -> "USD";
        };
        BigDecimal fxRate = switch (method) {
            case "paynow" -> new BigDecimal("1.340000");
            case "sea_wallets" -> new BigDecimal("4.450000");
            case "alipay", "wechat_pay" -> new BigDecimal("7.250000");
            default -> BigDecimal.ONE;
        };
        long presMinor = BigDecimal.valueOf(pending.totalCents())
                .multiply(fxRate)
                .setScale(0, RoundingMode.HALF_UP)
                .longValue();

        String rawWebhook = objectMapper.writeValueAsString(Map.of(
                "id", "evt_sandbox_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14),
                "name", "payment_intent.succeeded",
                "data", Map.of(
                        "object", Map.of(
                                "id", pending.providerPaymentId(),
                                "currency", "USD",
                                "amount", BigDecimal.valueOf(pending.totalCents(), 2),
                                "presentment_currency", presCurr,
                                "presentment_amount_minor", presMinor,
                                "settlement_currency", "USD",
                                "fx_rate_snapshot", fxRate
                        )
                )
        ));
        String ts = String.valueOf(Instant.now().toEpochMilli());
        String sig = airwallexGateway.signPayload(ts, rawWebhook);
        var verified = paymentGateway.verifyAndParseWebhook(rawWebhook, sig, ts);
        orderPaymentService.handleVerifiedWebhook(paymentGateway.providerName(), verified);

        return loadOrder(pending.id(), req.lookupToken().trim());
    }

    /**
     * Local sandbox helper: releases the 30-min PostgreSQL CHECKOUT_LOCK when buyer cancels checkout.
     */
    @PostMapping("/api/v1/checkout/sandbox-cancel")
    public OrderDto cancelSandboxCheckout(@Valid @RequestBody SandboxActionRequest req) throws Exception {
        if (!airwallexGateway.isSandboxMode()) {
            throw new IllegalStateException("Sandbox cancellation is disabled in production mode.");
        }
        OrderDto pending = lookupGuestOrder(req.orderNumber(), req.lookupToken());
        String rawWebhook = objectMapper.writeValueAsString(Map.of(
                "id", "evt_cancel_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14),
                "name", "payment_intent.cancelled",
                "data", Map.of("object", Map.of("id", pending.providerPaymentId()))
        ));
        String ts = String.valueOf(Instant.now().toEpochMilli());
        String sig = airwallexGateway.signPayload(ts, rawWebhook);
        var verified = paymentGateway.verifyAndParseWebhook(rawWebhook, sig, ts);
        orderPaymentService.handleVerifiedWebhook(paymentGateway.providerName(), verified);

        return loadOrder(pending.id(), req.lookupToken().trim());
    }

    @GetMapping("/api/v1/orders/lookup")
    public OrderDto lookupGuestOrder(
            @RequestParam String orderNumber,
            @RequestParam String token
    ) {
        String tokenHash = sha256Hex(token.trim());
        UUID orderId = jdbc.sql("""
                SELECT id FROM orders
                WHERE LOWER(order_number) = LOWER(:num) AND lookup_token_hash = :hash
                """)
                .param("num", orderNumber.trim())
                .param("hash", tokenHash)
                .query(UUID.class)
                .optional()
                .orElseThrow(() -> new NoSuchElementException("Order not found or invalid lookup token."));

        return loadOrder(orderId, token.trim());
    }

    @GetMapping("/api/admin/orders")
    public PaginatedResponse<OrderDto> listAdminOrders(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 50);
        boolean filterStatus = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status);

        String where = filterStatus ? " WHERE status = :status " : "";
        var countSpec = jdbc.sql("SELECT COUNT(*) FROM orders " + where);
        if (filterStatus) countSpec = countSpec.param("status", status.toUpperCase());
        long total = countSpec.query(Long.class).single();

        var idSpec = jdbc.sql("SELECT id FROM orders " + where + " ORDER BY created_at DESC LIMIT :limit OFFSET :offset")
                .param("limit", safeSize)
                .param("offset", safePage * safeSize);
        if (filterStatus) idSpec = idSpec.param("status", status.toUpperCase());

        List<OrderDto> items = idSpec.query(UUID.class).list().stream()
                .map(id -> loadOrder(id, null))
                .toList();

        int totalPages = (int) Math.max(1, Math.ceil((double) total / safeSize));
        return new PaginatedResponse<>(items, safePage, safeSize, total, totalPages);
    }

    @PostMapping("/api/admin/orders/{id}/ship")
    @Transactional
    public OrderDto shipOrder(
            @PathVariable UUID id,
            @Valid @RequestBody ShipRequest req,
            Authentication authentication
    ) {
        OrderDto existing = loadOrder(id, null);
        String carrier = TextSanitizer.sanitizeSingleLine(req.trackingCarrier());
        String tracking = TextSanitizer.sanitizeSingleLine(req.trackingNumber());

        jdbc.sql("""
                UPDATE orders
                SET status = 'SHIPPED', tracking_carrier = :carrier, tracking_number = :tracking,
                    shipped_at = NOW(), updated_at = NOW()
                WHERE id = :id
                """)
                .param("carrier", carrier)
                .param("tracking", tracking)
                .param("id", id)
                .update();

        auditLogRepository.append(
                authentication.getName(),
                "ORDER_SHIPPED",
                "ORDER",
                existing.orderNumber(),
                "Shipped via " + carrier + " (" + tracking + ") — saved to PostgreSQL."
        );

        String lookupUrl = buildEncryptedLookupUrl(id, existing.orderNumber());
        var email = OrderEmailTemplateRenderer.renderOrderShipped(
                existing.orderNumber(),
                carrier,
                tracking,
                lookupUrl
        );
        emailOutboxService.enqueue("ORDER_SHIPPED:" + id + ":" + tracking, "ORDER_SHIPPED", existing.customerEmail(), email);

        return loadOrder(id, null);
    }

    @PostMapping("/api/admin/orders/{id}/refund")
    @Transactional
    public OrderDto refundOrder(
            @PathVariable UUID id,
            @Valid @RequestBody RefundRequest req,
            Authentication authentication
    ) {
        OrderDto existing = loadOrder(id, null);
        long maxRefundable = Math.max(0L, existing.totalCents() - existing.refundedCents());
        long amount = Math.min(maxRefundable, req.refundAmountCents());
        if (amount <= 0) {
            throw new IllegalStateException("Order is already fully refunded.");
        }

        String cleanReason = TextSanitizer.sanitizeSingleLine(req.reason());
        var gatewayRefund = paymentGateway.issueRefund(
                existing.providerPaymentId(),
                amount,
                cleanReason
        );

        jdbc.sql("""
                UPDATE orders
                SET status = 'REFUNDED', refunded_cents = refunded_cents + :amt, updated_at = NOW()
                WHERE id = :id
                """)
                .param("amt", amount)
                .param("id", id)
                .update();

        if (req.restockItems()) {
            for (OrderItemDto item : existing.items()) {
                if (item.isUnique()) {
                    jdbc.sql("UPDATE product_variants SET stock_qty = 1, version = version + 1, updated_at = NOW() WHERE id = :vid")
                            .param("vid", item.variantId()).update();
                } else {
                    jdbc.sql("UPDATE product_variants SET stock_qty = stock_qty + :qty, version = version + 1, updated_at = NOW() WHERE id = :vid")
                            .param("qty", item.quantity()).param("vid", item.variantId()).update();
                }
                jdbc.sql("UPDATE products SET status = 'PUBLISHED', updated_at = NOW() WHERE id = :pid AND status = 'SOLD_OUT'")
                        .param("pid", item.productId()).update();
            }
        }

        auditLogRepository.append(
                authentication.getName(),
                "ORDER_REFUNDED",
                "ORDER",
                existing.orderNumber(),
                "Airwallex refund " + gatewayRefund.providerRefundId() + " ($" + (amount / 100.0)
                        + ", " + cleanReason + ")."
                        + (req.restockItems() ? " Restocked returned items." : "")
        );

        String lookupUrl = buildEncryptedLookupUrl(id, existing.orderNumber());
        var email = OrderEmailTemplateRenderer.renderOrderRefunded(
                existing.orderNumber(),
                amount,
                cleanReason,
                lookupUrl
        );
        emailOutboxService.enqueue(
                "ORDER_REFUNDED:" + id + ":" + gatewayRefund.providerRefundId(),
                "ORDER_REFUNDED",
                existing.customerEmail(),
                email
        );

        return loadOrder(id, null);
    }

    private String buildEncryptedLookupUrl(UUID orderId, String orderNumber) {
        String encrypted = jdbc.sql("SELECT lookup_token_enc FROM orders WHERE id = :id")
                .param("id", orderId)
                .query(String.class)
                .optional()
                .orElse(null);
        return lookupTokenCipher.decrypt(encrypted)
                .map(plainToken -> appProperties.payments().frontendBaseUrl()
                        + "/orders/lookup?orderNumber=" + URLEncoder.encode(orderNumber, StandardCharsets.UTF_8)
                        + "&token=" + URLEncoder.encode(plainToken, StandardCharsets.UTF_8))
                .orElse("");
    }

    private OrderDto loadOrder(UUID id, String plainTokenIfKnown) {
        return jdbc.sql("""
                SELECT id, order_number, customer_email, status, incoterms,
                       subtotal_cents, shipping_cents, total_cents, refunded_cents,
                       payment_provider, provider_checkout_id, provider_payment_id,
                       payment_method_type, shipping_zone_code, shipping_address_json::text AS addr_json,
                       tracking_carrier, tracking_number, shipped_at, created_at
                FROM orders WHERE id = :id
                """)
                .param("id", id)
                .query((rs, i) -> mapOrder(rs, plainTokenIfKnown))
                .optional()
                .orElseThrow(() -> new NoSuchElementException("Order not found: " + id));
    }

    private OrderDto mapOrder(ResultSet rs, String plainToken) throws SQLException {
        UUID orderId = rs.getObject("id", UUID.class);
        ShippingAddressDto address;
        try {
            address = objectMapper.readValue(rs.getString("addr_json"), ShippingAddressDto.class);
        } catch (Exception ex) {
            address = new ShippingAddressDto("", "", "", "", "", "", "");
        }

        List<OrderItemDto> items = jdbc.sql("""
                SELECT oi.variant_id, oi.product_id, p.slug, oi.sku,
                       oi.snapshot_title_en, oi.snapshot_title_zh, oi.variant_label_en, oi.variant_label_zh,
                       oi.unit_price_cents, oi.quantity, oi.is_unique,
                       COALESCE((SELECT m.thumbnail_url FROM product_media m WHERE m.product_id = oi.product_id AND m.media_type = 'IMAGE' ORDER BY m.sort_order ASC LIMIT 1), '/images/bangle-imperial.jpg') AS thumb
                FROM order_items oi
                JOIN products p ON p.id = oi.product_id
                WHERE oi.order_id = :oid
                """)
                .param("oid", orderId)
                .query((irs, r) -> new OrderItemDto(
                        irs.getObject("variant_id", UUID.class),
                        irs.getObject("product_id", UUID.class),
                        irs.getString("slug"),
                        irs.getString("sku"),
                        irs.getString("snapshot_title_en"),
                        irs.getString("snapshot_title_zh"),
                        irs.getString("variant_label_en"),
                        irs.getString("variant_label_zh"),
                        irs.getLong("unit_price_cents"),
                        irs.getInt("quantity"),
                        irs.getBoolean("is_unique"),
                        irs.getString("thumb")
                ))
                .list();

        var shippedTs = rs.getTimestamp("shipped_at");
        return new OrderDto(
                orderId,
                rs.getString("order_number"),
                plainToken == null ? "" : plainToken,
                rs.getString("customer_email"),
                rs.getString("status"),
                rs.getString("incoterms"),
                rs.getLong("subtotal_cents"),
                rs.getLong("shipping_cents"),
                rs.getLong("total_cents"),
                rs.getLong("refunded_cents"),
                rs.getString("payment_provider"),
                rs.getString("provider_checkout_id"),
                rs.getString("provider_payment_id"),
                rs.getString("payment_method_type"),
                rs.getString("shipping_zone_code"),
                address,
                rs.getString("tracking_carrier"),
                rs.getString("tracking_number"),
                shippedTs == null ? null : shippedTs.toInstant(),
                items,
                rs.getTimestamp("created_at").toInstant()
        );
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
