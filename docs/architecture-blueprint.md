# Jewelry & Jade Ware E-Commerce — Architecture & MVP Blueprint (Mainland China Entity → Southeast Asia)

This blueprint captures all agreed design decisions for a lean, production-ready **Jewelry & Jade Ware** cross-border e-commerce platform operated by a **Mainland China business entity** serving **Southeast Asia (SEA)** and global collectors — featuring product intro videos, bilingual (EN/ZH) discovery, Airwallex / Alipay+ SEA checkout, WhatsApp + WeChat concierge, and unified Customer + Admin management.

---

## 1. Agreed Decisions Summary

| Area | Decision |
|---|---|
| **Entity & Target Market** | **Mainland China registered entity** selling cross-border to **Southeast Asia** (Singapore, Malaysia, Thailand, Indonesia, Vietnam, Philippines) + global overseas buyers |
| **Payment Gateway** | **Airwallex Hosted Checkout** (primary, licensed in Mainland China with compliant RMB repatriation) behind a provider-agnostic `PaymentGateway` interface (ready to add **Antom / Alipay+** or **PayPal** later). Supports **PayNow (SG), GrabPay, FPX, Touch 'n Go, DANA, GCash, TrueMoney, Alipay / Alipay+, WeChat Pay, and Visa / Mastercard / UnionPay** |
| **Language & Currency** | **Strict Single-Language Storefront per Active Locale (`en` or `zh`)** — never mixing English & Chinese copy in the same customer view (URL-routed `/en/...` & `/zh/...` via `next-intl` in Phase 2, side-by-side EN/ZH authoring strictly in `/admin/products`). Single base currency (**USD**; Airwallex / Alipay+ auto-display & convert SGD/MYR/THB/IDR or RMB at checkout) |
| **Inventory Model** | **Hybrid** — supports both one-of-a-kind unique jade pieces (`stock = 1`, auto-sold-out) and multi-quantity jewelry SKUs with simple variants (ring size, chain length) |
| **System Architecture** | **Single monorepo**: **Next.js (App Router)** serving both Customer Storefront (`/`) and Admin Portal (`/admin`, hidden from customer UI) + **Spring Boot (Java)** REST API + **PostgreSQL + Flyway** |
| **Video & Photo Pipeline** | **Cloudflare Stream** (adaptive HLS intro videos + thumbnails, fast SEA edge nodes in SG/KL/BKK/JKT) + **Cloudflare R2** (photos & certificates, \$0 egress). *Fallback if China admin upload is slow:* Alibaba Cloud OSS + VOD (Singapore region) |
| **Catalog & Trust** | Structured specs (category, material, dimensions/weight), **authenticity certificate photo + ID (NGTC/GIA/GIC)**, EN/ZH search & filters, plus a **WhatsApp + WeChat QR** dual-channel inquiry modal (also supports VIP inquiries for \$3,000+ high-ticket pieces) |
| **Customer Accounts** | **Guest checkout** + secure **email order-lookup link** (no customer signup in v1) |
| **Shipping & Fulfillment** | Configurable **flat-rate / free-over-threshold** shipping from China to SEA (`SEA_SG_MY`, `SEA_OTHER`, `INTL_GLOBAL`); Admin enters courier (SF Express International / DHL Express / FedEx) + tracking number (triggers buyer email via **Resend**) and can issue Airwallex refunds |
| **Admin Security** | **Single `ADMIN` role** (1–3 trusted accounts) with server-side RBAC on `/api/admin/**` and an immutable `admin_audit_logs` table |

---

## 2. High-Level System Architecture

