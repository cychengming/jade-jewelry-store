package com.yuexi.jadestore;

import com.yuexi.jadestore.admin.TotpService;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.OptionalLong;

import static org.assertj.core.api.Assertions.assertThat;

class TotpServiceTest {

    // RFC 6238 Appendix B ASCII "12345678901234567890" encoded in Base32
    private static final String RFC_TEST_SECRET_BASE32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

    private final TotpService totpService = new TotpService();

    @Test
    void matchesRfc6238Sha1Vectors() {
        // Epoch 59 -> step 1 -> 94287082 (6-digit: 287082)
        assertThat(totpService.generateCode(RFC_TEST_SECRET_BASE32, 59L / 30L)).isEqualTo("287082");
        // Epoch 1111111109 -> step 37037036 -> 07081804 (6-digit: 081804)
        assertThat(totpService.generateCode(RFC_TEST_SECRET_BASE32, 1111111109L / 30L)).isEqualTo("081804");
    }

    @Test
    void acceptsPlusMinusOneStepAndRejectsInvalidOrShortCodes() {
        Instant now = Instant.ofEpochSecond(90L); // step 3
        String prevStepCode = totpService.generateCode(RFC_TEST_SECRET_BASE32, 2L);
        String nextStepCode = totpService.generateCode(RFC_TEST_SECRET_BASE32, 4L);
        String twoStepsAgoCode = totpService.generateCode(RFC_TEST_SECRET_BASE32, 1L);

        assertThat(totpService.verifyCode(RFC_TEST_SECRET_BASE32, prevStepCode, now, null))
                .isEqualTo(OptionalLong.of(2L));
        assertThat(totpService.verifyCode(RFC_TEST_SECRET_BASE32, nextStepCode, now, null))
                .isEqualTo(OptionalLong.of(4L));
        assertThat(totpService.verifyCode(RFC_TEST_SECRET_BASE32, twoStepsAgoCode, now, null))
                .isEmpty();

        assertThat(totpService.verifyCode(RFC_TEST_SECRET_BASE32, "12345", now, null)).isEmpty();
        assertThat(totpService.verifyCode(RFC_TEST_SECRET_BASE32, "abcdef", now, null)).isEmpty();
        assertThat(totpService.verifyCode(RFC_TEST_SECRET_BASE32, "", now, null)).isEmpty();
    }

    @Test
    void preventsReplayingAlreadyUsedTimeStep() {
        Instant now = Instant.ofEpochSecond(120L); // step 4
        String step4Code = totpService.generateCode(RFC_TEST_SECRET_BASE32, 4L);

        OptionalLong firstUse = totpService.verifyCode(RFC_TEST_SECRET_BASE32, step4Code, now, null);
        assertThat(firstUse).isEqualTo(OptionalLong.of(4L));

        OptionalLong replayAttempt = totpService.verifyCode(RFC_TEST_SECRET_BASE32, step4Code, now, 4L);
        assertThat(replayAttempt).isEmpty();
    }

    @Test
    void buildsStandardOtpAuthUriAnd32CharSecret() {
        String secret = totpService.generateSecret();
        assertThat(secret).matches("^[A-Z2-7]{32}$");

        String uri = totpService.buildOtpAuthUri("YUEXI ATELIER", "owner@yuexiatelier.com", secret);
        assertThat(uri).startsWith("otpauth://totp/YUEXI%20ATELIER:owner%40yuexiatelier.com?");
        assertThat(uri).contains("secret=" + secret);
        assertThat(uri).contains("issuer=YUEXI%20ATELIER");
        assertThat(uri).contains("algorithm=SHA1&digits=6&period=30");
    }
}
