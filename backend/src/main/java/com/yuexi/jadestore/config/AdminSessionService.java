package com.yuexi.jadestore.config;

import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Signs and verifies HttpOnly admin session cookies using HMAC-SHA256.
 * Wire format: base64url({"email":"...","role":"ROLE_ADMIN","exp":1797...}).base64url(hmac)
 * Matches the Next.js Edge middleware verifier identically.
 */
@Service
public class AdminSessionService {

    public static final String COOKIE_NAME = "yuexi_admin_session";
    private static final String HMAC_ALG = "HmacSHA256";
    private static final Pattern EMAIL_PATTERN = Pattern.compile("\"email\"\\s*:\\s*\"([^\"]+)\"");
    private static final Pattern ROLE_PATTERN = Pattern.compile("\"role\"\\s*:\\s*\"([^\"]+)\"");
    private static final Pattern EXP_PATTERN = Pattern.compile("\"exp\"\\s*:\\s*(\\d+)");

    private final byte[] secretBytes;
    private final long ttlMillis;

    public AdminSessionService(AppProperties properties) {
        String secret = properties.security().sessionSecret();
        if (secret == null || secret.isBlank() || secret.length() < 16) {
            throw new IllegalStateException("app.security.session-secret must be at least 16 characters.");
        }
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.ttlMillis = Math.max(1, properties.security().sessionTtlHours()) * 3600_000L;
    }

    public record SessionClaims(String email, String role, long expEpochMillis) {}

    public String sign(String email) {
        long exp = Instant.now().toEpochMilli() + ttlMillis;
        String safeEmail = email.trim().toLowerCase().replace("\"", "");
        String json = "{\"email\":\"" + safeEmail + "\",\"role\":\"ROLE_ADMIN\",\"exp\":" + exp + "}";
        String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(json.getBytes(StandardCharsets.UTF_8));
        String signatureB64 = hmacBase64Url(payloadB64);
        return payloadB64 + "." + signatureB64;
    }

    public Optional<SessionClaims> verify(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.split("\\.");
        if (parts.length != 2 || parts[0].isEmpty() || parts[1].isEmpty()) {
            return Optional.empty();
        }
        String expectedSig = hmacBase64Url(parts[0]);
        if (!MessageDigest.isEqual(
                parts[1].getBytes(StandardCharsets.UTF_8),
                expectedSig.getBytes(StandardCharsets.UTF_8))) {
            return Optional.empty();
        }
        try {
            String json = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
            Matcher emailM = EMAIL_PATTERN.matcher(json);
            Matcher roleM = ROLE_PATTERN.matcher(json);
            Matcher expM = EXP_PATTERN.matcher(json);
            if (!emailM.find() || !roleM.find() || !expM.find()) {
                return Optional.empty();
            }
            String role = roleM.group(1);
            long exp = Long.parseLong(expM.group(1));
            if (!"ROLE_ADMIN".equals(role) || Instant.now().toEpochMilli() > exp) {
                return Optional.empty();
            }
            return Optional.of(new SessionClaims(emailM.group(1), role, exp));
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    private String hmacBase64Url(String payloadB64) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALG);
            mac.init(new SecretKeySpec(secretBytes, HMAC_ALG));
            byte[] raw = mac.doFinal(payloadB64.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute HMAC-SHA256", ex);
        }
    }
}
