package com.yuexi.jadestore.admin;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Sliding-window brute-force rate limiter for admin login attempts:
 * - Max 5 failed attempts per (IP, email) within 15 minutes.
 * - Max 20 failed attempts per IP across all emails within 15 minutes.
 *
 * Uses PostgreSQL (admin_login_failures) when JdbcClient is provided so rate limits
 * persist across Cloud Run instances and cold starts, with an in-memory mode for pure unit tests.
 */
@Service
public class LoginRateLimiter {

    static final Duration WINDOW = Duration.ofMinutes(15);
    static final int MAX_ATTEMPTS_PER_IP_EMAIL = 5;
    static final int MAX_ATTEMPTS_PER_IP = 20;
    private static final int MAX_TRACKED_BUCKETS = 10_000;

    private final JdbcClient jdbc;
    private final Clock clock;
    private final Map<String, Deque<Instant>> ipEmailFailures = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> ipFailures = new ConcurrentHashMap<>();

    @Autowired
    public LoginRateLimiter(JdbcClient jdbc) {
        this(jdbc, Clock.systemUTC());
    }

    public LoginRateLimiter(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public LoginRateLimiter() {
        this((JdbcClient) null, Clock.systemUTC());
    }

    public LoginRateLimiter(Clock clock) {
        this((JdbcClient) null, clock);
    }

    /**
     * Returns 0 if login attempt is permitted, or seconds remaining until the lockout clears.
     */
    public long retryAfterSeconds(String ip, String normalizedEmail) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(WINDOW);
        String safeIp = normalizeIp(ip);
        String safeEmail = normalizeEmail(normalizedEmail);

        if (jdbc != null) {
            OffsetDateTime cutoffTs = OffsetDateTime.ofInstant(cutoff, ZoneOffset.UTC);
            long emailWait = dbBucketRetryAfter(
                    """
                    SELECT COUNT(*) AS cnt, MIN(failed_at) AS oldest
                    FROM admin_login_failures
                    WHERE client_ip = :ip AND email = :email AND failed_at > :cutoff
                    """,
                    Map.of("ip", safeIp, "email", safeEmail, "cutoff", cutoffTs),
                    MAX_ATTEMPTS_PER_IP_EMAIL,
                    now
            );
            long ipWait = dbBucketRetryAfter(
                    """
                    SELECT COUNT(*) AS cnt, MIN(failed_at) AS oldest
                    FROM admin_login_failures
                    WHERE client_ip = :ip AND failed_at > :cutoff
                    """,
                    Map.of("ip", safeIp, "cutoff", cutoffTs),
                    MAX_ATTEMPTS_PER_IP,
                    now
            );
            return Math.max(emailWait, ipWait);
        }

        long emailWait = bucketRetryAfter(ipEmailFailures, ipEmailKey(safeIp, safeEmail), MAX_ATTEMPTS_PER_IP_EMAIL, cutoff, now);
        long ipWait = bucketRetryAfter(ipFailures, ipKey(safeIp), MAX_ATTEMPTS_PER_IP, cutoff, now);
        return Math.max(emailWait, ipWait);
    }

    public void recordFailure(String ip, String normalizedEmail) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(WINDOW);
        String safeIp = normalizeIp(ip);
        String safeEmail = normalizeEmail(normalizedEmail);

        if (jdbc != null) {
            jdbc.sql("""
                    INSERT INTO admin_login_failures (id, client_ip, email, failed_at)
                    VALUES (:id, :ip, :email, :failedAt)
                    """)
                    .param("id", UUID.randomUUID())
                    .param("ip", safeIp)
                    .param("email", safeEmail)
                    .param("failedAt", OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
                    .update();
            return;
        }

        evictIfOversized(ipEmailFailures, cutoff);
        evictIfOversized(ipFailures, cutoff);

        appendFailure(ipEmailFailures, ipEmailKey(safeIp, safeEmail), now, cutoff);
        appendFailure(ipFailures, ipKey(safeIp), now, cutoff);
    }

