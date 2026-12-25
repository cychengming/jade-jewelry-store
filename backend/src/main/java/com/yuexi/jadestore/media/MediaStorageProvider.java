package com.yuexi.jadestore.media;

/**
 * Pluggable media storage abstraction (Section 4C of blueprint):
 * Default implementation uses Cloudflare R2 (images/certs) + Cloudflare Stream (HLS intro videos).
 * Can be swapped to Alibaba Cloud OSS + VOD (Singapore region) if Mainland China studio uploads are throttled.
 */
public interface MediaStorageProvider {

    record PresignedUploadResponse(
            String provider,
            String mode,
            String providerId,
            String uploadUrl,
            String publicUrl,
            String thumbnailUrl,
            int expiresInSeconds
    ) {}

    record StreamWebhookEvent(
            String uid,
            boolean readyToStream,
            String state,
            Integer durationSeconds,
            String hlsPlaybackUrl,
            String thumbnailUrl
    ) {}

    PresignedUploadResponse createImageUploadUrl(
            String folder,
            String contentType,
            long contentLengthBytes
    );

    PresignedUploadResponse createVideoDirectUploadUrl(
            int maxDurationSeconds
    );

    StreamWebhookEvent verifyAndParseStreamWebhook(
            String rawPayload,
            String webhookSignatureHeader
    );
}
