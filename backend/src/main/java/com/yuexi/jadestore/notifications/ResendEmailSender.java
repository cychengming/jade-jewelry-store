package com.yuexi.jadestore.notifications;

import com.yuexi.jadestore.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Transactional email sender backed by Resend REST API when RESEND_API_KEY is configured,
 * falling back to structured log mode in local development when omitted.
 */
@Service
public class ResendEmailSender implements EmailSender {

    private static final Logger log = LoggerFactory.getLogger(ResendEmailSender.class);

    private final AppProperties.Notifications config;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public ResendEmailSender(AppProperties appProperties, ObjectMapper objectMapper) {
        this.config = appProperties.notifications();
        this.objectMapper = objectMapper;
        this.restClient = RestClient.builder()
                .baseUrl(config.resendApiBaseUrl())
                .build();
    }

    public boolean isLiveConfigured() {
        return config.enabled()
                && config.resendApiKey() != null
                && !config.resendApiKey().isBlank();
    }

    @Override
    public SendResult send(String to, String subject, String htmlBody, String textBody) {
        if (!isLiveConfigured()) {
            String fallbackId = "log_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            log.info("Email delivery in LOG_FALLBACK mode -> to={}, subject={}", maskEmail(to), subject);
            return new SendResult(fallbackId, "LOG_FALLBACK");
        }

        Map<String, Object> body = Map.of(
                "from", config.fromAddress(),
                "to", List.of(to),
                "reply_to", config.replyTo(),
                "subject", subject,
                "html", htmlBody,
                "text", textBody
        );

        String responseBody = restClient.post()
                .uri("/emails")
                .header("Authorization", "Bearer " + config.resendApiKey())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);

        JsonNode root = objectMapper.readTree(responseBody);
        String msgId = root.path("id").asText();
        if (msgId.isBlank()) {
            throw new IllegalStateException("Resend API returned an empty message id.");
        }
        return new SendResult(msgId, "RESEND_LIVE");
    }

    private static String maskEmail(String email) {
        if (email == null || email.isBlank()) {
            return "***";
        }
        int at = email.indexOf('@');
        if (at <= 1) {
            return "***" + (at >= 0 ? email.substring(at) : "");
        }
        return email.charAt(0) + "***" + email.substring(at);
    }
}
