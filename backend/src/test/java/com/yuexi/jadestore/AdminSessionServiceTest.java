package com.yuexi.jadestore;

import com.yuexi.jadestore.config.AdminSessionService;
import com.yuexi.jadestore.config.AppProperties;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AdminSessionServiceTest {

    private AdminSessionService createService() {
        AppProperties props = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:3000")),
                new AppProperties.Security(
                        "unit-test-hmac-sha256-secret-32-bytes!",
                        false,
                        8,
                        "curator@yuexiatelier.com",
                        "TestPass123!"
                ),
                new AppProperties.Media("cloudflare", "https://media.example.com", "https://stream.example.com"),
                AppProperties.Payments.defaults("airwallex")
        );
        return new AdminSessionService(props);
    }

    @Test
    void signsAndVerifiesValidAdminSession() {
        AdminSessionService service = createService();
        String token = service.sign("Curator@YuexiAtelier.com");

        var claims = service.verify(token);
        assertThat(claims).isPresent();
        assertThat(claims.get().email()).isEqualTo("curator@yuexiatelier.com");
        assertThat(claims.get().role()).isEqualTo("ROLE_ADMIN");
    }

    @Test
    void rejectsForgedOrTamperedSessionTokens() {
        AdminSessionService service = createService();
        String validToken = service.sign("curator@yuexiatelier.com");
        String tampered = validToken.substring(0, validToken.length() - 3) + "XXX";

        assertThat(service.verify(tampered)).isEmpty();
        assertThat(service.verify("Zm9yZ2Vk.aW52YWxpZA")).isEmpty();
        assertThat(service.verify("not-even-two-parts")).isEmpty();
        assertThat(service.verify(null)).isEmpty();
    }
}
