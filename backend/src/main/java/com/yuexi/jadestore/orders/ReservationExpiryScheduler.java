package com.yuexi.jadestore.orders;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically releases expired 30-minute checkout locks and expired VIP holds
 * so abandoned carts never permanently freeze one-of-a-kind jade inventory.
 */
@Component
public class ReservationExpiryScheduler {

    private final OrderPaymentService orderPaymentService;

    public ReservationExpiryScheduler(OrderPaymentService orderPaymentService) {
        this.orderPaymentService = orderPaymentService;
    }

    @Scheduled(fixedDelay = 60_000)
    public void sweepExpiredLocks() {
        orderPaymentService.releaseExpiredReservations();
    }
}
