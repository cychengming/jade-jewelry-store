package com.yuexi.jadestore;

import com.yuexi.jadestore.config.AppProperties;
import com.yuexi.jadestore.media.CloudflareMediaProvider;
import com.yuexi.jadestore.media.R2SigV4Presigner;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CloudflareMediaProviderTest {

    private final R2SigV4Presigner presigner = new R2SigV4Presigner();

    private CloudflareMediaProvider createProvider(AppProperties.Media mediaProps) {
        return new CloudflareMediaProvider(
                new AppProperties(
                        new AppProperties.Cors(List.of("http://localhost:3000")),
                        new AppProperties.Security("test-secret-1234567890", false, 8, "", ""),
                        mediaProps,
                        AppProperties.Payments.defaults("airwallex")
                ),
                new ObjectMapper(),
                presigner
        );
    }

    @Test
    void returnsLocalInlineModeWhenR2CredentialsMissing() {
        var provider = createProvider(
                AppProperties.Media.defaults("https://media.yuexiatelier.com", "https://stream.yuexiatelier.com")
        );
        var res = provider.createImageUploadUrl("products", "image/jpeg", 250_000);
        assertThat(res.provider()).isEqualTo("cloudflare-r2");
        assertThat(res.mode()).isEqualTo("LOCAL_INLINE");
        assertThat(res.uploadUrl()).isNull();
        assertThat(res.providerId()).startsWith("products/").endsWith(".jpg");
        assertThat(res.publicUrl()).startsWith("https://media.yuexiatelier.com/products/");
    }

    @Test
    void issuesRealSigV4PresignedUrlWhenR2Configured() {
        var provider = createProvider(new AppProperties.Media(
                "cloudflare",
                "acct123456",
                "yuexi-jade-media",
                "R2ACCESSKEY123",
                "R2SECRETKEY456789",
                "https://media.yuexiatelier.com/",
                "",
                "https://customer-demo.cloudflarestream.com/",
                "stream_whsec_test"
        ));

        var res = provider.createImageUploadUrl("certificates", "image/jpeg", 310_000);
        assertThat(res.provider()).isEqualTo("cloudflare-r2");
        assertThat(res.mode()).isEqualTo("CLOUDFLARE_R2");
        assertThat(res.providerId()).startsWith("certificates/").endsWith(".jpg");
        assertThat(res.publicUrl()).startsWith("https://media.yuexiatelier.com/certificates/");
        assertThat(res.uploadUrl())
                .startsWith("https://acct123456.r2.cloudflarestorage.com/yuexi-jade-media/certificates/")
                .contains("X-Amz-Algorithm=AWS4-HMAC-SHA256")
                .contains("X-Amz-Credential=R2ACCESSKEY123")
                .contains("X-Amz-SignedHeaders=content-type%3Bhost")
                .containsPattern("X-Amz-Signature=[0-9a-f]{64}$");
    }

    @Test
    void presignerProducesDeterministicSigV4SignatureForFixedInstant() {
        Instant fixed = Instant.parse("2026-12-23T12:00:00Z");
        String url1 = presigner.presignPutUrl(
                "acct123", "my-bucket", "AKID", "SECRET",
                "products/sample.jpg", "image/jpeg", 600, fixed
        );
        String url2 = presigner.presignPutUrl(
                "acct123", "my-bucket", "AKID", "SECRET",
                "products/sample.jpg", "image/jpeg", 600, fixed
        );
        assertThat(url1).isEqualTo(url2);
        assertThat(url1)
                .contains("X-Amz-Date=20261223T120000Z")
                .contains("X-Amz-Credential=AKID%2F20261223%2Fauto%2Fs3%2Faws4_request");
    }

    @Test
    void rejectsSvgAndOversizedImages() {
        var provider = createProvider(
                AppProperties.Media.defaults("https://media.yuexiatelier.com", "https://stream.yuexiatelier.com")
        );
        assertThatThrownBy(() -> provider.createImageUploadUrl("products", "image/svg+xml", 10_000))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> provider.createImageUploadUrl("products", "image/jpeg", 6L * 1024 * 1024))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void verifiesStreamWebhookSignatureAndRejectsTamperedPayloads() {
        var provider = createProvider(new AppProperties.Media(
                "cloudflare",
                "acct123456",
                "yuexi-jade-media",
                "",
                "",
                "https://media.yuexiatelier.com",
                "stream_tok",
                "https://customer-demo.cloudflarestream.com",
                "cf_stream_webhook_secret_123"
        ));

        String payload = """
                {
                  "uid": "uid_jade_888",
                  "readyToStream": true,
                  "status": { "state": "ready" },
                  "duration": 21.7,
                  "playback": { "hls": "https://customer-demo.cloudflarestream.com/uid_jade_888/manifest/video.m3u8" },
                  "thumbnail": "https://customer-demo.cloudflarestream.com/uid_jade_888/thumbnails/thumbnail.jpg"
                }
                """;
        String ts = "1798000000";
        String sig = provider.signStreamWebhook(ts, payload);
        String header = "time=" + ts + ",sig1=" + sig;

        var parsed = provider.verifyAndParseStreamWebhook(payload, header);
        assertThat(parsed.uid()).isEqualTo("uid_jade_888");
        assertThat(parsed.readyToStream()).isTrue();
        assertThat(parsed.state()).isEqualTo("ready");
        assertThat(parsed.durationSeconds()).isEqualTo(22);
        assertThat(parsed.hlsPlaybackUrl()).isEqualTo("https://customer-demo.cloudflarestream.com/uid_jade_888/manifest/video.m3u8");
        assertThat(parsed.thumbnailUrl()).isEqualTo("https://customer-demo.cloudflarestream.com/uid_jade_888/thumbnails/thumbnail.jpg");

        assertThatThrownBy(() -> provider.verifyAndParseStreamWebhook(payload, "time=" + ts + ",sig1=deadbeef"))
                .isInstanceOf(SecurityException.class)
                .hasMessageContaining("HMAC");
        assertThatThrownBy(() -> provider.verifyAndParseStreamWebhook(payload, null))
                .isInstanceOf(SecurityException.class);
    }
}
