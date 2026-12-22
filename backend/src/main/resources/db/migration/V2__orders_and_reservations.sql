-- Phase 1: Orders (Airwallex/Antom FX Snapshot + DAP Incoterms), Unified Inventory Reservations & Webhook Idempotency

CREATE TABLE orders (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number              VARCHAR(40)  NOT NULL UNIQUE,
    lookup_token_hash         VARCHAR(64)  NOT NULL,
    customer_email            VARCHAR(255) NOT NULL,
    status                    VARCHAR(24)  NOT NULL DEFAULT 'PENDING_PAYMENT'
                              CHECK (status IN ('PENDING_PAYMENT','PAID','SHIPPED','CANCELLED','REFUNDED')),
    incoterms                 VARCHAR(8)   NOT NULL DEFAULT 'DAP' CHECK (incoterms IN ('DAP','DDP')),
    subtotal_cents            BIGINT       NOT NULL CHECK (subtotal_cents >= 0),
    shipping_cents            BIGINT       NOT NULL CHECK (shipping_cents >= 0),
    total_cents               BIGINT       NOT NULL CHECK (total_cents >= 0),
    refunded_cents            BIGINT       NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0 AND refunded_cents <= total_cents),
    payment_provider          VARCHAR(32)  NOT NULL DEFAULT 'airwallex',
    provider_checkout_id      VARCHAR(160) UNIQUE,
    provider_payment_id       VARCHAR(160),
    payment_method_type       VARCHAR(32)  NOT NULL CHECK (payment_method_type IN ('paynow','sea_wallets','alipay','wechat_pay','card')),
    presentment_currency      VARCHAR(8),
    presentment_amount_minor  BIGINT,
    settlement_currency       VARCHAR(8),
    fx_rate_snapshot          NUMERIC(14,6),
    shipping_zone_code        VARCHAR(32)  NOT NULL,
    shipping_address_json     JSONB        NOT NULL,
    tracking_carrier          VARCHAR(80),
    tracking_number           VARCHAR(120),
    shipped_at                TIMESTAMPTZ,
    created_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_status_created ON orders (status, created_at DESC);
CREATE INDEX idx_orders_customer_email ON orders (customer_email);

CREATE TABLE order_items (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id          UUID         NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    variant_id        UUID         NOT NULL REFERENCES product_variants(id),
    product_id        UUID         NOT NULL REFERENCES products(id),
    sku               VARCHAR(64)  NOT NULL,
    snapshot_title_en VARCHAR(120) NOT NULL,
    snapshot_title_zh VARCHAR(60)  NOT NULL,
    variant_label_en  VARCHAR(80)  NOT NULL,
    variant_label_zh  VARCHAR(80)  NOT NULL,
    unit_price_cents  BIGINT       NOT NULL CHECK (unit_price_cents > 0),
    quantity          INT          NOT NULL CHECK (quantity > 0),
    is_unique         BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_order_items_order_id ON order_items (order_id);

-- Unified reservation ledger covering both 30-min buyer checkouts and 24-48h Admin VIP WhatsApp holds
CREATE TABLE inventory_reservations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_type    VARCHAR(24)  NOT NULL CHECK (reservation_type IN ('CHECKOUT_LOCK','ADMIN_VIP_HOLD')),
    order_id            UUID         REFERENCES orders(id) ON DELETE CASCADE,
    variant_id          UUID         NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    quantity            INT          NOT NULL CHECK (quantity > 0),
    status              VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE'
                        CHECK (status IN ('ACTIVE','COMMITTED','RELEASED','EXPIRED')),
    created_by_admin_id UUID,
    note                VARCHAR(255),
    expires_at          TIMESTAMPTZ  NOT NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reservations_active_exp ON inventory_reservations (status, expires_at);
CREATE INDEX idx_reservations_variant    ON inventory_reservations (variant_id, status);

CREATE TABLE processed_webhook_events (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider          VARCHAR(32)  NOT NULL,
    provider_event_id VARCHAR(160) NOT NULL,
    event_type        VARCHAR(80)  NOT NULL,
    processed_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (provider, provider_event_id)
);
