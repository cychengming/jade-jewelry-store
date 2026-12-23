package com.yuexi.jadestore;

import com.yuexi.jadestore.checkout.AirwallexPaymentGateway;
import com.yuexi.jadestore.config.AppProperties;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AirwallexPaymentGatewayTest {

    private final AirwallexPaymentGateway gateway = new AirwallexPaymentGateway(
            new AppProperties(
                    new AppProperties.Cors(List.of("http://localhost:3000")),
                    new AppProperties.Security("secret", false, 8, "a@b.com", "pw"),
                    new AppProperties.Media("cloudflare", "https://media.example.com", "https://stream.example.com"),
                    new AppProperties.Payments(
                            "airwallex",
                            true,
                            "https://api-demo.airwallex.com",
                            "https://checkout-demo.airwallex.com",
                            "",
                            "",
                            "whsec_unit_test_secret",
                            30,
                            "http://localhost:3000"
                    )
            ),
            new ObjectMapper()
    );

    @Test
    void verifiesValidAirwallexHmacSignatureAndParsesFxSnapshot() {
        String payload = """
                {
                  "id": "evt_test_001",
                  "name": "payment_intent.succeeded",
                  "data": {
                    "object": {
                      "id": "int_dev_123456",
                      "currency": "USD",
                      "amount": 4850.00,
                      "presentment_currency": "SGD",
                      "presentment_amount_minor": 649900,
                      "settlement_currency": "USD",
                      "fx_rate_snapshot": 1.340000
                    }
                  }
                }
                """;
        String timestamp = "1797910000000";
        String signature = gateway.signPayload(timestamp, payload);

        var event = gateway.verifyAndParseWebhook(payload, signature, timestamp);
        assertThat(event.providerEventId()).isEqualTo("evt_test_001");
        assertThat(event.eventType()).isEqualTo("payment_intent.succeeded");
        assertThat(event.providerPaymentId()).isEqualTo("int_dev_123456");
        assertThat(event.presentmentCurrency()).isEqualTo("SGD");
        assertThat(event.presentmentAmountMinor()).isEqualTo(649900L);
        assertThat(event.fxRateSnapshot()).isEqualByComparingTo(new BigDecimal("1.34"));
    }

    @Test
    void rejectsTamperedWebhookSignature() {
        String payload = "{\"id\":\"evt_bad\",\"name\":\"payment_intent.succeeded\",\"data\":{\"object\":{\"id\":\"int_1\"}}}";
        assertThatThrownBy(() -> gateway.verifyAndParseWebhook(payload, "deadbeef0000", "1797910000000"))
                .isInstanceOf(SecurityException.class)
                .hasMessageContaining("HMAC");
    }

    @Test
    void createsLocalSandboxCheckoutAndRefundWhenApiKeysOmitted() {
        var session = gateway.createHostedCheckout("YX-2026-9999", 485000, "buyer@example.sg", "http://localhost:3000/ok", "http://localhost:3000/cancel");
        assertThat(session.providerCheckoutId()).startsWith("awx_chk_");
        assertThat(session.providerPaymentId()).startsWith("int_dev_");
        assertThat(session.checkoutUrl()).isNull();

        var refund = gateway.issueRefund(session.providerPaymentId(), 485000, "Customer return");
        assertThat(refund.providerRefundId()).startsWith("ref_dev_");
        assertThat(refund.status()).isEqualTo("SUCCEEDED");
    }
}
