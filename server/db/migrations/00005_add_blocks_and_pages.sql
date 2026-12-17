-- +goose Up

-- Table: doc_pages represents a page belonging to a document (defaults to page 'default')
CREATE TABLE IF NOT EXISTS doc_pages (
    id TEXT NOT NULL,
    doc_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    generation INTEGER NOT NULL DEFAULT 0,
    markdown TEXT NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (doc_id, id),
    FOREIGN KEY(doc_id) REFERENCES documents(id) ON DELETE CASCADE
);

-- Table: doc_blocks represents structured blocks matching allsum.io
CREATE TABLE IF NOT EXISTS doc_blocks (
    id TEXT PRIMARY KEY,
    doc_id TEXT NOT NULL,
    page_id TEXT NOT NULL DEFAULT 'default',
    block_order INTEGER NOT NULL,
    type TEXT NOT NULL,
    markdown TEXT NOT NULL DEFAULT '',
    hash TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(doc_id) REFERENCES documents(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_doc_blocks_doc_page ON doc_blocks(doc_id, page_id, block_order);
CREATE INDEX IF NOT EXISTS idx_doc_pages_doc_id ON doc_pages(doc_id);

-- +goose Down
DROP TABLE IF EXISTS doc_blocks;
DROP TABLE IF EXISTS doc_pages;
