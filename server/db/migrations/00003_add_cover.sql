-- +goose Up
ALTER TABLE documents ADD COLUMN cover TEXT NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE documents DROP COLUMN cover;
