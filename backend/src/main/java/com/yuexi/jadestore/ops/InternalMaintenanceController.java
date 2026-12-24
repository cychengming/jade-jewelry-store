package com.yuexi.jadestore.ops;

import com.yuexi.jadestore.admin.LoginRateLimiter;
import com.yuexi.jadestore.config.AppProperties;
import com.yuexi.jadestore.notifications.EmailOutboxService;
import com.yuexi.jadestore.orders.OrderPaymentService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;

/**
 * Token-authenticated internal maintenance endpoint invoked by Google Cloud Scheduler
 * so expired 30-min checkout locks, email outbox retries, and rate-limiter pruning run
 * reliably even when Cloud Run scales backend instances to zero.
 */
@RestController
@RequestMapping("/api/internal/maintenance")
public class InternalMaintenanceController {

    public record MaintenanceRunResponse(
            int expiredReservationsReleased,
            int emailsClaimed,
            int emailsSent,
            int emailsFailedOrRetrying,
            int loginFailuresPurged,
            Instant executedAt
    ) {}

    private final AppProperties appProperties;
    private final OrderPaymentService orderPaymentService;
    private final EmailOutboxService emailOutboxService;
    private final LoginRateLimiter loginRateLimiter;

    public InternalMaintenanceController(
            AppProperties appProperties,
            OrderPaymentService orderPaymentService,
            EmailOutboxService emailOutboxService,
            LoginRateLimiter loginRateLimiter
    ) {
        this.appProperties = appProperties;
        this.orderPaymentService = orderPaymentService;
        this.emailOutboxService = emailOutboxService;
        this.loginRateLimiter = loginRateLimiter;
    }

    @PostMapping("/run")
    public MaintenanceRunResponse runMaintenance(
            @RequestHeader(name = "X-Maintenance-Token", required = false) String token
    ) {
        String configured = appProperties.internal().maintenanceToken();
        if (configured == null || configured.isBlank() || token == null || token.isBlank()) {
            throw new SecurityException("Unauthorized maintenance request.");
        }
        byte[] expectedBytes = configured.getBytes(StandardCharsets.UTF_8);
        byte[] actualBytes = token.getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expectedBytes, actualBytes)) {
            throw new SecurityException("Invalid maintenance token.");
        }

        int released = orderPaymentService.releaseExpiredReservations();
        var emailSummary = emailOutboxService.dispatchDueEmails(25);
        int purged = loginRateLimiter.purgeExpiredFailures();

        return new MaintenanceRunResponse(
                released,
                emailSummary.claimed(),
                emailSummary.sent(),
                emailSummary.failedOrRetrying(),
                purged,
                Instant.now()
        );
    }
}
