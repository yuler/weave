package collab

import (
	"path/filepath"
	"testing"

	"weave/server/db"
)

func TestPersistUpdateDedupsIdenticalUpdates(t *testing.T) {
	database, err := db.InitDB(filepath.Join(t.TempDir(), "persist.db"))
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}
	defer database.Close()
	defer func() { db.DB = nil }()

	room := Manager.GetOrCreateRoom("doc-persist-dedup-test")
	if _, err := database.Exec(
		`INSERT INTO documents (id, title, owner_id) VALUES ('doc-persist-dedup-test', 't', 'alex@example.com')`,
	); err != nil {
		t.Fatalf("seed doc failed: %v", err)
	}

	room.PersistUpdate([]byte{0x00, 0x01})
	room.PersistUpdate([]byte{0x00, 0x01}) // byte-identical echo → ignored
	room.PersistUpdate([]byte{0x00, 0x02}) // different content → stored
	room.PersistUpdate(nil)                // empty → ignored
	room.PersistUpdate([]byte{})           // empty → ignored

	var n int
	if err := database.QueryRow(
		`SELECT COUNT(*) FROM document_updates WHERE doc_id = 'doc-persist-dedup-test'`,
	).Scan(&n); err != nil {
		t.Fatalf("query failed: %v", err)
	}
	if n != 2 {
		t.Fatalf("expected 2 stored updates, got %d", n)
	}
}
