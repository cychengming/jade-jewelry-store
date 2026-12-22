package com.yuexi.jadestore.admin;

import com.yuexi.jadestore.catalog.ProductDtos.PaginatedResponse;
import com.yuexi.jadestore.config.AdminSessionService;
import com.yuexi.jadestore.config.AppProperties;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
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
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/admin")
public class AdminAuthController {

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password,
            String totpCode
    ) {}

    private final AdminSessionService sessionService;
    private final AppProperties properties;
    private final JdbcClient jdbc;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogRepository auditLogRepository;

    public AdminAuthController(
            AdminSessionService sessionService,
            AppProperties properties,
            JdbcClient jdbc,
            PasswordEncoder passwordEncoder,
            AuditLogRepository auditLogRepository
    ) {
        this.sessionService = sessionService;
        this.properties = properties;
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.auditLogRepository = auditLogRepository;
    }

    @PostMapping("/auth/login")
    public ResponseEntity<Map<String, Object>> login(
            @Valid @RequestBody LoginRequest req,
            HttpServletResponse response
    ) {
        String normalizedEmail = req.email().trim().toLowerCase();

        // Check PostgreSQL admin_users first; fall back to bootstrap credentials only if table is empty
        Optional<String> storedHash = jdbc.sql("""
                SELECT password_hash FROM admin_users WHERE LOWER(email) = :email AND active = TRUE
                """)
                .param("email", normalizedEmail)
                .query(String.class)
                .optional();

        boolean authenticated;
        if (storedHash.isPresent()) {
            authenticated = passwordEncoder.matches(req.password(), storedHash.get());
        } else {
            long adminCount = jdbc.sql("SELECT COUNT(*) FROM admin_users").query(Long.class).single();
            authenticated = adminCount == 0
                    && normalizedEmail.equalsIgnoreCase(properties.security().bootstrapAdminEmail())
                    && req.password().equals(properties.security().bootstrapAdminPassword());
        }

        if (!authenticated) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid email or password."));
        }

        String token = sessionService.sign(normalizedEmail);
        ResponseCookie cookie = ResponseCookie.from(AdminSessionService.COOKIE_NAME, token)
                .httpOnly(true)
                .secure(properties.security().cookieSecure())
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ofHours(properties.security().sessionTtlHours()))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "admin", Map.of("email", normalizedEmail, "role", "ROLE_ADMIN")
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
        return Map.of(
                "email", authentication.getName(),
                "role", "ROLE_ADMIN"
        );
    }

    @GetMapping("/audit-logs")
    public PaginatedResponse<AuditLogRepository.AuditLogDto> listAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return auditLogRepository.findPage(page, size);
    }
}
