# Backend Service — Java 25 + Spring Boot 4.1.2 + PostgreSQL + Flyway

REST API for **YUEXI ATELIER (`jade-jewelry-store`)**, matching the JDK 25 / Spring Boot 4.1.2 stack from `currency-analyzer-java`.

## Quick Start (Local Development)

1. Start local PostgreSQL 16 (Flyway runs `V1`–`V3` migrations automatically on backend startup):
   ```powershell
   docker compose up -d postgres
   ```
2. Run tests or start the Spring Boot API using JDK 25:
   ```powershell
   $env:JAVA_HOME = 'D:\Program Files\Java\jdk-25.0.4.1'
   mvn -f backend\pom.xml test
   mvn -f backend\pom.xml spring-boot:run
   ```
   API listens on `http://localhost:8080` (health check: `GET /actuator/health`).

## Implemented Modules (Phase 1)
- `config/` — Spring Security stateless RBAC (`/api/v1/**` public, `/api/admin/**` requires `ROLE_ADMIN`), HMAC-SHA256 `HttpOnly` cookie session filter (`AdminSessionService` / `AdminSessionFilter`), `TextSanitizer`, and RFC 7807 `GlobalExceptionHandler`.
- `catalog/` — Paginated bilingual catalog (`GET /api/v1/products`, `GET /api/v1/products/{slug}`, `GET /api/v1/shipping-zones`), Admin Product CRUD (`POST /api/admin/products`, `PATCH /api/admin/products/{id}/status`), Publish-Gate EN/ZH validator (`ProductValidationService`), and optimistic-locked audited inventory & VIP hold ledger (`POST /api/admin/products/{id}/inventory`).
- `admin/` — Admin login/logout/me (`POST /api/admin/auth/login`, `POST /api/admin/auth/logout`, `GET /api/admin/auth/me`) and paginated `admin_audit_logs` (`GET /api/admin/audit-logs`).
- `media/` — Pluggable `MediaStorageProvider` (`CloudflareMediaProvider` with MIME/size validation for R2 & Cloudflare Stream direct upload URLs).
- `checkout/` — Provider-agnostic `PaymentGateway` interface (ready for Phase 3 **Airwallex** / **Antom Alipay+** implementation).
- `db/migration/` — Flyway `V1__init_catalog_and_media.sql`, `V2__orders_and_reservations.sql`, `V3__shipping_admin_and_audit.sql`.
