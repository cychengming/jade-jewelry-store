package com.yuexi.jadestore;

import com.yuexi.jadestore.config.AppProperties;
import com.yuexi.jadestore.media.CloudflareMediaProvider;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CloudflareMediaProviderTest {

    private final CloudflareMediaProvider provider = new CloudflareMediaProvider(
            new AppProperties(
                    new AppProperties.Cors(List.of("http://localhost:3000")),
                    new AppProperties.Security("test-secret-1234567890", false, 8, "a@b.com", "pass"),
                    new AppProperties.Media("cloudflare", "https://media.yuexiatelier.com", "https://stream.yuexiatelier.com"),
                    AppProperties.Payments.defaults("airwallex")
            )
    );

    @Test
    void issuesPresignedUrlForValidNormalizedJpeg() {
        var res = provider.createImageUploadUrl("products", "image/jpeg", 250_000);
        assertThat(res.provider()).isEqualTo("cloudflare-r2");
        assertThat(res.providerId()).startsWith("products/").endsWith(".jpg");
        assertThat(res.publicUrl()).startsWith("https://media.yuexiatelier.com/products/");
    }

    @Test
    void rejectsSvgAndOversizedImages() {
        assertThatThrownBy(() -> provider.createImageUploadUrl("products", "image/svg+xml", 10_000))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> provider.createImageUploadUrl("products", "image/jpeg", 6L * 1024 * 1024))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
