package com.yuexi.jadestore.checkout;

import com.yuexi.jadestore.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.DateTimeParseException;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Airwallex PaymentGateway implementation (Mainland China entity -> SEA & Global).
 *
 * Operates in two modes automatically:
 * 1) Live Airwallex API mode (Sandbox or Production) when AIRWALLEX_CLIENT_ID and
 *    AIRWALLEX_API_KEY are configured: obtains bearer token, creates real PaymentIntent
 *    & Hosted Payment Page URL, and issues real Airwallex refunds.
 * 2) Local Dev Sandbox mode when API keys are omitted: generates local intent IDs while
 *    still enforcing full HMAC-SHA256 webhook signature verification and 30-min PostgreSQL locks.
 */
@Service
public class AirwallexPaymentGateway implements PaymentGateway {

    private static final Logger log = LoggerFactory.getLogger(AirwallexPaymentGateway.class);
    private static final long WEBHOOK_REPLAY_WINDOW_SECONDS = 300L;
    private static final DateTimeFormatter AIRWALLEX_TIMESTAMP_FORMATTER = new DateTimeFormatterBuilder()
            .append(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
            .optionalStart().appendPattern("XXX").optionalEnd()
            .optionalStart().appendPattern("XX").optionalEnd()
            .optionalStart().appendPattern("X").optionalEnd()
            .toFormatter();

    private final AppProperties.Payments config;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final AtomicReference<CachedToken> cachedToken = new AtomicReference<>();

    private record CachedToken(String token, Instant expiresAt) {
        boolean isValid(Clock clock) {
            return token != null && expiresAt != null && clock.instant().isBefore(expiresAt.minusSeconds(60));
        }
    }

    @Autowired
    public AirwallexPaymentGateway(AppProperties appProperties, ObjectMapper objectMapper) {
        this(appProperties, objectMapper, Clock.systemUTC());
    }

    public AirwallexPaymentGateway(AppProperties appProperties, ObjectMapper objectMapper, Clock clock) {
        this.config = appProperties.payments();
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.restClient = RestClient.builder()
                .baseUrl(config.apiBaseUrl())
                .build();
    }

    @Override
    public String providerName() {
        return "airwallex";
    }

    public boolean isLiveApiConfigured() {
        return config.clientId() != null && !config.clientId().isBlank()
                && config.apiKey() != null && !config.apiKey().isBlank();
    }

    public boolean isSandboxMode() {
        return config.sandboxMode();
    }

    @Override
    public CheckoutSessionResult createHostedCheckout(
            String orderNumber,
            long totalCentsUsd,
            String customerEmail,
            String returnUrl,
            String cancelUrl
    ) {
        if (!isLiveApiConfigured()) {
            String checkoutId = "awx_chk_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
            String paymentId = "int_dev_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
            return new CheckoutSessionResult(checkoutId, paymentId, null);
        }

        String bearer = getBearerToken();
        BigDecimal amountUsd = BigDecimal.valueOf(totalCentsUsd, 2);

        Map<String, Object> body = Map.of(
                "request_id", UUID.randomUUID().toString(),
                "amount", amountUsd,
                "currency", "USD",
                "merchant_order_id", orderNumber,
                "return_url", returnUrl,
                "metadata", Map.of(
                        "orderNumber", orderNumber,
                        "customerEmail", customerEmail,
                        "incoterms", "DAP"
                )
        );

        String responseBody = restClient.post()
                .uri("/api/v1/pa/payment_intents/create")
                .header("Authorization", "Bearer " + bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);

        JsonNode root = objectMapper.readTree(responseBody);
        String intentId = root.path("id").asText();
        String clientSecret = root.path("client_secret").asText();
        if (intentId.isBlank() || clientSecret.isBlank()) {
            throw new IllegalStateException("Airwallex PaymentIntent creation returned an incomplete response.");
        }

        String checkoutUrl = config.checkoutBaseUrl()
                + "/#/standalone/checkout"
                + "?intent_id=" + urlEncode(intentId)
                + "&client_secret=" + urlEncode(clientSecret)
                + "&currency=USD"
                + "&mode=payment"
                + "&successUrl=" + urlEncode(returnUrl)
                + "&failUrl=" + urlEncode(cancelUrl);

        return new CheckoutSessionResult("awx_hpp_" + intentId, intentId, checkoutUrl);
    }

    @Override
    public RefundResult issueRefund(
            String providerPaymentId,
            long refundAmountCentsUsd,
            String reason
    ) {
        if (!isLiveApiConfigured() || providerPaymentId == null || providerPaymentId.startsWith("int_dev_") || providerPaymentId.startsWith("int_sea_")) {
            String localRefundId = "ref_dev_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            log.info("Issued local sandbox refund {} for intent {} (${})", localRefundId, providerPaymentId, refundAmountCentsUsd / 100.0);
            return new RefundResult(localRefundId, refundAmountCentsUsd, "SUCCEEDED");
        }

        String bearer = getBearerToken();
        BigDecimal amountUsd = BigDecimal.valueOf(refundAmountCentsUsd, 2);
        Map<String, Object> body = Map.of(
                "request_id", UUID.randomUUID().toString(),
                "payment_intent_id", providerPaymentId,
                "amount", amountUsd,
                "reason", "REQUESTED_BY_CUSTOMER",
                "metadata", Map.of("adminReason", reason == null ? "" : reason)
        );

        String responseBody = restClient.post()
                .uri("/api/v1/pa/refunds/create")
                .header("Authorization", "Bearer " + bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);

        JsonNode root = objectMapper.readTree(responseBody);
        String refundId = root.path("id").asText("ref_awx_" + UUID.randomUUID().toString().substring(0, 8));
        String status = root.path("status").asText("RECEIVED");
        return new RefundResult(refundId, refundAmountCentsUsd, status);
    }

    /**
     * Verifies Airwallex webhook signature using HMAC-SHA256(timestamp + rawPayload, webhookSecret)
     * with constant-time digest comparison, then parses the event payload.
     */
    @Override
    public VerifiedWebhookEvent verifyAndParseWebhook(
            String rawPayload,
            String signatureHeader,
            String timestampHeader
    ) {
        if (rawPayload == null || rawPayload.isBlank()) {
            throw new SecurityException("Empty webhook payload.");
        }
        if (signatureHeader == null || signatureHeader.isBlank() || timestampHeader == null || timestampHeader.isBlank()) {
            throw new SecurityException("Missing x-signature or x-timestamp header.");
        }

        String trimmedTimestamp = timestampHeader.trim();
        Instant webhookInstant;
        try {
            long rawEpoch = Long.parseLong(trimmedTimestamp);
            webhookInstant = rawEpoch >= 1_000_000_000_000L
                    ? Instant.ofEpochMilli(rawEpoch)
                    : Instant.ofEpochSecond(rawEpoch);
        } catch (NumberFormatException ex) {
            throw new SecurityException("Invalid Airwallex webhook timestamp header.");
        }
        if (Math.abs(Duration.between(webhookInstant, clock.instant()).toSeconds()) > WEBHOOK_REPLAY_WINDOW_SECONDS) {
            throw new SecurityException("Airwallex webhook timestamp is outside the allowed 5-minute replay window.");
        }

        String expectedSig = signPayload(trimmedTimestamp, rawPayload);
        byte[] expectedBytes = expectedSig.getBytes(StandardCharsets.UTF_8);
        byte[] actualBytes = signatureHeader.trim().toLowerCase().getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expectedBytes, actualBytes)) {
            throw new SecurityException("Invalid Airwallex webhook HMAC signature.");
        }

