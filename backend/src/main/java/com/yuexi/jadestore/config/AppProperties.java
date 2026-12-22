package com.yuexi.jadestore.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Cors cors,
        Security security,
        Media media,
        Payments payments
) {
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
            String r2PublicBaseUrl,
            String streamCustomerSubdomain
    ) {}

    public record Payments(String provider) {}
}
