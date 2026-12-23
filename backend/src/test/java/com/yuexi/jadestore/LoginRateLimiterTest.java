package com.yuexi.jadestore;

import com.yuexi.jadestore.admin.LoginRateLimiter;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;

class LoginRateLimiterTest {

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
            return ZoneId.of("UTC");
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

    @Test
    void locksOutAfterFiveFailuresForFifteenMinutesAndClearsOnSuccess() {
        MutableClock clock = new MutableClock(Instant.parse("2026-12-23T09:00:00Z"));
        LoginRateLimiter limiter = new LoginRateLimiter(clock);

        String ip = "203.0.113.10";
        String email = "owner@yuexiatelier.com";

        for (int i = 0; i < 5; i++) {
            assertThat(limiter.retryAfterSeconds(ip, email)).isZero();
            limiter.recordFailure(ip, email);
        }

        assertThat(limiter.retryAfterSeconds(ip, email)).isGreaterThan(0L);
        // Different email on same IP is still permitted (until IP spray cap)
        assertThat(limiter.retryAfterSeconds(ip, "other@yuexiatelier.com")).isZero();

        // After 15 minutes + 1 second, window slides and unlocks
        clock.advance(Duration.ofMinutes(15).plusSeconds(1));
        assertThat(limiter.retryAfterSeconds(ip, email)).isZero();

        // Clearing on success resets bucket immediately
        for (int i = 0; i < 5; i++) {
            limiter.recordFailure(ip, email);
        }
        assertThat(limiter.retryAfterSeconds(ip, email)).isGreaterThan(0L);
        limiter.clearOnSuccess(ip, email);
        assertThat(limiter.retryAfterSeconds(ip, email)).isZero();
    }

    @Test
    void enforcesPerIpEmailSprayingLimitAtTwentyAttempts() {
        MutableClock clock = new MutableClock(Instant.parse("2026-12-23T10:00:00Z"));
        LoginRateLimiter limiter = new LoginRateLimiter(clock);
        String ip = "198.51.100.77";

        for (int i = 0; i < 20; i++) {
            assertThat(limiter.retryAfterSeconds(ip, "guess" + i + "@example.com")).isZero();
            limiter.recordFailure(ip, "guess" + i + "@example.com");
        }

        assertThat(limiter.retryAfterSeconds(ip, "brandnew@yuexiatelier.com")).isGreaterThan(0L);
        // Different IP is unaffected
        assertThat(limiter.retryAfterSeconds("198.51.100.88", "brandnew@yuexiatelier.com")).isZero();
    }
}
