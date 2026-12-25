package com.yuexi.jadestore;

import com.yuexi.jadestore.config.AppProperties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Boots the full Spring Boot application context to catch @ConfigurationProperties
 * binding errors, ambiguous constructors, or missing beans before Cloud Run deploy.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:context_boot_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE TABLE IF NOT EXISTS admin_users (id UUID PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE, password_hash VARCHAR(255) NOT NULL, totp_secret VARCHAR(128), active BOOLEAN NOT NULL DEFAULT TRUE)",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.flyway.enabled=false",
        "spring.task.scheduling.enabled=false"
})
class JadeStoreApplicationContextTest {

    @Autowired
    private AppProperties appProperties;

    @Test
    void bootsFullApplicationContextAndBindsAppProperties() {
        assertThat(appProperties).isNotNull();
        assertThat(appProperties.payments().provider()).isEqualTo("airwallex");
        assertThat(appProperties.notifications().provider()).isEqualTo("resend");
        assertThat(appProperties.internal()).isNotNull();
    }
}
