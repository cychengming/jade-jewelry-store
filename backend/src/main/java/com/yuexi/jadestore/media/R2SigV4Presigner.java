package com.yuexi.jadestore.media;

import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;

/**
 * Pure Java AWS Signature Version 4 presigner for Cloudflare R2 S3-compatible PUT uploads
 * (region "auto", service "s3").
 */
@Component
public class R2SigV4Presigner {

    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("yyyyMMdd").withZone(ZoneOffset.UTC);
    private static final DateTimeFormatter AMZ_DATE_FORMAT =
            DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC);

    public String presignPutUrl(
            String accountId,
            String bucket,
            String accessKeyId,
            String secretAccessKey,
            String objectKey,
            String contentType,
            int expiresInSeconds,
            Instant now
    ) {
        String host = accountId.trim() + ".r2.cloudflarestorage.com";
        String dateStamp = DATE_FORMAT.format(now);
        String amzDate = AMZ_DATE_FORMAT.format(now);
        String scope = dateStamp + "/auto/s3/aws4_request";

        String cleanKey = objectKey.startsWith("/") ? objectKey.substring(1) : objectKey;
        String canonicalUri = "/" + encodeRfc3986(bucket.trim(), false)
                + "/" + encodeRfc3986(cleanKey, true);

        String canonicalQuery = "X-Amz-Algorithm=AWS4-HMAC-SHA256"
                + "&X-Amz-Credential=" + encodeRfc3986(accessKeyId.trim() + "/" + scope, false)
                + "&X-Amz-Date=" + amzDate
                + "&X-Amz-Expires=" + expiresInSeconds
                + "&X-Amz-SignedHeaders=" + encodeRfc3986("content-type;host", false);

        String canonicalHeaders = "content-type:" + contentType.trim().toLowerCase() + "\n"
                + "host:" + host + "\n";
        String signedHeaders = "content-type;host";

        String canonicalRequest = "PUT\n"
                + canonicalUri + "\n"
                + canonicalQuery + "\n"
                + canonicalHeaders + "\n"
                + signedHeaders + "\n"
                + "UNSIGNED-PAYLOAD";

        String stringToSign = "AWS4-HMAC-SHA256\n"
                + amzDate + "\n"
                + scope + "\n"
                + sha256Hex(canonicalRequest);

        byte[] kDate = hmacSha256(("AWS4" + secretAccessKey.trim()).getBytes(StandardCharsets.UTF_8), dateStamp);
        byte[] kRegion = hmacSha256(kDate, "auto");
        byte[] kService = hmacSha256(kRegion, "s3");
        byte[] kSigning = hmacSha256(kService, "aws4_request");
        String signature = HexFormat.of().formatHex(hmacSha256(kSigning, stringToSign));

        return "https://" + host + canonicalUri + "?" + canonicalQuery + "&X-Amz-Signature=" + signature;
    }

    private static byte[] hmacSha256(byte[] key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute SigV4 HMAC-SHA256", ex);
        }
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

    private static String encodeRfc3986(String value, boolean keepSlashes) {
        byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
        StringBuilder out = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            int ch = b & 0xFF;
            if ((ch >= 'A' && ch <= 'Z')
                    || (ch >= 'a' && ch <= 'z')
                    || (ch >= '0' && ch <= '9')
                    || ch == '_' || ch == '-' || ch == '~' || ch == '.') {
                out.append((char) ch);
            } else if (keepSlashes && ch == '/') {
                out.append('/');
            } else {
                out.append('%');
                out.append(Character.toUpperCase(Character.forDigit((ch >> 4) & 0xF, 16)));
                out.append(Character.toUpperCase(Character.forDigit(ch & 0xF, 16)));
            }
        }
        return out.toString();
    }
}
