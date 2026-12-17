package db

import (
	"database/sql"
	"embed"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"time"

	_ "modernc.org/sqlite"
	"github.com/pressly/goose/v3"
)

//go:embed migrations/*.sql
var migrationsFS embed.FS

var DB *sql.DB

// InitDB initializes the SQLite database, runs Goose migrations, and seeds test data.
func InitDB(dbPath string) (*sql.DB, error) {
	dir := filepath.Dir(dbPath)
	if dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0755); err != nil {
			return nil, fmt.Errorf("failed to create db directory: %w", err)
		}
	}

	// SQLite connection string with WAL mode and foreign keys enabled
	dsn := fmt.Sprintf("%s?_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)&_pragma=foreign_keys(ON)", dbPath)
	var err error
	DB, err = sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("failed to open sqlite db: %w", err)
	}

	if err := DB.Ping(); err != nil {
		return nil, fmt.Errorf("failed to ping db: %w", err)
	}

	// Setup and run Goose migrations
	goose.SetBaseFS(migrationsFS)
	if err := goose.SetDialect("sqlite3"); err != nil {
		return nil, fmt.Errorf("failed to set goose dialect: %w", err)
	}

	log.Println("[DB] Running Goose database migrations...")
	if err := goose.Up(DB, "migrations"); err != nil {
		return nil, fmt.Errorf("failed to run goose migrations: %w", err)
	}
	log.Println("[DB] Database migrations applied successfully.")

	// Ensure preset members exist and retire the old Alice/Bob/Charlie defaults.
	if err := seedPresetUsers(DB); err != nil {
		return nil, fmt.Errorf("failed to seed preset users: %w", err)
	}

	return DB, nil
}

// presetUsers are demo team members recognized in the workspace.
var presetUsers = []struct {
	ID     string
	Name   string
	Avatar string
	Color  string
}{
	{ID: "alex@example.com", Name: "Alex", Avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Alex", Color: "#6366f1"},
	{ID: "bob@example.com", Name: "Bob", Avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Bob", Color: "#10b981"},
	{ID: "charlie@example.com", Name: "Charlie", Avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Charlie", Color: "#f59e0b"},
	{ID: "daisy@example.com", Name: "Daisy", Avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Daisy", Color: "#ec4899"},
	{ID: "edward@example.com", Name: "Edward", Avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Edward", Color: "#3b82f6"},
}

func seedPresetUsers(db *sql.DB) error {
	stmt, err := db.Prepare(`INSERT OR IGNORE INTO users (id, name, avatar, color, created_at) VALUES (?, ?, ?, ?, ?)`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	base := time.Now().UTC()
	for i, u := range presetUsers {
		createdAt := base.Add(time.Duration(i) * time.Second).Format("2006-01-02 15:04:05")
		if _, err := stmt.Exec(u.ID, u.Name, u.Avatar, u.Color, createdAt); err != nil {
			return err
		}
	}

	// Documents created under the old defaults must move before those users are removed.
	if _, err := db.Exec(`
		UPDATE documents
		SET owner_id = 'alex@example.com'
		WHERE owner_id IN ('user-alice', 'user-bob', 'user-charlie', 'user-yule')
	`); err != nil {
		return err
	}

	if _, err := db.Exec(`DELETE FROM users WHERE id IN ('user-alice', 'user-bob', 'user-charlie')`); err != nil {
		return err
	}

	if _, err := db.Exec(`
		INSERT INTO documents (id, title, owner_id)
		SELECT 'doc-welcome', '欢迎使用 Weave 👋', 'alex@example.com'
		WHERE NOT EXISTS (SELECT 1 FROM documents WHERE id = 'doc-welcome')
	`); err != nil {
		log.Printf("[DB] Warning: failed to seed default document: %v", err)
	}

	log.Println("[DB] Preset members ready.")
	return nil
}
