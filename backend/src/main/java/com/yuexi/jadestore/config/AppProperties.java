package com.yuexi.jadestore.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Cors cors,
        Security security,
        Media media,
        Payments payments,
        Notifications notifications,
        Internal internal
) {
    public static AppProperties of(Cors cors, Security security, Media media, Payments payments) {
        return new AppProperties(cors, security, media, payments, Notifications.defaults(), Internal.defaults());
    }

    public record Cors(List<String> allowedOrigins) {}

    public record Security(
            String sessionSecret,
            boolean cookieSecure,
            int sessionTtlHours,
            String bootstrapAdminEmail,
            String bootstrapAdminPassword
    ) {}

    public record Media(
            String provider,
            String accountId,
            String r2Bucket,
            String r2AccessKeyId,
            String r2SecretAccessKey,
            String r2PublicBaseUrl,
            String streamApiToken,
            String streamCustomerSubdomain,
            String streamWebhookSecret
    ) {
        public static Media defaults(String r2PublicBaseUrl, String streamCustomerSubdomain) {
            return new Media("cloudflare", "", "", "", "", r2PublicBaseUrl, "", streamCustomerSubdomain, "");
        }
    }

    public record Payments(
            String provider,
            boolean sandboxMode,
            String apiBaseUrl,
            String checkoutBaseUrl,
            String clientId,
            String apiKey,
            String webhookSecret,
            int reservationTtlMinutes,
            String frontendBaseUrl
    ) {
        public static Payments defaults(String provider) {
            return new Payments(provider, true, "https://api-demo.airwallex.com", "https://checkout-demo.airwallex.com",
                    "", "", "whsec_test", 30, "http://localhost:3000");
        }
    }

    public record Notifications(
            String provider,
            boolean enabled,
            String resendApiKey,
            String resendApiBaseUrl,
            String fromAddress,
            String replyTo
    ) {
        public static Notifications defaults() {
            return new Notifications(
                    "resend",
                    true,
                    "",
                    "https://api.resend.com",
                    "YUEXI ATELIER <concierge@yuexiatelier.com>",
                    "concierge@yuexiatelier.com"
            );
        }
    }

    public record Internal(String maintenanceToken) {
        public static Internal defaults() {
            return new Internal("");
        }
    }
}
