package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"weave/server/config"
	"weave/server/db"
)

func TestAuthLoginAndGuestName(t *testing.T) {
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "test_auth.db")
	database, err := db.InitDB(dbPath)
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}
	defer database.Close()
	defer func() { db.DB = nil }()

	cfg := &config.Config{
		JWTSecret: "test-secret-key-12345",
	}

	loginHandler := LoginHandler(cfg)
	updateGuestNameHandler := UpdateGuestNameHandler(cfg)

	// 1. Attempt non-guest login -> 403 Forbidden
	body, _ := json.Marshal(LoginRequest{UserID: "alice@example.com", Name: "Alice"})
	req := httptest.NewRequest(http.MethodPost, "/api/auth/login", bytes.NewReader(body))
	rec := httptest.NewRecorder()
	loginHandler.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for non-guest arbitrary login, got %d", rec.Code)
	}

	// 2. Guest user login / init -> 200 OK
	guestReqBody, _ := json.Marshal(LoginRequest{UserID: "guest-abc12345", Name: "访客 (Chrome·Linux #1234)"})
	req = httptest.NewRequest(http.MethodPost, "/api/auth/login", bytes.NewReader(guestReqBody))
	rec = httptest.NewRecorder()
	loginHandler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for guest login, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp AuthResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("failed to decode login response: %v", err)
	}
	if resp.User.ID != "guest-abc12345" {
		t.Fatalf("expected user ID guest-abc12345, got %q", resp.User.ID)
	}
	if resp.User.Name != "访客 (Chrome·Linux #1234)" {
		t.Fatalf("expected user Name '访客 (Chrome·Linux #1234)', got %q", resp.User.Name)
	}
	if resp.Token == "" {
		t.Fatal("expected non-empty JWT token")
	}

	// 3. Update guest name with valid guest user context -> 200 OK
	guestUser := resp.User
	nameUpdateBody, _ := json.Marshal(UpdateGuestNameRequest{Name: "小明"})
	req = httptest.NewRequest(http.MethodPut, "/api/auth/guest/name", bytes.NewReader(nameUpdateBody))
	ctx := context.WithValue(req.Context(), UserContextKey, &guestUser)
	req = req.WithContext(ctx)
	rec = httptest.NewRecorder()
	updateGuestNameHandler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for updating guest name, got %d: %s", rec.Code, rec.Body.String())
	}

	var updateResp AuthResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &updateResp); err != nil {
		t.Fatalf("failed to decode update response: %v", err)
	}
	if updateResp.User.Name != "小明" {
		t.Fatalf("expected updated name '小明', got %q", updateResp.User.Name)
	}

	// 4. Update name with non-guest user -> 403 Forbidden
	nonGuestUser := User{ID: "employee@example.com", Name: "Employee"}
	req = httptest.NewRequest(http.MethodPut, "/api/auth/guest/name", bytes.NewReader(nameUpdateBody))
	ctx = context.WithValue(req.Context(), UserContextKey, &nonGuestUser)
	req = req.WithContext(ctx)
	rec = httptest.NewRecorder()
	updateGuestNameHandler.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 when non-guest tries to update temporary name, got %d", rec.Code)
	}

	// 5. Update guest name with empty name -> 400 Bad Request
	emptyBody, _ := json.Marshal(UpdateGuestNameRequest{Name: "   "})
	req = httptest.NewRequest(http.MethodPut, "/api/auth/guest/name", bytes.NewReader(emptyBody))
	ctx = context.WithValue(req.Context(), UserContextKey, &guestUser)
	req = req.WithContext(ctx)
	rec = httptest.NewRecorder()
	updateGuestNameHandler.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for empty name, got %d", rec.Code)
	}
}
