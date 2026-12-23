package com.yuexi.jadestore.admin;

import com.yuexi.jadestore.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Bootstraps the first admin row in {@code admin_users} ONLY when the table is empty
 * and explicit {@code ADMIN_BOOTSTRAP_EMAIL} / {@code ADMIN_BOOTSTRAP_PASSWORD} env vars are set.
 * Fails closed when env vars are missing or password is shorter than 12 characters.
 */
@Component
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);
    private static final int MIN_PASSWORD_LENGTH = 12;

    private final JdbcClient jdbc;
    private final AppProperties properties;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogRepository auditLogRepository;

    public AdminBootstrapRunner(
            JdbcClient jdbc,
            AppProperties properties,
            PasswordEncoder passwordEncoder,
            AuditLogRepository auditLogRepository
    ) {
        this.jdbc = jdbc;
        this.properties = properties;
        this.passwordEncoder = passwordEncoder;
        this.auditLogRepository = auditLogRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        Long count = jdbc.sql("SELECT COUNT(*) FROM admin_users")
                .query(Long.class)
                .single();
        if (count != null && count > 0) {
            log.info("Admin bootstrap skipped: admin_users already has {} account(s).", count);
            return;
        }

        String rawEmail = properties.security().bootstrapAdminEmail();
        String rawPassword = properties.security().bootstrapAdminPassword();
        if (rawEmail == null || rawEmail.isBlank() || rawPassword == null || rawPassword.isBlank()) {
            log.warn("No rows in admin_users and ADMIN_BOOTSTRAP_EMAIL/ADMIN_BOOTSTRAP_PASSWORD are not set; admin login is locked until an admin is bootstrapped.");
            return;
        }

        String normalizedEmail = rawEmail.trim().toLowerCase(Locale.ROOT);
        if (rawPassword.length() < MIN_PASSWORD_LENGTH) {
            log.error("Refusing to bootstrap admin '{}': ADMIN_BOOTSTRAP_PASSWORD must be at least {} characters.", normalizedEmail, MIN_PASSWORD_LENGTH);
            return;
        }

        String hash = passwordEncoder.encode(rawPassword);
        int inserted = jdbc.sql("""
                INSERT INTO admin_users (email, password_hash, active)
                VALUES (:email, :hash, TRUE)
                ON CONFLICT (email) DO NOTHING
                """)
                .param("email", normalizedEmail)
                .param("hash", hash)
                .update();

        if (inserted > 0) {
            auditLogRepository.append(
                    normalizedEmail,
                    "ADMIN_BOOTSTRAPPED",
                    "ADMIN",
                    truncateEntityId(normalizedEmail),
                    "Bootstrapped initial BCrypt-12 admin user in PostgreSQL."
            );
            log.info("Bootstrapped initial admin user '{}' into PostgreSQL admin_users.", normalizedEmail);
        }
    }

    private static String truncateEntityId(String value) {
        return value.length() > 120 ? value.substring(0, 120) : value;
    }
}