    public void clearOnSuccess(String ip, String normalizedEmail) {
        String safeIp = normalizeIp(ip);
        String safeEmail = normalizeEmail(normalizedEmail);

        if (jdbc != null) {
            jdbc.sql("""
                    DELETE FROM admin_login_failures
                    WHERE client_ip = :ip AND email = :email
                    """)
                    .param("ip", safeIp)
                    .param("email", safeEmail)
                    .update();
            return;
        }

        ipEmailFailures.remove(ipEmailKey(safeIp, safeEmail));
    }

    public int purgeExpiredFailures() {
        Instant cutoff = clock.instant().minus(WINDOW);
        if (jdbc != null) {
            return jdbc.sql("""
                    DELETE FROM admin_login_failures
                    WHERE failed_at <= :cutoff
                    """)
                    .param("cutoff", OffsetDateTime.ofInstant(cutoff, ZoneOffset.UTC))
                    .update();
        }
        int before = ipEmailFailures.size() + ipFailures.size();
        pruneMap(ipEmailFailures, cutoff);
        pruneMap(ipFailures, cutoff);
        int after = ipEmailFailures.size() + ipFailures.size();
        return Math.max(0, before - after);
    }

    private long dbBucketRetryAfter(String sql, Map<String, Object> params, int limit, Instant now) {
        var spec = jdbc.sql(sql);
        for (var entry : params.entrySet()) {
            spec = spec.param(entry.getKey(), entry.getValue());
        }
        return spec.query((rs, rowNum) -> {
            long count = rs.getLong("cnt");
            if (count < limit) {
                return 0L;
            }
            Timestamp oldestTs = rs.getTimestamp("oldest");
            if (oldestTs == null) {
                return 0L;
            }
            long remaining = Duration.between(now, oldestTs.toInstant().plus(WINDOW)).getSeconds();
            return Math.max(1L, remaining);
        }).single();
    }

    private long bucketRetryAfter(
            Map<String, Deque<Instant>> map,
            String key,
            int limit,
            Instant cutoff,
            Instant now
    ) {
        Deque<Instant> deque = map.get(key);
        if (deque == null) {
            return 0L;
        }
        synchronized (deque) {
            pruneOld(deque, cutoff);
            if (deque.size() < limit) {
                if (deque.isEmpty()) {
                    map.remove(key, deque);
                }
                return 0L;
            }
            Instant oldest = deque.peekFirst();
            if (oldest == null) {
                return 0L;
            }
            long remaining = Duration.between(now, oldest.plus(WINDOW)).getSeconds();
            return Math.max(1L, remaining);
        }
    }

    private void appendFailure(
            Map<String, Deque<Instant>> map,
            String key,
            Instant now,
            Instant cutoff
    ) {
        Deque<Instant> deque = map.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (deque) {
            pruneOld(deque, cutoff);
            deque.addLast(now);
        }
    }

    private static void pruneOld(Deque<Instant> deque, Instant cutoff) {
        while (!deque.isEmpty() && !deque.peekFirst().isAfter(cutoff)) {
            deque.pollFirst();
        }
    }

    private static void pruneMap(Map<String, Deque<Instant>> map, Instant cutoff) {
        map.forEach((key, deque) -> {
            synchronized (deque) {
                pruneOld(deque, cutoff);
                if (deque.isEmpty()) {
                    map.remove(key, deque);
                }
            }
        });
    }

    private static void evictIfOversized(Map<String, Deque<Instant>> map, Instant cutoff) {
        if (map.size() < MAX_TRACKED_BUCKETS) {
            return;
        }
        pruneMap(map, cutoff);
    }

    private static String normalizeIp(String ip) {
        if (ip == null || ip.isBlank()) {
            return "unknown";
        }
        String trimmed = ip.trim();
        return trimmed.length() > 128 ? trimmed.substring(0, 128) : trimmed;
    }

    private static String normalizeEmail(String email) {
        if (email == null) {
            return "";
        }
        String trimmed = email.trim().toLowerCase(Locale.ROOT);
        return trimmed.length() > 255 ? trimmed.substring(0, 255) : trimmed;
    }

    private static String ipKey(String ip) {
        return "ip:" + ip;
    }

    private static String ipEmailKey(String ip, String email) {
        return ip + "|" + email;
    }
}
