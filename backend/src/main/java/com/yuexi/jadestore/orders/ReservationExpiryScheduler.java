package com.yuexi.jadestore.orders;

import com.yuexi.jadestore.admin.LoginRateLimiter;
import com.yuexi.jadestore.notifications.EmailOutboxService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically releases expired 30-minute checkout locks and expired VIP holds,
 * dispatches due transactional outbox emails, and purges expired login failure rows
 * on warm backend instances (complementing Cloud Scheduler for scale-to-zero).
 */
@Component
public class ReservationExpiryScheduler {

    private final OrderPaymentService orderPaymentService;
    private final EmailOutboxService emailOutboxService;
    private final LoginRateLimiter loginRateLimiter;

    public ReservationExpiryScheduler(
            OrderPaymentService orderPaymentService,
            EmailOutboxService emailOutboxService,
            LoginRateLimiter loginRateLimiter
    ) {
        this.orderPaymentService = orderPaymentService;
        this.emailOutboxService = emailOutboxService;
        this.loginRateLimiter = loginRateLimiter;
    }

    @Scheduled(fixedDelay = 60_000)
    public void sweepExpiredLocks() {
        orderPaymentService.releaseExpiredReservations();
        emailOutboxService.dispatchDueEmails(20);
        loginRateLimiter.purgeExpiredFailures();
    }
}
