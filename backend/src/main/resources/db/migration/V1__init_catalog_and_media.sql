-- Phase 1: Catalog, Hybrid Variants, Media (Cloudflare Stream / R2) & Authenticity Certificates

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE products (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            VARCHAR(140) NOT NULL UNIQUE,
    title_en        VARCHAR(120) NOT NULL DEFAULT '',
    title_zh        VARCHAR(60)  NOT NULL DEFAULT '',
    description_en  VARCHAR(4000) NOT NULL DEFAULT '',
    description_zh  VARCHAR(4000) NOT NULL DEFAULT '',
    category        VARCHAR(32)  NOT NULL CHECK (category IN ('BANGLE','PENDANT','RING','EARRINGS','NECKLACE')),
    material        VARCHAR(40)  NOT NULL CHECK (material IN ('BURMESE_JADEITE','HETIAN_NEPHRITE','GOLD_JADE')),
    origin_en       VARCHAR(120) NOT NULL DEFAULT '',
    origin_zh       VARCHAR(120) NOT NULL DEFAULT '',
    grade_en        VARCHAR(120) NOT NULL DEFAULT '',
    grade_zh        VARCHAR(120) NOT NULL DEFAULT '',
    dimensions_text VARCHAR(160) NOT NULL DEFAULT '',
    weight_grams    NUMERIC(8,2) NOT NULL CHECK (weight_grams > 0),
    is_unique       BOOLEAN      NOT NULL DEFAULT TRUE,
    status          VARCHAR(20)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED','SOLD_OUT','ARCHIVED')),
    featured        BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Trigram GIN indexes for bilingual English + Chinese substring search
CREATE INDEX idx_products_title_en_trgm ON products USING GIN (title_en gin_trgm_ops);
CREATE INDEX idx_products_title_zh_trgm ON products USING GIN (title_zh gin_trgm_ops);
CREATE INDEX idx_products_desc_en_trgm  ON products USING GIN (description_en gin_trgm_ops);
CREATE INDEX idx_products_desc_zh_trgm  ON products USING GIN (description_zh gin_trgm_ops);
CREATE INDEX idx_products_status_cat_mat ON products (status, category, material, created_at DESC);

CREATE TABLE product_variants (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id      UUID         NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku             VARCHAR(64)  NOT NULL UNIQUE,
    label_en        VARCHAR(80)  NOT NULL,
    label_zh        VARCHAR(80)  NOT NULL,
    price_cents_usd BIGINT       NOT NULL CHECK (price_cents_usd > 0),
    stock_qty       INT          NOT NULL DEFAULT 1 CHECK (stock_qty >= 0),
    reserved_qty    INT          NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0 AND reserved_qty <= stock_qty),
    version         INT          NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_variants_product_id ON product_variants (product_id);
CREATE INDEX idx_variants_price      ON product_variants (price_cents_usd);

CREATE TABLE product_media (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id       UUID         NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    media_type       VARCHAR(16)  NOT NULL CHECK (media_type IN ('IMAGE','VIDEO')),
    provider_id      VARCHAR(255) NOT NULL,
    playback_url     VARCHAR(500) NOT NULL,
    thumbnail_url    VARCHAR(500) NOT NULL,
    status           VARCHAR(16)  NOT NULL DEFAULT 'UPLOADING' CHECK (status IN ('UPLOADING','READY','FAILED')),
    duration_seconds INT,
    caption_en       VARCHAR(160),
    caption_zh       VARCHAR(160),
    sort_order       INT          NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_media_product_sort ON product_media (product_id, sort_order);

CREATE TABLE product_certificates (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id       UUID         NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
    cert_number      VARCHAR(80)  NOT NULL,
    issuer_name_en   VARCHAR(160) NOT NULL,
    issuer_name_zh   VARCHAR(160) NOT NULL,
    issued_date      DATE         NOT NULL,
    image_url        VARCHAR(500) NOT NULL,
    verified_note_en VARCHAR(500) NOT NULL DEFAULT '',
    verified_note_zh VARCHAR(500) NOT NULL DEFAULT '',
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
