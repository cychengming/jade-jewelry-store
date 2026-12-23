package com.yuexi.jadestore.admin;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory sliding-window brute-force rate limiter for admin login attempts:
 * - Max 5 failed attempts per (IP, email) within 15 minutes.
 * - Max 20 failed attempts per IP across all emails within 15 minutes.
 */
@Service
public class LoginRateLimiter {

    static final Duration WINDOW = Duration.ofMinutes(15);
    static final int MAX_ATTEMPTS_PER_IP_EMAIL = 5;
    static final int MAX_ATTEMPTS_PER_IP = 20;
    private static final int MAX_TRACKED_BUCKETS = 10_000;

    private final Clock clock;
    private final Map<String, Deque<Instant>> ipEmailFailures = new ConcurrentHashMap<>();
    private final Map<String, Deque<Instant>> ipFailures = new ConcurrentHashMap<>();

    @Autowired
    public LoginRateLimiter() {
        this(Clock.systemUTC());
    }

    public LoginRateLimiter(Clock clock) {
        this.clock = clock;
    }

    /**
     * Returns 0 if login attempt is permitted, or seconds remaining until the lockout clears.
     */
    public long retryAfterSeconds(String ip, String normalizedEmail) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(WINDOW);

        long emailWait = bucketRetryAfter(ipEmailFailures, ipEmailKey(ip, normalizedEmail), MAX_ATTEMPTS_PER_IP_EMAIL, cutoff, now);
        long ipWait = bucketRetryAfter(ipFailures, ipKey(ip), MAX_ATTEMPTS_PER_IP, cutoff, now);
        return Math.max(emailWait, ipWait);
    }

    public void recordFailure(String ip, String normalizedEmail) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(WINDOW);

        evictIfOversized(ipEmailFailures, cutoff);
        evictIfOversized(ipFailures, cutoff);

        appendFailure(ipEmailFailures, ipEmailKey(ip, normalizedEmail), now, cutoff);
        appendFailure(ipFailures, ipKey(ip), now, cutoff);
    }

    public void clearOnSuccess(String ip, String normalizedEmail) {
        ipEmailFailures.remove(ipEmailKey(ip, normalizedEmail));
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

    private static void evictIfOversized(Map<String, Deque<Instant>> map, Instant cutoff) {
        if (map.size() < MAX_TRACKED_BUCKETS) {
            return;
        }
        map.forEach((key, deque) -> {
            synchronized (deque) {
                pruneOld(deque, cutoff);
                if (deque.isEmpty()) {
                    map.remove(key, deque);
                }
            }
        });
    }

    private static String ipKey(String ip) {
        return "ip:" + (ip == null || ip.isBlank() ? "unknown" : ip.trim());
    }

    private static String ipEmailKey(String ip, String email) {
        String safeIp = ip == null || ip.isBlank() ? "unknown" : ip.trim();
        String safeEmail = email == null ? "" : email.trim().toLowerCase();
        return safeIp + "|" + safeEmail;
    }
}
