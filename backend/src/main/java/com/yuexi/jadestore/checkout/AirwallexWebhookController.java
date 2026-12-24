package com.yuexi.jadestore.checkout;

import com.yuexi.jadestore.orders.OrderPaymentService;
import com.yuexi.jadestore.orders.OrderPaymentService.WebhookProcessResult;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Signed Airwallex webhook receiver.
 * Verifies HMAC-SHA256(x-timestamp + rawPayload, webhookSecret) before touching any order or stock row.
 */
@RestController
@RequestMapping("/api/webhooks")
public class AirwallexWebhookController {

    private final PaymentGateway paymentGateway;
    private final OrderPaymentService orderPaymentService;

    public AirwallexWebhookController(
            PaymentGateway paymentGateway,
            OrderPaymentService orderPaymentService
    ) {
        this.paymentGateway = paymentGateway;
        this.orderPaymentService = orderPaymentService;
    }

    @PostMapping({"/airwallex", "/payments/airwallex"})
    public WebhookProcessResult receiveAirwallexWebhook(
            @RequestBody String rawPayload,
            @RequestHeader(name = "x-signature", required = false) String signature,
            @RequestHeader(name = "x-timestamp", required = false) String timestamp
    ) {
        var verified = paymentGateway.verifyAndParseWebhook(rawPayload, signature, timestamp);
        return orderPaymentService.handleVerifiedWebhook(paymentGateway.providerName(), verified);
    }
}
