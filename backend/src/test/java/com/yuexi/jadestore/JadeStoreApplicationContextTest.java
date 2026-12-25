package com.yuexi.jadestore;

import com.yuexi.jadestore.config.AppProperties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Boots the full Spring Boot web application on a real HTTP port to catch
 * @ConfigurationProperties binding errors, ambiguous constructors, missing beans,
 * or Tomcat/Actuator readiness failures before Cloud Run deploy.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:context_boot_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE TABLE IF NOT EXISTS admin_users (id UUID PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE, password_hash VARCHAR(255) NOT NULL, totp_secret VARCHAR(128), active BOOLEAN NOT NULL DEFAULT TRUE)",
                "spring.datasource.username=sa",
                "spring.datasource.password=",
                "spring.datasource.driver-class-name=org.h2.Driver",
                "spring.flyway.enabled=false",
                "spring.task.scheduling.enabled=false"
        }
)
class JadeStoreApplicationContextTest {

    @LocalServerPort
    private int port;

    @Autowired
    private AppProperties appProperties;

    @Test
    void bootsFullApplicationContextAndServesReadinessProbe() {
        assertThat(appProperties).isNotNull();
        assertThat(appProperties.payments().provider()).isEqualTo("airwallex");
        assertThat(appProperties.notifications().provider()).isEqualTo("resend");
        assertThat(appProperties.internal()).isNotNull();

        var response = RestClient.create("http://127.0.0.1:" + port)
                .get()
                .uri("/actuator/health/readiness")
                .retrieve()
                .toEntity(String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).contains("UP");
    }
}
