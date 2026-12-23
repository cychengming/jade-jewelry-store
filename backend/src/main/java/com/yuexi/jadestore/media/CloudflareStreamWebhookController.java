package com.yuexi.jadestore.media;

import com.yuexi.jadestore.admin.AuditLogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Signed Cloudflare Stream webhook receiver.
 * Transitions VIDEO rows in {@code product_media} from UPLOADING -> READY (or FAILED)
 * with idempotent deduplication in {@code processed_webhook_events}.
 */
@RestController
@RequestMapping("/api/webhooks")
public class CloudflareStreamWebhookController {

    private static final Logger log = LoggerFactory.getLogger(CloudflareStreamWebhookController.class);

    private final MediaStorageProvider mediaStorageProvider;
    private final JdbcClient jdbc;
    private final AuditLogRepository auditLogRepository;

    public CloudflareStreamWebhookController(
            MediaStorageProvider mediaStorageProvider,
            JdbcClient jdbc,
            AuditLogRepository auditLogRepository
    ) {
        this.mediaStorageProvider = mediaStorageProvider;
        this.jdbc = jdbc;
        this.auditLogRepository = auditLogRepository;
    }

    @PostMapping("/cloudflare-stream")
    @Transactional
    public Map<String, Object> receiveStreamWebhook(
            @RequestBody String rawPayload,
            @RequestHeader(name = "Webhook-Signature", required = false) String webhookSignature
    ) {
        var event = mediaStorageProvider.verifyAndParseStreamWebhook(rawPayload, webhookSignature);
        String eventId = event.uid() + ":" + event.state();

        int inserted = jdbc.sql("""
                INSERT INTO processed_webhook_events (provider, provider_event_id, event_type)
                VALUES ('cloudflare-stream', :eventId, :eventType)
                ON CONFLICT (provider, provider_event_id) DO NOTHING
                """)
                .param("eventId", eventId)
                .param("eventType", "stream." + event.state())
                .update();

        if (inserted == 0) {
            log.info("Ignoring duplicate Cloudflare Stream webhook {}", eventId);
            return Map.of("ok", true, "duplicate", true, "uid", event.uid(), "status", event.state());
        }

        String nextStatus = null;
        int updatedRows = 0;

        if (event.readyToStream() || "ready".equalsIgnoreCase(event.state())) {
            nextStatus = "READY";
            updatedRows = jdbc.sql("""
                    UPDATE product_media
                    SET status = 'READY',
                        duration_seconds = COALESCE(:duration, duration_seconds),
                        playback_url = COALESCE(NULLIF(:hlsUrl, ''), playback_url),
                        thumbnail_url = COALESCE(NULLIF(:thumbUrl, ''), thumbnail_url)
                    WHERE provider_id = :uid AND media_type = 'VIDEO'
                    """)
                    .param("duration", event.durationSeconds())
                    .param("hlsUrl", event.hlsPlaybackUrl() == null ? "" : event.hlsPlaybackUrl())
                    .param("thumbUrl", event.thumbnailUrl() == null ? "" : event.thumbnailUrl())
                    .param("uid", event.uid())
                    .update();
        } else if ("error".equalsIgnoreCase(event.state())) {
            nextStatus = "FAILED";
            updatedRows = jdbc.sql("""
                    UPDATE product_media
                    SET status = 'FAILED'
                    WHERE provider_id = :uid AND media_type = 'VIDEO'
                    """)
                    .param("uid", event.uid())
                    .update();
        }

        if (updatedRows > 0 && nextStatus != null) {
            auditLogRepository.append(
                    "cloudflare-stream@system",
                    "VIDEO_TRANSCODED",
                    "MEDIA",
                    event.uid(),
                    "Cloudflare Stream video " + event.uid() + " marked " + nextStatus
                            + (event.durationSeconds() != null ? " (" + event.durationSeconds() + "s)." : ".")
            );
        }

        return Map.of(
                "ok", true,
                "duplicate", false,
                "uid", event.uid(),
                "status", nextStatus == null ? event.state() : nextStatus
        );
    }
}