```mermaid
flowchart LR
    Customer["SEA / Global Buyer (Mobile & Web)"] --> NextJS["Next.js App Router (Storefront / + Hidden /admin)"]
    Admin["Store Admin (Mainland China)"] --> NextJS

    NextJS -->|"Public /api/v1/*"| SpringBoot["Spring Boot REST API (Java + Flyway)"]
    NextJS -->|"Auth /api/admin/*"| SpringBoot

    SpringBoot --> Postgres["PostgreSQL (Catalog, Stock Locks, Orders, Audit)"]
    SpringBoot -->|"PaymentGateway Interface"| Airwallex["Airwallex Checkout (PayNow, SEA Wallets, Alipay+, WeChat, Cards)"]
    Airwallex -->|"Signed Webhooks"| SpringBoot

    Admin -->|"Direct Upload (Signed URL)"| CFStream["Cloudflare Stream (Intro Videos)"]
    Admin -->|"Presigned PUT"| CFR2["Cloudflare R2 (Photos & Certificates)"]
    CFStream -->|"Webhook: video ready"| SpringBoot

    Customer -->|"SEA Edge HLS Stream"| CFStream
    Customer -->|"SEA Edge CDN Images"| CFR2
    SpringBoot -->|"Order & Tracking Emails"| Email["Resend / SendGrid"]
```

---

## 3. Core Data Model (PostgreSQL + Flyway)

Provider-agnostic payment columns (`payment_provider`, `provider_checkout_id`, `provider_payment_id`) ensure we can switch or run **Airwallex** and **Antom (Alipay+)** without schema changes.

- `products` & `product_variants` (hybrid 1/1 unique jade + multi-size SKUs with optimistic locking)
- `product_media` (`IMAGE | VIDEO`, `provider_id`, `playback_url`, `thumbnail_url`, `status`)
- `product_certificates` (`cert_number`, `issuer_name_en/zh`, `image_url`)
- `orders` (`order_number`, `lookup_token_hash`, `status`, `incoterms: DAP|DDP`, `payment_provider`, `provider_checkout_id`, `provider_payment_id`, `payment_method_type: paynow|sea_wallets|alipay|wechat_pay|card`, `presentment_currency`, `presentment_amount_minor`, `settlement_currency`, `fx_rate_snapshot`, `shipping_zone_code`, `tracking_carrier`, `tracking_number`)
- `order_items` & `inventory_reservations` (`reservation_type: CHECKOUT_LOCK|ADMIN_VIP_HOLD`, `order_id` nullable for VIP holds, `created_by_admin_id`, `note`, `expires_at`, 30-min atomic `SELECT ... FOR UPDATE` lock)
- `processed_webhook_events` (idempotency guard per `provider_event_id`)
- `shipping_zones` (`SEA_SG_MY`, `SEA_OTHER`, `INTL_GLOBAL`)
- `store_settings` (WhatsApp number, WeChat ID & QR image URL, bilingual default inquiry message)
- `admin_users` & `admin_audit_logs`

---

## 4. Critical Workflows

### A. Preventing Overselling on Unique Jade Pieces (Checkout & Webhook Flow)
1. Buyer submits shipping details → `POST /api/v1/checkout/sessions`.
2. Spring Boot opens a DB transaction with `SELECT ... FOR UPDATE`, verifies `(stock_qty - reserved_qty) >= qty`, increments `reserved_qty`, creates `PENDING_PAYMENT` order + 30-minute `inventory_reservations` row, and creates an **Airwallex PaymentIntent / Hosted Checkout** session.
3. On verified Airwallex webhook (`payment_intent.succeeded`), Spring Boot idempotently commits stock, marks unique jade pieces `SOLD_OUT`, and emails the buyer their signed order-lookup link.
4. On expiry/abandonment (`payment_intent.cancelled` or cleanup scheduler), Spring Boot releases `reserved_qty` back to available stock.

### B. Hybrid Inventory & Audited Stock Ledger
Every `product_variants` row tracks three live quantities:
- **`stock_qty` (On Hand):** Physical pieces currently in the studio safe.
- **`reserved_qty` (Reserved / Held):** Pieces locked by active 30-min checkouts **or** manual Admin **VIP Holds** (e.g., holding a 1/1 bangle for a WhatsApp/PayNow buyer).
- **`available` (`stock_qty - reserved_qty`):** Computed sellable count shown on the storefront.

