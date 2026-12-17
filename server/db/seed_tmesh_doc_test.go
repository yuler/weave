package db

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSeedTmeshDoc(t *testing.T) {
	// Source of truth: scripts/seed-tmesh.md
	// (node scripts/seed-doc.mjs scripts/seed-tmesh.md <out.hex> regenerates it byte-identical).
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "verify.db")

	database, err := InitDB(dbPath)
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}
	defer database.Close()
	defer func() { DB = nil; _ = os.Remove(dbPath) }()

	var title, ownerID string
	if err := database.QueryRow(
		`SELECT title, owner_id FROM documents WHERE id = 'doc-tmesh-migration'`,
	).Scan(&title, &ownerID); err != nil {
		t.Fatalf("seed doc missing: %v", err)
	}
	if title != "Weave 协同架构设计与实践" {
		t.Fatalf("unexpected title %q", title)
	}
	if ownerID != "alex@example.com" {
		t.Fatalf("unexpected owner %q", ownerID)
	}

	var n, blobLen int
	if err := database.QueryRow(
		`SELECT COUNT(*), COALESCE(SUM(LENGTH(update_data)),0) FROM document_updates WHERE doc_id = 'doc-tmesh-migration'`,
	).Scan(&n, &blobLen); err != nil {
		t.Fatalf("query updates failed: %v", err)
	}
	if n != 1 {
		t.Fatalf("expected 1 seeded update, got %d", n)
	}
	if blobLen != 6842 {
		t.Fatalf("unexpected update bytes %d, want 6842", blobLen)
	}

	// Idempotency: re-running migrations must not duplicate the update.
	database2, err := InitDB(dbPath)
	if err != nil {
		t.Fatalf("second InitDB failed: %v", err)
	}
	defer database2.Close()
	var n2 int
	if err := DB.QueryRow(
		`SELECT COUNT(*) FROM document_updates WHERE doc_id = 'doc-tmesh-migration'`,
	).Scan(&n2); err != nil {
		t.Fatalf("re-query failed: %v", err)
	}
	if n2 != 1 {
		t.Fatalf("migration not idempotent: %d updates", n2)
	}
	DB = nil
}

func TestSeedWelcomeDoc(t *testing.T) {
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "welcome.db")

	database, err := InitDB(dbPath)
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}
	defer database.Close()
	defer func() { DB = nil; _ = os.Remove(dbPath) }()

	var title, ownerID string
	if err := database.QueryRow(
		`SELECT title, owner_id FROM documents WHERE id = 'doc-welcome'`,
	).Scan(&title, &ownerID); err != nil {
		t.Fatalf("welcome doc missing: %v", err)
	}
	if title != "欢迎使用 Weave 👋" {
		t.Fatalf("unexpected welcome title %q", title)
	}
	if ownerID != "alex@example.com" {
		t.Fatalf("unexpected welcome owner %q, want alex@example.com", ownerID)
	}

	var n, blobLen int
	if err := database.QueryRow(
		`SELECT COUNT(*), COALESCE(SUM(LENGTH(update_data)),0) FROM document_updates WHERE doc_id = 'doc-welcome'`,
	).Scan(&n, &blobLen); err != nil {
		t.Fatalf("query updates failed: %v", err)
	}
	if n != 1 {
		t.Fatalf("expected 1 seeded welcome update, got %d", n)
	}
	// scripts/seed-welcome.md encodes to a 3162-byte Yjs update
	// (node scripts/seed-doc.mjs scripts/seed-welcome.md <out.hex>).
	if blobLen != 3162 {
		t.Fatalf("unexpected welcome update bytes %d, want 3162", blobLen)
	}

	// Idempotency: re-running migrations must not duplicate the update.
	database2, err := InitDB(dbPath)
	if err != nil {
		t.Fatalf("second InitDB failed: %v", err)
	}
	defer database2.Close()
	var n2 int
	if err := DB.QueryRow(
		`SELECT COUNT(*) FROM document_updates WHERE doc_id = 'doc-welcome'`,
	).Scan(&n2); err != nil {
		t.Fatalf("re-query failed: %v", err)
	}
	if n2 != 1 {
		t.Fatalf("migration not idempotent: %d updates", n2)
	}
	DB = nil
}
