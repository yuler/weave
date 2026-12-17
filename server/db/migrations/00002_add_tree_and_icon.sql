-- +goose Up
ALTER TABLE documents ADD COLUMN parent_id TEXT REFERENCES documents(id) ON DELETE CASCADE;
ALTER TABLE documents ADD COLUMN icon TEXT NOT NULL DEFAULT '📄';
ALTER TABLE documents ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_documents_parent_id ON documents(parent_id);

-- +goose Down
DROP INDEX IF EXISTS idx_documents_parent_id;
ALTER TABLE documents DROP COLUMN sort_order;
ALTER TABLE documents DROP COLUMN icon;
ALTER TABLE documents DROP COLUMN parent_id;