        JsonNode root = objectMapper.readTree(rawPayload);
        String eventId = root.path("id").asText();
        String eventName = root.path("name").asText();
        JsonNode obj = root.path("data").path("object");
        String paymentIntentId = obj.path("id").asText();
        if (paymentIntentId.isBlank()) {
            paymentIntentId = obj.path("payment_intent_id").asText();
        }
        if (eventId.isBlank() || eventName.isBlank() || paymentIntentId.isBlank()) {
            throw new IllegalArgumentException("Webhook payload missing required id, name, or payment intent id.");
        }

        // Optional FX / presentment snapshot (e.g., SGD PayNow, MYR FPX, CNY Alipay/WeChat)
        String presentmentCurrency = obj.path("presentment_currency").asText(
                obj.path("currency").asText("USD")
        );
        Long presentmentMinor = obj.has("presentment_amount_minor") && !obj.path("presentment_amount_minor").isNull()
                ? obj.path("presentment_amount_minor").asLong()
                : (obj.has("amount") && obj.path("amount").isNumber()
                    ? obj.path("amount").decimalValue().movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValue()
                    : null);
        String settlementCurrency = obj.path("settlement_currency").asText("USD");
        BigDecimal fxRate = obj.has("fx_rate_snapshot") && obj.path("fx_rate_snapshot").isNumber()
                ? obj.path("fx_rate_snapshot").decimalValue()
                : BigDecimal.ONE;

        return new VerifiedWebhookEvent(
                eventId,
                eventName,
                paymentIntentId,
                presentmentCurrency,
                presentmentMinor,
                settlementCurrency,
                fxRate
        );
    }

    /**
     * Computes Airwallex webhook HMAC-SHA256 hex signature: HMAC(secret, timestamp + payload).
     */
    public String signPayload(String timestamp, String rawPayload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(config.webhookSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = mac.doFinal((timestamp + rawPayload).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to compute Airwallex HMAC-SHA256 signature.", ex);
        }
    }

    public static Instant parseAirwallexTimestamp(String raw, Instant fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        String trimmed = raw.trim();
        try {
            return OffsetDateTime.parse(trimmed, AIRWALLEX_TIMESTAMP_FORMATTER).toInstant();
        } catch (DateTimeParseException ignored) {
            try {
                return Instant.parse(trimmed);
            } catch (DateTimeParseException ignoredAgain) {
                return fallback;
            }
        }
    }

    private String getBearerToken() {
        CachedToken existing = cachedToken.get();
        if (existing != null && existing.isValid(clock)) {
            return existing.token();
        }
        String responseBody = restClient.post()
                .uri("/api/v1/authentication/login")
                .header("x-client-id", config.clientId())
                .header("x-api-key", config.apiKey())
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of())
                .retrieve()
                .body(String.class);

        JsonNode root = objectMapper.readTree(responseBody);
        String token = root.path("token").asText();
        String expiresAtStr = root.path("expires_at").asText();
        if (token.isBlank()) {
            throw new IllegalStateException("Airwallex authentication failed to return a bearer token.");
        }
        Instant expiresAt = parseAirwallexTimestamp(expiresAtStr, clock.instant().plusSeconds(1500));
        cachedToken.set(new CachedToken(token, expiresAt));
        return token;
    }

    private static String urlEncode(String value) {
        return URLEncoder.encode(value == null ? "" : value, StandardCharsets.UTF_8);
    }
}