**Operational & Concurrency Rules:**
- **One-of-a-Kind Jade (`is_unique = true`):** Enforces `stock_qty ∈ {0, 1}`. Admin has dedicated 1-click actions: **Hold for VIP**, **Release Hold**, **Mark Sold Offline (WhatsApp/Showroom)**, and **Restock (1/1)**.
- **Multi-Variant Jewelry (`is_unique = false`):** Admin adjusts stock per size/length via a dedicated **Stock Manager** with delta updates (`+ / -` or exact physical count) and a required reason (`Restock / New Batch`, `Offline Sale`, `VIP Hold`, `Return Restocked`, `Physical Count Audit`).
- **Concurrency Safety (PostgreSQL):** Checkout locks rows via `SELECT ... FOR UPDATE`; both automated 30-min checkout locks and 24–48h Admin VIP holds write explicit `inventory_reservations` rows (`CHECKOUT_LOCK | ADMIN_VIP_HOLD`) so `reserved_qty` is always mutated through a single transactional state machine. Admin physical stock edits use **delta-based updates + optimistic locking (`@Version`)** and write immutable entries to `inventory_movements` / `admin_audit_logs`.

### C. Jewelry Underwriting, Customs (`DAP`) & Media Upload Contingency
- Maintain clear **NGTC/GIA certificates**, studio videos, insured tracking numbers, and published return/customs (**DAP** destination import GST/duty acknowledgment at checkout) policies to satisfy Airwallex/Antom jewelry underwriting and prevent parcel-refusal chargebacks.
- SEA e-wallets (GrabPay, Touch 'n Go, DANA) enforce single-transaction limits (often \$500–\$1,500). High-ticket bangles (\$3,000+) should guide buyers toward **PayNow (SG)**, **Visa/Mastercard (3DS2)**, or direct **WhatsApp / WeChat Concierge** assistance.
- Abstract uploads behind a `MediaStorageProvider` interface (`CloudflareMediaProvider` default, `AlibabaCloudSingaporeVodOssProvider` drop-in fallback if raw `.mov` uploads from Mainland China office networks are throttled).

---

## 5. REST API Surface (MVP)

- **Standard Pagination Contract:** All catalog, order, and audit list endpoints accept `?page=0&size=12&sort=createdAt,desc` (capped at `maxSize=50`) and return `{ items, page, size, totalElements, totalPages }`.
- **Public (`/api/v1/**`):** `GET /products` (paginated + bilingual search & filters), `GET /products/{slug}`, `GET /shipping-zones`, `POST /checkout/sessions`, `GET /orders/lookup`
- **Webhooks (`/api/webhooks/**`):** `POST /api/webhooks/payments/airwallex`, `POST /api/webhooks/cloudflare-stream`
- **Admin (`/api/admin/**`, `ROLE_ADMIN`):** Auth login/logout, paginated Product/Variant CRUD, `POST /products/{id}/inventory` (audited stock & VIP hold adjustments), Media presigned URLs, paginated Orders list/detail, `POST /orders/{id}/ship`, `POST /orders/{id}/refund` (calls Airwallex Refund API + optional unique-item restock), paginated Audit Logs, Shipping & WhatsApp/WeChat settings.

---

## 6. Security-First Guardrails (Defense-in-Depth)

1. **Admin Subdomain & Edge Isolation:**
   - Public storefront domain (`yuexiatelier.com`) returns **`404 Not Found`** for `/admin/**` and `/api/admin/**` when `ADMIN_ALLOWED_HOSTS` is configured (enforced in Next.js middleware). Always lock origin ingress with **Cloudflare Tunnel** or **Authenticated Origin Pulls** so direct origin IP requests cannot spoof the `Host` header.
   - Admin Portal runs exclusively on a dedicated subdomain (e.g., `studio.yuexiatelier.com`) protected by **Cloudflare Access (Zero Trust)** email OTP allowlist (1–3 trusted staff emails).
   - Never advertise admin routes in `robots.txt`; send `X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: no-store` headers on all admin responses.
2. **Hardened Admin Authentication & RBAC:**
   - **HMAC-SHA256 signed** `HttpOnly`, `Secure`, `SameSite=Lax` session/JWT cookies with expiration verified on every admin request (plus Origin/Host CSRF verification on state-changing `/api/admin/**` calls; never stored in `localStorage`).
   - Argon2id/BCrypt password hashing, optional TOTP 2FA (Google Authenticator), login rate limiting, and Spring Security `hasRole("ADMIN")` enforcement on every `/api/admin/**` endpoint.
   - Immutable `admin_audit_logs` capturing actor, action, entity, before/after state, and timestamp.
3. **Commerce, Webhook & Media Integrity:**
   - **Server-side pricing only:** Checkout reads `price_cents_usd` and shipping rules directly from PostgreSQL — browser cart totals are never trusted.
   - **Cryptographic webhook verification & idempotency:** Verify Airwallex / Antom and Cloudflare Stream webhook signatures before mutating state; deduplicate via unique `provider_event_id` in `processed_webhook_events`.
   - **Guest order privacy:** Store only SHA-256 hashes of random 32-byte `lookup_token` values.
   - **Upload validation & image unification:** Before uploading to Cloudflare R2 presigned PUT URLs, the Admin UI automatically normalizes all product photos to a uniform **`1024×1024` (1:1) center-cropped JPEG** and authenticity certificates to **`1200×900` (4:3, contained with zero text cut-off)**, plus backend MIME/size validation (`JPG/PNG/WebP`, max `5 MB` post-compression) and `aspect-square` CSS enforcement on the storefront.
   - **HTTP security headers:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `Permissions-Policy`.
4. **Backend Sanitization & Strict Contracts (Phase 1 Spring Boot):**
   - **Plain-text sanitization & XSS prevention:** All customer-facing copy (`title_en/zh`, `description_en/zh`, `origin_en/zh`, `grade_en/zh`, variant labels, inquiry templates) is stored and rendered strictly as **plain text** (never raw HTML / `dangerouslySetInnerHTML`). Spring Boot trims whitespace, normalizes line endings (`\r\n` → `\n`), strips control characters and `<script>` / HTML tags (e.g., via OWASP Java HTML Sanitizer or strict plain-text policy) before persistence.
   - **Draft vs. Publish-Gate DTO validation (`@Valid`):**
     - `DRAFT` payloads allow partial/in-progress fields while enforcing max lengths and valid enums.
     - Transitioning to or saving as `PUBLISHED` enforces server-side completeness across **both** `en` and `zh` fields (`title`, `description`, `origin`, `grade`, all variant `sku`/`label_en`/`label_zh`, `price_cents_usd > 0`, and at least one `READY` 1:1 product photo), rejecting incomplete requests with `422 Unprocessable Entity` and field-level error details.
   - **Strict schema & length contracts:** Jakarta Bean Validation (`@Size`, `@Positive`, `@Pattern`, `@NotBlank`) mirrors PostgreSQL column limits (`title_en <= 120`, `title_zh <= 60`, `description_* <= 4000`, `sku` alphanumeric/hyphen regex, `weight_grams > 0`, `is_unique = true` enforces `stock_qty ∈ {0, 1}`).
   - **Structured error & locale-fallback contracts:** Global `@RestControllerAdvice` returns standardized RFC 7807 `ProblemDetail` JSON (never leaking SQL traces or stack traces); public storefront DTOs serialize clean, non-null localized fields (with graceful non-empty fallback if an imported legacy record lacks an optional field) and reject unknown JSON properties (`FAIL_ON_UNKNOWN_PROPERTIES` on admin mutation DTOs).
