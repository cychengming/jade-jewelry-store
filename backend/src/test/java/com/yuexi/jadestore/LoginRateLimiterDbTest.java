package com.yuexi.jadestore;

import com.yuexi.jadestore.admin.LoginRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class LoginRateLimiterDbTest {

    private static final class MutableClock extends Clock {
        private Instant current;

        MutableClock(Instant initial) {
            this.current = initial;
        }

        void advance(Duration delta) {
            this.current = this.current.plus(delta);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return current;
        }
    }

    private JdbcClient jdbc;
    private MutableClock clock;

    @BeforeEach
    void setUp() {
        String dbName = "ratelimit_" + UUID.randomUUID().toString().replace("-", "");
        DriverManagerDataSource ds = new DriverManagerDataSource(
                "jdbc:h2:mem:" + dbName + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
                "sa",
                ""
        );
        this.jdbc = JdbcClient.create(ds);
        this.clock = new MutableClock(Instant.parse("2026-12-24T09:00:00Z"));

        jdbc.sql("""
                CREATE TABLE admin_login_failures (
                    id        UUID PRIMARY KEY,
                    client_ip VARCHAR(128) NOT NULL,
                    email     VARCHAR(255) NOT NULL,
                    failed_at TIMESTAMP WITH TIME ZONE  NOT NULL
                )
                """).update();
    }

    @Test
    void sharesLockoutAcrossSeparateInstancesAndPurgesExpiredRows() {
        LoginRateLimiter instanceA = new LoginRateLimiter(jdbc, clock);
        LoginRateLimiter instanceB = new LoginRateLimiter(jdbc, clock);

        String ip = "203.0.113.42";
        String email = "owner@yuexiatelier.com";

        for (int i = 0; i < 3; i++) {
            instanceA.recordFailure(ip, email);
        }
        for (int i = 0; i < 2; i++) {
            instanceB.recordFailure(ip, email);
        }

        assertThat(instanceA.retryAfterSeconds(ip, email)).isGreaterThan(0L);
        assertThat(instanceB.retryAfterSeconds(ip, email)).isGreaterThan(0L);
        assertThat(instanceB.retryAfterSeconds(ip, "other@yuexiatelier.com")).isZero();

        instanceB.clearOnSuccess(ip, email);
        assertThat(instanceA.retryAfterSeconds(ip, email)).isZero();

        // Advance past 15-minute window and trigger IP spray test
        clock.advance(Duration.ofMinutes(16));
        assertThat(instanceA.purgeExpiredFailures()).isZero();

        for (int i = 0; i < 20; i++) {
            instanceA.recordFailure(ip, "spray" + i + "@example.com");
        }
        assertThat(instanceB.retryAfterSeconds(ip, "fresh@yuexiatelier.com")).isGreaterThan(0L);

        clock.advance(Duration.ofMinutes(15).plusSeconds(1));
        assertThat(instanceB.retryAfterSeconds(ip, "fresh@yuexiatelier.com")).isZero();
        assertThat(instanceA.purgeExpiredFailures()).isEqualTo(20);
    }
}
