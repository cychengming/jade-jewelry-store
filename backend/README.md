# Backend Service (Planned — Phase 1)

Spring Boot 3 (Java 21) REST API + PostgreSQL + Flyway migrations for **jade-jewelry-store**.

## Planned Modules
- `catalog/` — Bilingual (EN/ZH) products, variants, structured specs, PostgreSQL `pg_trgm` search
- `media/` — Cloudflare R2 presigned PUT URLs (photos & certificates) & Cloudflare Stream Direct Creator Upload + webhooks
- `checkout/` — Atomic `SELECT ... FOR UPDATE` stock reservations, SEA shipping zone calculation, provider-agnostic `PaymentGateway` (**Airwallex** primary / **Antom Alipay+** ready) & signed webhooks
- `orders/` — Order lifecycle, Resend/SendGrid tracking emails, Airwallex refunds with optional restock, SHA-256 guest lookup tokens
- `admin/` — `ROLE_ADMIN` session/JWT auth, shipping & contact settings, immutable `admin_audit_logs`
