package com.yuexi.jadestore.checkout;

import java.math.BigDecimal;

/**
 * Provider-agnostic payment gateway contract (Mainland China entity -> Southeast Asia).
 * Primary implementation: Airwallex Hosted Checkout (PayNow SG, SEA wallets, Alipay+, WeChat Pay, Cards).
 * Secondary / drop-in option: Antom (Alipay+).
 */
public interface PaymentGateway {

    String providerName();

    record CheckoutSessionResult(
            String providerCheckoutId,
            String providerPaymentId,
            String checkoutUrl
    ) {}

    record RefundResult(
            String providerRefundId,
            long refundedAmountCentsUsd,
            String status
    ) {}

    record VerifiedWebhookEvent(
            String providerEventId,
            String eventType,
            String providerPaymentId,
            String presentmentCurrency,
            Long presentmentAmountMinor,
            String settlementCurrency,
            BigDecimal fxRateSnapshot
    ) {}

    CheckoutSessionResult createHostedCheckout(
            String orderNumber,
            long totalCentsUsd,
            String customerEmail,
            String returnUrl,
            String cancelUrl
    );

    RefundResult issueRefund(
            String providerPaymentId,
            long refundAmountCentsUsd,
            String reason
    );

    VerifiedWebhookEvent verifyAndParseWebhook(
            String rawPayload,
            String signatureHeader,
            String timestampHeader
    );
}
