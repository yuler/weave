-- +goose Up
CREATE TABLE IF NOT EXISTS email_login_codes (
    email TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL
);

-- +goose Down
DROP TABLE IF EXISTS email_login_codes;
