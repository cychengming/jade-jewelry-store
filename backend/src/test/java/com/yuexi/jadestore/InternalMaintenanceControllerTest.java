package com.yuexi.jadestore;

import com.yuexi.jadestore.admin.LoginRateLimiter;
import com.yuexi.jadestore.config.AppProperties;
import com.yuexi.jadestore.notifications.EmailOutboxService;
import com.yuexi.jadestore.ops.InternalMaintenanceController;
import com.yuexi.jadestore.orders.OrderPaymentService;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class InternalMaintenanceControllerTest {

    private AppProperties propsWithToken(String token) {
        return new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:3000")),
                new AppProperties.Security("secret", false, 8, "", ""),
                AppProperties.Media.defaults("https://media.example.com", "https://stream.example.com"),
                AppProperties.Payments.defaults("airwallex"),
                AppProperties.Notifications.defaults(),
                new AppProperties.Internal(token)
        );
    }

    @Test
    void rejectsMissingWrongOrUnconfiguredToken() {
        OrderPaymentService paymentService = mock(OrderPaymentService.class);
        EmailOutboxService outboxService = mock(EmailOutboxService.class);
        LoginRateLimiter rateLimiter = mock(LoginRateLimiter.class);

        InternalMaintenanceController configured = new InternalMaintenanceController(
                propsWithToken("super-secret-token"),
                paymentService,
                outboxService,
                rateLimiter
        );

        assertThatThrownBy(() -> configured.runMaintenance(null))
                .isInstanceOf(SecurityException.class);
        assertThatThrownBy(() -> configured.runMaintenance("wrong-token"))
                .isInstanceOf(SecurityException.class);

        InternalMaintenanceController unconfigured = new InternalMaintenanceController(
                propsWithToken(""),
                paymentService,
                outboxService,
                rateLimiter
        );
        assertThatThrownBy(() -> unconfigured.runMaintenance("anything"))
                .isInstanceOf(SecurityException.class);

        verifyNoInteractions(paymentService, outboxService, rateLimiter);
    }

    @Test
    void executesMaintenanceTasksWithValidToken() {
        OrderPaymentService paymentService = mock(OrderPaymentService.class);
        EmailOutboxService outboxService = mock(EmailOutboxService.class);
        LoginRateLimiter rateLimiter = mock(LoginRateLimiter.class);

        when(paymentService.releaseExpiredReservations()).thenReturn(2);
        when(outboxService.dispatchDueEmails(25)).thenReturn(new EmailOutboxService.DispatchSummary(3, 2, 1));
        when(rateLimiter.purgeExpiredFailures()).thenReturn(7);

        InternalMaintenanceController controller = new InternalMaintenanceController(
                propsWithToken("super-secret-token"),
                paymentService,
                outboxService,
                rateLimiter
        );

        var res = controller.runMaintenance("super-secret-token");
        assertThat(res.expiredReservationsReleased()).isEqualTo(2);
        assertThat(res.emailsClaimed()).isEqualTo(3);
        assertThat(res.emailsSent()).isEqualTo(2);
        assertThat(res.emailsFailedOrRetrying()).isEqualTo(1);
        assertThat(res.loginFailuresPurged()).isEqualTo(7);
        assertThat(res.executedAt()).isNotNull();

        verify(paymentService).releaseExpiredReservations();
        verify(outboxService).dispatchDueEmails(25);
        verify(rateLimiter).purgeExpiredFailures();
    }
}
