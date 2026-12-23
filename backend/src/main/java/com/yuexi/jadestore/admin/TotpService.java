package com.yuexi.jadestore.admin;

import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayOutputStream;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.OptionalLong;
import java.util.regex.Pattern;

/**
 * Pure Java RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30-second window) service
 * compatible with Google Authenticator, 1Password, and Authy.
 */
@Service
public class TotpService {

    private static final String BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final int[] BASE32_LOOKUP = new int[128];
    private static final Pattern SIX_DIGITS = Pattern.compile("^\\d{6}$");
    private static final long STEP_SECONDS = 30L;
    private static final SecureRandom RANDOM = new SecureRandom();

    static {
        for (int i = 0; i < BASE32_LOOKUP.length; i++) {
            BASE32_LOOKUP[i] = -1;
        }
        for (int i = 0; i < BASE32_ALPHABET.length(); i++) {
            BASE32_LOOKUP[BASE32_ALPHABET.charAt(i)] = i;
        }
    }

    public String generateSecret() {
        byte[] bytes = new byte[20]; // 160-bit secret -> exact 32 Base32 characters
        RANDOM.nextBytes(bytes);
        return encodeBase32(bytes);
    }

    public String buildOtpAuthUri(String issuer, String accountEmail, String base32Secret) {
        String encodedIssuer = urlEncode(issuer);
        String encodedAccount = urlEncode(accountEmail);
        return "otpauth://totp/" + encodedIssuer + ":" + encodedAccount
                + "?secret=" + base32Secret
                + "&issuer=" + encodedIssuer
                + "&algorithm=SHA1&digits=6&period=30";
    }

    public String generateCode(String base32Secret, long timeStep) {
        byte[] keyBytes = decodeBase32(base32Secret);
        byte[] stepBytes = ByteBuffer.allocate(8).putLong(timeStep).array();
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(keyBytes, "HmacSHA1"));
            byte[] hash = mac.doFinal(stepBytes);
            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24)
                    | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8)
                    | (hash[offset + 3] & 0xFF);
            int otp = binary % 1_000_000;
            return String.format(Locale.ROOT, "%06d", otp);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate TOTP code", ex);
        }
    }

    /**
     * Verifies a 6-digit TOTP code within [-1, +1] 30-second steps and enforces monotonic
     * step replay protection when {@code lastUsedStep} is supplied.
     */
    public OptionalLong verifyCode(
            String base32Secret,
            String code,
            Instant now,
            Long lastUsedStep
    ) {
        if (base32Secret == null || base32Secret.isBlank() || code == null) {
            return OptionalLong.empty();
        }
        String normalizedCode = code.trim();
        if (!SIX_DIGITS.matcher(normalizedCode).matches()) {
            return OptionalLong.empty();
        }
        long currentStep = now.getEpochSecond() / STEP_SECONDS;
        byte[] providedBytes = normalizedCode.getBytes(StandardCharsets.UTF_8);

        for (long delta = -1; delta <= 1; delta++) {
            long candidateStep = currentStep + delta;
            if (lastUsedStep != null && candidateStep <= lastUsedStep) {
                continue;
            }
            String expectedCode = generateCode(base32Secret, candidateStep);
            if (MessageDigest.isEqual(expectedCode.getBytes(StandardCharsets.UTF_8), providedBytes)) {
                return OptionalLong.of(candidateStep);
            }
        }
        return OptionalLong.empty();
    }

    static String encodeBase32(byte[] data) {
        StringBuilder out = new StringBuilder((data.length * 8 + 4) / 5);
        int buffer = 0;
        int bitsLeft = 0;
        for (byte b : data) {
            buffer = (buffer << 8) | (b & 0xFF);
            bitsLeft += 8;
            while (bitsLeft >= 5) {
                int index = (buffer >> (bitsLeft - 5)) & 0x1F;
                bitsLeft -= 5;
                out.append(BASE32_ALPHABET.charAt(index));
            }
        }
        if (bitsLeft > 0) {
            int index = (buffer << (5 - bitsLeft)) & 0x1F;
            out.append(BASE32_ALPHABET.charAt(index));
        }
        return out.toString();
    }

    static byte[] decodeBase32(String input) {
        String cleaned = input == null ? "" : input
                .replace(" ", "")
                .replace("-", "")
                .replace("=", "")
                .toUpperCase(Locale.ROOT);
        if (cleaned.isEmpty()) {
            throw new IllegalArgumentException("Base32 secret is empty.");
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int buffer = 0;
        int bitsLeft = 0;
        for (int i = 0; i < cleaned.length(); i++) {
            char ch = cleaned.charAt(i);
            if (ch >= BASE32_LOOKUP.length || BASE32_LOOKUP[ch] < 0) {
                throw new IllegalArgumentException("Invalid Base32 character in TOTP secret.");
            }
            buffer = (buffer << 5) | BASE32_LOOKUP[ch];
            bitsLeft += 5;
            if (bitsLeft >= 8) {
                out.write((buffer >> (bitsLeft - 8)) & 0xFF);
                bitsLeft -= 8;
            }
        }
        return out.toByteArray();
    }

    private static String urlEncode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
