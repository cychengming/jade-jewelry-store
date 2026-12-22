package com.yuexi.jadestore.media;

import com.yuexi.jadestore.config.AppProperties;
import org.springframework.stereotype.Service;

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

    private final AppProperties properties;

    public CloudflareMediaProvider(AppProperties properties) {
        this.properties = properties;
    }

    @Override
    public PresignedUploadResponse createImageUploadUrl(
            String folder,
            String contentType,
            long contentLengthBytes
    ) {
        if (contentType == null || !ALLOWED_IMAGE_MIMES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException("Unsupported image MIME type. Allowed: image/jpeg, image/png, image/webp.");
        }
        if (contentLengthBytes <= 0 || contentLengthBytes > MAX_IMAGE_BYTES) {
            throw new IllegalArgumentException("Normalized image size must be between 1 byte and 5 MB.");
        }
        String safeFolder = ("certificates".equalsIgnoreCase(folder)) ? "certificates" : "products";
        String ext = switch (contentType.toLowerCase()) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
        String objectKey = safeFolder + "/" + UUID.randomUUID() + ext;
        String publicUrl = properties.media().r2PublicBaseUrl() + "/" + objectKey;
        // Phase 1 stub URL — replace with AWS S3 SDK v2 R2 presigner once CF_R2_* credentials are configured
        String presignedPutUrl = publicUrl + "?X-Amz-Signature=pending-r2-credentials";
        return new PresignedUploadResponse("cloudflare-r2", objectKey, presignedPutUrl, publicUrl, 600);
    }

    @Override
    public PresignedUploadResponse createVideoDirectUploadUrl(int maxDurationSeconds) {
        int clampedDuration = Math.min(Math.max(10, maxDurationSeconds), 180);
        String streamUid = "cf-stream-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String playbackUrl = properties.media().streamCustomerSubdomain() + "/" + streamUid + "/manifest/video.m3u8";
        // Phase 1 stub URL — replace with Cloudflare Stream Direct Creator Upload API call once CF_STREAM_TOKEN is set
        String uploadUrl = "https://upload.videodelivery.net/direct/" + streamUid + "?maxDuration=" + clampedDuration;
        return new PresignedUploadResponse("cloudflare-stream", streamUid, uploadUrl, playbackUrl, 1800);
    }
}
