package com.yuexi.jadestore.media;

/**
 * Pluggable media storage abstraction (Section 4C of blueprint):
 * Default implementation uses Cloudflare R2 (images/certs) + Cloudflare Stream (HLS intro videos).
 * Can be swapped to Alibaba Cloud OSS + VOD (Singapore region) if Mainland China studio uploads are throttled.
 */
public interface MediaStorageProvider {

    record PresignedUploadResponse(
            String provider,
            String providerId,
            String uploadUrl,
            String publicUrl,
            int expiresInSeconds
    ) {}

    PresignedUploadResponse createImageUploadUrl(
            String folder,
            String contentType,
            long contentLengthBytes
    );

    PresignedUploadResponse createVideoDirectUploadUrl(
            int maxDurationSeconds
    );
}
