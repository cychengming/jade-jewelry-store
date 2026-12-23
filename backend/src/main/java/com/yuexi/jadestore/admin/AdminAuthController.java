package com.yuexi.jadestore.admin;

import com.yuexi.jadestore.catalog.ProductDtos.PaginatedResponse;
import com.yuexi.jadestore.config.AdminSessionService;
import com.yuexi.jadestore.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/admin")
public class AdminAuthController {

    private static final String ISSUER_NAME = "YUEXI ATELIER";
    private static final Duration PENDING_TOTP_TTL = Duration.ofMinutes(10);

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password,
            String totpCode
    ) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 12, max = 128, message = "New password must be 12 to 128 characters.") String newPassword
    ) {}

    public record EnableTotpRequest(
            @NotBlank String totpCode
    ) {}

    public record DisableTotpRequest(
            @NotBlank String currentPassword,
            @NotBlank String totpCode
    ) {}

    private record AdminAccountRow(String email, String passwordHash, String totpSecret) {}

    private record PendingTotp(String secret, Instant expiresAt) {}

    private final AdminSessionService sessionService;
    private final AppProperties properties;
    private final JdbcClient jdbc;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogRepository auditLogRepository;
    private final TotpService totpService;
    private final LoginRateLimiter rateLimiter;
    private final String dummyBcryptHash;
    private final ConcurrentHashMap<String, PendingTotp> pendingTotps = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Long> lastUsedTotpStep = new ConcurrentHashMap<>();

    public AdminAuthController(
            AdminSessionService sessionService,
            AppProperties properties,
            JdbcClient jdbc,
            PasswordEncoder passwordEncoder,
            AuditLogRepository auditLogRepository,
            TotpService totpService,
            LoginRateLimiter rateLimiter
    ) {
        this.sessionService = sessionService;
        this.properties = properties;
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.auditLogRepository = auditLogRepository;
        this.totpService = totpService;
        this.rateLimiter = rateLimiter;
        this.dummyBcryptHash = passwordEncoder.encode("dummy-timing-guard-value");
    }

    @PostMapping("/auth/login")
    public ResponseEntity<Map<String, Object>> login(
            @Valid @RequestBody LoginRequest req,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        String clientIp = extractClientIp(request);

        long retryAfterSec = rateLimiter.retryAfterSeconds(clientIp, normalizedEmail);
        if (retryAfterSec > 0) {
            long waitMinutes = Math.max(1L, (retryAfterSec + 59L) / 60L);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSec))
                    .body(Map.of(
                            "error",
                            "Too many failed login attempts. Try again in " + waitMinutes + " minute(s)."
                    ));
        }

        Optional<AdminAccountRow> accountOpt = jdbc.sql("""
                SELECT email, password_hash, totp_secret
                FROM admin_users
                WHERE LOWER(email) = :email AND active = TRUE
                """)
                .param("email", normalizedEmail)
                .query((rs, rowNum) -> new AdminAccountRow(
                        rs.getString("email"),
                        rs.getString("password_hash"),
                        rs.getString("totp_secret")
                ))
                .optional();

        // Always execute BCrypt verification to avoid email-enumeration timing side channels
        String hashToCheck = accountOpt.map(AdminAccountRow::passwordHash).orElse(dummyBcryptHash);
        boolean passwordMatched = passwordEncoder.matches(req.password(), hashToCheck);

        if (accountOpt.isEmpty() || !passwordMatched) {
            rateLimiter.recordFailure(clientIp, normalizedEmail);
            auditLogRepository.append(
                    normalizedEmail,
                    "ADMIN_LOGIN_FAILED",
                    "ADMIN",
                    truncateEntityId(normalizedEmail),
                    "Failed admin sign-in attempt from " + maskIp(clientIp) + "."
            );
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid email or password."));
        }

        AdminAccountRow account = accountOpt.get();
        boolean totpEnabled = account.totpSecret() != null && !account.totpSecret().isBlank();
        if (totpEnabled) {
            String rawCode = req.totpCode() == null ? "" : req.totpCode().trim();
            if (rawCode.isEmpty()) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of(
                                "error", "Enter the 6-digit code from your authenticator app.",
                                "totpRequired", true
                        ));
            }
            OptionalLong matchedStep = totpService.verifyCode(
                    account.totpSecret(),
                    rawCode,
                    Instant.now(),
                    lastUsedTotpStep.get(normalizedEmail)
            );
            if (matchedStep.isEmpty()) {
                rateLimiter.recordFailure(clientIp, normalizedEmail);
                auditLogRepository.append(
                        normalizedEmail,
                        "ADMIN_LOGIN_FAILED",
                        "ADMIN",
                        truncateEntityId(normalizedEmail),
                        "Invalid 2FA authenticator code from " + maskIp(clientIp) + "."
                );
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of(
                                "error", "Invalid or expired 2FA code.",
                                "totpRequired", true
                        ));
            }
            lastUsedTotpStep.put(normalizedEmail, matchedStep.getAsLong());
        }

        rateLimiter.clearOnSuccess(clientIp, normalizedEmail);

        String token = sessionService.sign(normalizedEmail);
        ResponseCookie cookie = ResponseCookie.from(AdminSessionService.COOKIE_NAME, token)
                .httpOnly(true)
                .secure(properties.security().cookieSecure())
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ofHours(properties.security().sessionTtlHours()))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());

        auditLogRepository.append(
                normalizedEmail,
                "ADMIN_LOGIN_SUCCESS",
                "ADMIN",
                truncateEntityId(normalizedEmail),
                "Signed in from " + maskIp(clientIp) + (totpEnabled ? " (TOTP 2FA verified)." : " (password only).")
        );

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "admin", Map.of(
                        "email", normalizedEmail,
                        "role", "ROLE_ADMIN",
                        "totpEnabled", totpEnabled
                )
        ));
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Map<String, Object>> logout(HttpServletResponse response) {
        ResponseCookie expired = ResponseCookie.from(AdminSessionService.COOKIE_NAME, "")
                .httpOnly(true)
                .secure(properties.security().cookieSecure())
                .sameSite("Lax")
                .path("/")
                .maxAge(0)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, expired.toString());
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @GetMapping("/auth/me")
    public Map<String, Object> me(Authentication authentication) {
        String email = authentication.getName().trim().toLowerCase(Locale.ROOT);
        boolean totpEnabled = jdbc.sql("""
                SELECT (totp_secret IS NOT NULL AND totp_secret <> '') AS enabled
                FROM admin_users
                WHERE LOWER(email) = :email AND active = TRUE
                """)
                .param("email", email)
                .query(Boolean.class)
                .optional()
                .orElse(false);

        return Map.of(
                "email", email,
                "role", "ROLE_ADMIN",
                "totpEnabled", totpEnabled
        );
    }

    @PostMapping("/auth/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            @Valid @RequestBody ChangePasswordRequest req,
            Authentication authentication
    ) {
        String email = authentication.getName().trim().toLowerCase(Locale.ROOT);
        Optional<String> existingHash = jdbc.sql("""
                SELECT password_hash FROM admin_users WHERE LOWER(email) = :email AND active = TRUE
                """)
                .param("email", email)
                .query(String.class)
                .optional();

        if (existingHash.isEmpty() || !passwordEncoder.matches(req.currentPassword(), existingHash.get())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Current password is incorrect."));
        }
        if (req.newPassword().equals(req.currentPassword())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "New password must differ from current password."));
        }

        String updatedHash = passwordEncoder.encode(req.newPassword());
        jdbc.sql("UPDATE admin_users SET password_hash = :hash WHERE LOWER(email) = :email")
                .param("hash", updatedHash)
                .param("email", email)
                .update();

        auditLogRepository.append(
                email,
                "ADMIN_PASSWORD_CHANGED",
                "ADMIN",
                truncateEntityId(email),
                "Updated admin password (BCrypt-12)."
        );

        return ResponseEntity.ok(Map.of("ok", true));
    }

    @PostMapping("/auth/totp/setup")
    public Map<String, Object> setupTotp(Authentication authentication) {
        String email = authentication.getName().trim().toLowerCase(Locale.ROOT);
        String secret = totpService.generateSecret();
        pendingTotps.put(email, new PendingTotp(secret, Instant.now().plus(PENDING_TOTP_TTL)));
        String otpauthUri = totpService.buildOtpAuthUri(ISSUER_NAME, email, secret);

        return Map.of(
                "secret", secret,
                "otpauthUri", otpauthUri,
                "issuer", ISSUER_NAME,
                "accountEmail", email
        );
    }

    @PostMapping("/auth/totp/enable")
    public ResponseEntity<Map<String, Object>> enableTotp(
            @Valid @RequestBody EnableTotpRequest req,
            Authentication authentication
    ) {
        String email = authentication.getName().trim().toLowerCase(Locale.ROOT);
        PendingTotp pending = pendingTotps.get(email);
        Instant now = Instant.now();
        if (pending == null || now.isAfter(pending.expiresAt())) {
            pendingTotps.remove(email);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "2FA setup expired. Please start setup again."));
        }

        OptionalLong matchedStep = totpService.verifyCode(pending.secret(), req.totpCode().trim(), now, null);
        if (matchedStep.isEmpty()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Invalid 6-digit code. Check your authenticator app clock and try again."));
        }

        jdbc.sql("UPDATE admin_users SET totp_secret = :secret WHERE LOWER(email) = :email AND active = TRUE")
                .param("secret", pending.secret())
                .param("email", email)
                .update();

        pendingTotps.remove(email);
        lastUsedTotpStep.put(email, matchedStep.getAsLong());

        auditLogRepository.append(
                email,
                "ADMIN_2FA_ENABLED",
                "ADMIN",
                truncateEntityId(email),
                "Enabled RFC 6238 TOTP two-factor authentication."
        );

        return ResponseEntity.ok(Map.of("ok", true, "totpEnabled", true));
    }

    @PostMapping("/auth/totp/disable")
    public ResponseEntity<Map<String, Object>> disableTotp(
            @Valid @RequestBody DisableTotpRequest req,
            Authentication authentication
    ) {
        String email = authentication.getName().trim().toLowerCase(Locale.ROOT);
        Optional<AdminAccountRow> accountOpt = jdbc.sql("""
                SELECT email, password_hash, totp_secret
                FROM admin_users
                WHERE LOWER(email) = :email AND active = TRUE
                """)
                .param("email", email)
                .query((rs, rowNum) -> new AdminAccountRow(
                        rs.getString("email"),
                        rs.getString("password_hash"),
                        rs.getString("totp_secret")
                ))
                .optional();

        if (accountOpt.isEmpty() || !passwordEncoder.matches(req.currentPassword(), accountOpt.get().passwordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Current password is incorrect."));
        }

        String existingSecret = accountOpt.get().totpSecret();
        if (existingSecret != null && !existingSecret.isBlank()) {
            OptionalLong matchedStep = totpService.verifyCode(existingSecret, req.totpCode().trim(), Instant.now(), null);
            if (matchedStep.isEmpty()) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("error", "Invalid 2FA authenticator code."));
            }
        }

        jdbc.sql("UPDATE admin_users SET totp_secret = NULL WHERE LOWER(email) = :email")
                .param("email", email)
                .update();

        lastUsedTotpStep.remove(email);

        auditLogRepository.append(
                email,
                "ADMIN_2FA_DISABLED",
                "ADMIN",
                truncateEntityId(email),
                "Disabled TOTP two-factor authentication."
        );

        return ResponseEntity.ok(Map.of("ok", true, "totpEnabled", false));
    }

    @GetMapping("/audit-logs")
    public PaginatedResponse<AuditLogRepository.AuditLogDto> listAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return auditLogRepository.findPage(page, size);
    }

    private static String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            int comma = forwarded.indexOf(',');
            String first = comma > 0 ? forwarded.substring(0, comma) : forwarded;
            if (!first.isBlank()) {
                return first.trim();
            }
        }
        String remote = request.getRemoteAddr();
        return remote == null || remote.isBlank() ? "unknown" : remote.trim();
    }

    private static String maskIp(String ip) {
        if (ip == null || ip.isBlank() || "unknown".equals(ip)) {
            return "unknown";
        }
        int lastDot = ip.lastIndexOf('.');
        if (lastDot > 0) {
            return ip.substring(0, lastDot + 1) + "***";
        }
        int firstColon = ip.indexOf(':');
        if (firstColon >= 0) {
            int secondColon = ip.indexOf(':', firstColon + 1);
            if (secondColon > 0) {
                return ip.substring(0, secondColon) + ":***";
            }
        }
        return "***";
    }

    private static String truncateEntityId(String value) {
        return value.length() > 120 ? value.substring(0, 120) : value;
    }
}
