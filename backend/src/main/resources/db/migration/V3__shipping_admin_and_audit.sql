-- Phase 1: SEA Shipping Zones, WhatsApp/WeChat Store Settings, Admin RBAC, Inventory Ledger & Audit Logs

CREATE TABLE shipping_zones (
    code                 VARCHAR(32)  PRIMARY KEY,
    name_en              VARCHAR(120) NOT NULL,
    name_zh              VARCHAR(120) NOT NULL,
    regions_en           VARCHAR(255) NOT NULL,
    regions_zh           VARCHAR(255) NOT NULL,
    flat_rate_cents      BIGINT       NOT NULL CHECK (flat_rate_cents >= 0),
    free_threshold_cents BIGINT       NOT NULL CHECK (free_threshold_cents >= 0),
    estimated_days_en    VARCHAR(64)  NOT NULL,
    estimated_days_zh    VARCHAR(64)  NOT NULL,
    enabled              BOOLEAN      NOT NULL DEFAULT TRUE,
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE store_settings (
    setting_key   VARCHAR(80)  PRIMARY KEY,
    setting_value TEXT         NOT NULL,
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE admin_users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    totp_secret   VARCHAR(128),
    active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE inventory_movements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id      UUID         NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    product_id      UUID         NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    delta_stock     INT          NOT NULL DEFAULT 0,
    delta_reserved  INT          NOT NULL DEFAULT 0,
    reason          VARCHAR(120) NOT NULL,
    note            VARCHAR(255),
    actor_email     VARCHAR(255) NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inventory_movements_product ON inventory_movements (product_id, created_at DESC);

CREATE TABLE admin_audit_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_email VARCHAR(255) NOT NULL,
    action      VARCHAR(64)  NOT NULL,
    entity_type VARCHAR(32)  NOT NULL,
    entity_id   VARCHAR(120) NOT NULL,
    summary     TEXT         NOT NULL,
    before_json JSONB,
    after_json  JSONB,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_created ON admin_audit_logs (created_at DESC);

-- Seed default Mainland China -> Southeast Asia shipping zones
INSERT INTO shipping_zones (code, name_en, name_zh, regions_en, regions_zh, flat_rate_cents, free_threshold_cents, estimated_days_en, estimated_days_zh, enabled)
VALUES
    ('SEA_SG_MY',   'Singapore & Malaysia (Insured Express)', '新加坡 & 马来西亚（顺丰 / DHL 保价直邮）', 'Singapore, Kuala Lumpur, Penang, Johor & West/East Malaysia', '新加坡全岛、吉隆坡、槟城、新山及东西马主要城市', 1800, 60000, '2–4 business days', '2–4 个工作日', TRUE),
    ('SEA_OTHER',   'Thailand, Indonesia, Vietnam & Philippines', '泰国、印尼、越南及菲律宾（DHL 保价特快）', 'Bangkok, Jakarta, Ho Chi Minh City, Manila & ASEAN regions', '曼谷、雅加达、胡志明市、马尼拉及东盟各国', 2800, 90000, '3–6 business days', '3–6 个工作日', TRUE),
    ('INTL_GLOBAL', 'Hong Kong, Taiwan, Australia, US & Global', '中国港澳台、澳大利亚、北美及全球地区', 'Hong Kong, Taiwan, Australia, US, Canada, UK & EU via DHL Express', '香港、台湾、澳大利亚、美加及欧洲 DHL 保价直达', 4500, 150000, '4–7 business days', '4–7 个工作日', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Seed default WhatsApp + WeChat concierge settings
INSERT INTO store_settings (setting_key, setting_value)
VALUES
    ('store_name_en', 'YUEXI ATELIER'),
    ('store_name_zh', '月溪玉轩'),
    ('wechat_id', 'YuexiJade_Atelier'),
    ('whatsapp', '+65 8890 4421'),
    ('email', 'concierge@yuexiatelier.com'),
    ('default_inquiry_en', 'Hello Yuexi Atelier, I would like to request additional daylight photos/video or sizing guidance for:'),
    ('default_inquiry_zh', '您好，我想咨询这件藏品的自然光细节视频及佩戴尺寸建议：')
ON CONFLICT (setting_key) DO NOTHING;
