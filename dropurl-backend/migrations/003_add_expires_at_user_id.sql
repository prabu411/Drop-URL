-- +goose Up
ALTER TABLE urls
    ADD COLUMN IF NOT EXISTS user_id    BIGINT,
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_urls_user_id ON urls (user_id);

-- +goose Down
DROP INDEX IF EXISTS idx_urls_user_id;
ALTER TABLE urls
    DROP COLUMN IF EXISTS expires_at,
    DROP COLUMN IF EXISTS user_id;
