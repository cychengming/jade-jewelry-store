package com.yuexi.jadestore;

import com.yuexi.jadestore.config.AppProperties;
import com.yuexi.jadestore.orders.LookupTokenCipher;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class LookupTokenCipherTest {

    private LookupTokenCipher createCipher() {
        return new LookupTokenCipher(new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:3000")),
                new AppProperties.Security("unit-test-hmac-sha256-secret-32-bytes!", false, 8, "", ""),
                AppProperties.Media.defaults("https://media.example.com", "https://stream.example.com"),
                AppProperties.Payments.defaults("airwallex")
        ));
    }

    @Test
    void encryptsAndDecryptsWithRandomIv() {
        LookupTokenCipher cipher = createCipher();
        String token = "tok_a1b2c3d4e5f6a1b2c3d4e5f6";

        String enc1 = cipher.encrypt(token);
        String enc2 = cipher.encrypt(token);

        assertThat(enc1).startsWith("v1:");
        assertThat(enc2).startsWith("v1:");
        assertThat(enc1).isNotEqualTo(enc2);

        assertThat(cipher.decrypt(enc1)).contains(token);
        assertThat(cipher.decrypt(enc2)).contains(token);
    }

    @Test
    void returnsEmptyOnTamperedOrInvalidCiphertext() {
        LookupTokenCipher cipher = createCipher();
        String enc = cipher.encrypt("tok_secret_value");
        String tampered = enc.substring(0, enc.length() - 2) + "XX";

        assertThat(cipher.decrypt(tampered)).isEmpty();
        assertThat(cipher.decrypt("not-prefixed")).isEmpty();
        assertThat(cipher.decrypt("v1:not_valid_base64!!")).isEmpty();
        assertThat(cipher.decrypt(null)).isEmpty();
        assertThat(cipher.encrypt("  ")).isNull();
    }
}
