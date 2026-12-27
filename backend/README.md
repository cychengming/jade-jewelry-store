# Backend Service — Java 25 + Spring Boot 4.1.2 + PostgreSQL + Flyway

REST API for **YUEXI ATELIER (`jade-jewelry-store`)**.

## Quick Start (Local Development)

1. Start local PostgreSQL 16 (Flyway runs `V1`–`V5` migrations automatically on backend startup):
   ```powershell
   docker compose up -d postgres
   ```
2. Run tests or start the Spring Boot API using Java 25 and the Maven Wrapper:
   ```powershell
   cd backend
   .\mvnw.cmd test
   .\mvnw.cmd spring-boot:run
   ```
   (On macOS/Linux, use `./mvnw test` and `./mvnw spring-boot:run`.)
   API listens on `http://localhost:8080` (readiness probe: `GET /actuator/health/readiness`).

## Implemented Modules

- `config/` — Stateless Spring Security RBAC (`/api/v1/**` & `/api/webhooks/**` public, `/api/admin/**` requires `ROLE_ADMIN`, `/api/internal/maintenance/**` token-protected), HMAC-SHA256 `HttpOnly` cookie session filter (`AdminSessionService`, `AdminSessionFilter`), `AppProperties`, `TextSanitizer`, and RFC 7807 `GlobalExceptionHandler`.
- `admin/` — BCrypt admin bootstrap (`AdminBootstrapRunner`), DB-backed `LoginRateLimiter`, TOTP 2FA (`TotpService`), auth & audit endpoints (`POST /api/admin/auth/login`, `POST /api/admin/auth/logout`, `GET /api/admin/auth/me`, `POST /api/admin/auth/change-password`, `POST /api/admin/auth/totp/setup`, `POST /api/admin/auth/totp/enable`, `POST /api/admin/auth/totp/disable`, `GET /api/admin/audit-logs`), and store/shipping settings (`GET /api/v1/store-settings`, `GET`/`PUT /api/admin/settings/shipping`, `PUT /api/admin/settings/contact`).
- `catalog/` — Paginated bilingual catalog (`GET /api/v1/products`, `GET /api/v1/products/{slug}`, `GET /api/v1/shipping-zones`), Admin Product CRUD (`GET`/`POST /api/admin/products`, `PUT /api/admin/products/{id}`, `PATCH /api/admin/products/{id}/status`), EN/ZH Publish-Gate validator (`ProductValidationService`), and optimistic-locked audited inventory & VIP hold ledger (`POST /api/admin/products/{id}/inventory`).
- `checkout/` & `orders/` — Provider-agnostic `PaymentGateway` with two-phase `AirwallexPaymentGateway` (`POST /api/v1/checkout/sessions`, `POST /api/v1/checkout/sandbox-confirm`, `POST /api/v1/checkout/sandbox-cancel`, `GET /api/v1/orders/lookup` with `LookupTokenCipher`), constant-time HMAC webhook settlement & deduplication (`POST /api/webhooks/airwallex`, `POST /api/webhooks/payments/airwallex`), 30-minute lock expiry (`ReservationExpiryScheduler`), and Admin order fulfillment/refunds (`GET /api/admin/orders`, `POST /api/admin/orders/{id}/ship`, `POST /api/admin/orders/{id}/refund`).
- `media/` — Pluggable `MediaStorageProvider` (`CloudflareMediaProvider`) with R2 SigV4 presigned PUT URLs (`R2SigV4Presigner`, `POST /api/admin/media/image-upload-url`), Cloudflare Stream direct upload URLs (`POST /api/admin/media/video-upload-url`), and Stream webhook handling (`POST /api/webhooks/cloudflare-stream`).
- `notifications/` & `ops/` — Transactional email outbox (`EmailOutboxService`, `OrderEmailTemplateRenderer`, `ResendEmailSender`) and Cloud Scheduler maintenance endpoint (`POST /api/internal/maintenance/run`).
- `db/migration/` — Flyway `V1__init_catalog_and_media.sql`, `V2__orders_and_reservations.sql`, `V3__shipping_admin_and_audit.sql`, `V4__seed_dev_catalog.sql`, and `V5__cloud_native_outbox_and_rate_limits.sql`.

## Testing

Run the JUnit test suite with `.\mvnw.cmd test` (or `./mvnw test`). Coverage includes unit and integration tests as well as `JadeStoreApplicationContextTest` (`@SpringBootTest` verifying `/actuator/health/readiness`).
