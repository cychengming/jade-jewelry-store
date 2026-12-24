-- Cloud-native production readiness: Transactional Email Outbox, Distributed Admin Login Rate Limits & Encrypted Lookup Links

CREATE TABLE email_outbox (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_key       VARCHAR(160) NOT NULL UNIQUE,
    template_type   VARCHAR(40)  NOT NULL CHECK (template_type IN ('ORDER_CONFIRMED','ORDER_SHIPPED','ORDER_REFUNDED')),
    recipient_email VARCHAR(255) NOT NULL,
    subject         VARCHAR(255) NOT NULL,
    html_body       TEXT         NOT NULL,
    text_body       TEXT         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','SENT','FAILED')),
    attempts        INT          NOT NULL DEFAULT 0,
    max_attempts    INT          NOT NULL DEFAULT 5,
    next_attempt_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    provider_msg_id VARCHAR(160),
    last_error      TEXT,
    sent_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_email_outbox_due ON email_outbox (status, next_attempt_at);

CREATE TABLE admin_login_failures (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_ip VARCHAR(128) NOT NULL,
    email     VARCHAR(255) NOT NULL,
    failed_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_login_failures_ip_email_time ON admin_login_failures (client_ip, email, failed_at DESC);
CREATE INDEX idx_login_failures_ip_time       ON admin_login_failures (client_ip, failed_at DESC);
CREATE INDEX idx_login_failures_time          ON admin_login_failures (failed_at);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS lookup_token_enc TEXT;
