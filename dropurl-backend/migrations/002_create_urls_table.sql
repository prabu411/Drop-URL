-- +goose Up
CREATE TABLE urls (
    id              BIGSERIAL       PRIMARY KEY,
    short_code      VARCHAR(255)    NOT NULL UNIQUE,
    original_url    VARCHAR(2048)   NOT NULL,
    created_at      TIMESTAMP       NOT NULL DEFAULT NOW(),
    click_count     BIGINT          NOT NULL DEFAULT 0
);

-- Index for short code lookups (redirect resolution)
CREATE INDEX idx_urls_short_code ON urls (short_code);

-- Index for recent URLs listing
CREATE INDEX idx_urls_created_at_desc ON urls (created_at DESC);

-- +goose Down
DROP INDEX IF EXISTS idx_urls_created_at_desc;
DROP INDEX IF EXISTS idx_urls_short_code;
DROP TABLE IF EXISTS urls;
