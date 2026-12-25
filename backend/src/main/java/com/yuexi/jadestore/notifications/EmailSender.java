package com.yuexi.jadestore.notifications;

/**
 * Provider-agnostic transactional email sender contract.
 */
public interface EmailSender {

    record SendResult(String providerMessageId, String mode) {}

    SendResult send(String to, String subject, String htmlBody, String textBody);
}
