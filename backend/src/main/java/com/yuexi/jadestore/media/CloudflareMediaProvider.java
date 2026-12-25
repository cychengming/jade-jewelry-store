package com.yuexi.jadestore.media;

import com.yuexi.jadestore.config.AppProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class CloudflareMediaProvider implements MediaStorageProvider {

    private static final Set<String> ALLOWED_IMAGE_MIMES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp"
    );
    private static final long MAX_IMAGE_BYTES = 5L * 1024 * 1024; // 5 MB post-normalization
    private static final String CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4";

    private final AppProperties.Media config;
    private final ObjectMapper objectMapper;
    private final R2SigV4Presigner sigV4Presigner;
    private final RestClient restClient;

    @Autowired
    public CloudflareMediaProvider(
            AppProperties properties,
            ObjectMapper objectMapper,
            R2SigV4Presigner sigV4Presigner
    ) {
        this.config = properties.media();
        this.objectMapper = objectMapper;
        this.sigV4Presigner = sigV4Presigner;
        this.restClient = RestClient.builder()
                .baseUrl(CLOUDFLARE_API_BASE)
                .build();
    }

    public boolean isR2Configured() {
        return notBlank(config.accountId())
                && notBlank(config.r2Bucket())
                && notBlank(config.r2AccessKeyId())
                && notBlank(config.r2SecretAccessKey());
    }

    public boolean isStreamConfigured() {
        return notBlank(config.accountId()) && notBlank(config.streamApiToken());
    }

    @Override
    public PresignedUploadResponse createImageUploadUrl(
            String folder,
            String contentType,
            long contentLengthBytes
    ) {
        if (contentType == null || !ALLOWED_IMAGE_MIMES.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Unsupported image MIME type. Allowed: image/jpeg, image/png, image/webp.");
        }
        if (contentLengthBytes <= 0 || contentLengthBytes > MAX_IMAGE_BYTES) {
            throw new IllegalArgumentException("Normalized image size must be between 1 byte and 5 MB.");
        }

        String safeFolder = ("certificates".equalsIgnoreCase(folder)) ? "certificates" : "products";
        String normalizedContentType = contentType.toLowerCase(Locale.ROOT);
        String ext = switch (normalizedContentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
        String objectKey = safeFolder + "/" + UUID.randomUUID() + ext;
        String base = stripTrailingSlash(config.r2PublicBaseUrl());
        String publicUrl = base + "/" + objectKey;

        if (isR2Configured()) {
            String presignedPutUrl = sigV4Presigner.presignPutUrl(
                    config.accountId(),
                    config.r2Bucket(),
                    config.r2AccessKeyId(),
                    config.r2SecretAccessKey(),
                    objectKey,
                    normalizedContentType,
                    600,
                    Instant.now()
            );
            return new PresignedUploadResponse(
                    "cloudflare-r2",
                    "CLOUDFLARE_R2",
                    objectKey,
                    presignedPutUrl,
                    publicUrl,
                    null,
                    600
            );
        }

        return new PresignedUploadResponse(
                "cloudflare-r2",
                "LOCAL_INLINE",
                objectKey,
                null,
                publicUrl,
                null,
                600
        );
    }

    @Override
    public PresignedUploadResponse createVideoDirectUploadUrl(int maxDurationSeconds) {
        int clampedDuration = Math.min(Math.max(10, maxDurationSeconds), 180);
        String subdomain = stripTrailingSlash(config.streamCustomerSubdomain());

        if (isStreamConfigured()) {
            String responseBody = restClient.post()
                    .uri("/accounts/{accountId}/stream/direct_upload", config.accountId().trim())
                    .header("Authorization", "Bearer " + config.streamApiToken().trim())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "maxDurationSeconds", clampedDuration,
                            "requireSignedURLs", false
                    ))
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(responseBody);
            if (!root.path("success").asBoolean(false)) {
                throw new IllegalStateException("Cloudflare Stream direct_upload API returned success=false.");
            }
            JsonNode result = root.path("result");
            String uid = result.path("uid").asText("");
            String uploadUrl = result.path("uploadURL").asText("");
            if (uid.isBlank() || uploadUrl.isBlank()) {
                throw new IllegalStateException("Cloudflare Stream direct_upload response missing uid or uploadURL.");
            }

            String hlsUrl = subdomain + "/" + uid + "/manifest/video.m3u8";
            String thumbUrl = subdomain + "/" + uid + "/thumbnails/thumbnail.jpg?time=1s";
            return new PresignedUploadResponse(
                    "cloudflare-stream",
                    "CLOUDFLARE_STREAM",
                    uid,
                    uploadUrl,
                    hlsUrl,
                    thumbUrl,
                    1800
            );
        }

        String streamUid = "cf-stream-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String playbackUrl = subdomain + "/" + streamUid + "/manifest/video.m3u8";
        return new PresignedUploadResponse(
                "cloudflare-stream",
                "LOCAL_SANDBOX",
                streamUid,
                null,
                playbackUrl,
                null,
                1800
        );
    }

    /**
     * Verifies Cloudflare Stream webhook signature header: {@code Webhook-Signature: time=<ts>,sig1=<hex>}.
     * Signature is HMAC-SHA256(streamWebhookSecret, time + "." + rawPayload).
     */
    @Override
    public StreamWebhookEvent verifyAndParseStreamWebhook(String rawPayload, String webhookSignatureHeader) {
        if (!notBlank(config.streamWebhookSecret())) {
            throw new SecurityException("Cloudflare Stream webhook secret is not configured.");
        }
        if (!notBlank(rawPayload)) {
            throw new SecurityException("Empty Cloudflare Stream webhook payload.");
        }
        if (!notBlank(webhookSignatureHeader)) {
            throw new SecurityException("Missing Webhook-Signature header.");
        }

        String timestamp = null;
        String sig1 = null;
        for (String part : webhookSignatureHeader.split(",")) {
            String trimmed = part.trim();
            if (trimmed.startsWith("time=")) {
                timestamp = trimmed.substring(5).trim();
            } else if (trimmed.startsWith("sig1=")) {
                sig1 = trimmed.substring(5).trim().toLowerCase(Locale.ROOT);
            }
        }
        if (!notBlank(timestamp) || !notBlank(sig1)) {
            throw new SecurityException("Malformed Cloudflare Stream Webhook-Signature header.");
        }

        String expectedSig = signStreamWebhook(timestamp, rawPayload);
        if (!MessageDigest.isEqual(
                expectedSig.getBytes(StandardCharsets.UTF_8),
                sig1.getBytes(StandardCharsets.UTF_8))) {
            throw new SecurityException("Invalid Cloudflare Stream webhook HMAC signature.");
        }

        JsonNode root = objectMapper.readTree(rawPayload);
        String uid = root.path("uid").asText("");
        if (uid.isBlank()) {
            throw new IllegalArgumentException("Cloudflare Stream webhook missing uid.");
        }
        boolean readyToStream = root.path("readyToStream").asBoolean(false);
        String state = root.path("status").path("state").asText(readyToStream ? "ready" : "inprogress");
        double rawDuration = root.path("duration").asDouble(-1);
        Integer durationSeconds = rawDuration > 0 ? (int) Math.round(rawDuration) : null;
        String hlsUrl = root.path("playback").path("hls").asText(null);
        String thumbUrl = root.path("thumbnail").asText(null);

        return new StreamWebhookEvent(uid, readyToStream, state, durationSeconds, hlsUrl, thumbUrl);
    }

    public String signStreamWebhook(String timestamp, String rawPayload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(config.streamWebhookSecret().trim().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = mac.doFinal((timestamp + "." + rawPayload).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to sign Cloudflare Stream webhook payload.", ex);
        }
    }

    private static String stripTrailingSlash(String url) {
        if (url == null) return "";
        String trimmed = url.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    private static boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }
}
