package api

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/golang-jwt/jwt/v5"
	"weave/server/config"
	"weave/server/db"
)

func TestSSOCallbackHandler(t *testing.T) {
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "test_sso.db")
	database, err := db.InitDB(dbPath)
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}
	defer database.Close()
	defer func() { db.DB = nil }()

	sharedSecret := "test-sso-secret-xyz"

	// Mock Timeway backend server
	mockTimeway := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/sso/verify-ticket" {
			http.NotFound(w, r)
			return
		}
		secret := r.Header.Get("X-SSO-Secret")
		if secret != sharedSecret {
			http.Error(w, "invalid secret", http.StatusUnauthorized)
			return
		}
		var req struct {
			Ticket string `json:"ticket"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		if req.Ticket == "valid-ticket-123" {
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(map[string]any{
				"email":        "newuser@example.com",
				"display_name": "新用户",
				"avatar_url":   "https://example.com/avatar.png",
				"admin":        false,
			})
			return
		}
		if req.Ticket == "ticket-relative-avatar" {
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(map[string]any{
				"email":        "relative@example.com",
				"display_name": "相对头像用户",
				"avatar_url":   "/api/v1/uploads/avatars/relative.png",
				"admin":        false,
			})
			return
		}
		http.Error(w, "invalid ticket", http.StatusBadRequest)
	}))
	defer mockTimeway.Close()

	cfg := &config.Config{
		Port:            "8080",
		DatabasePath:    dbPath,
		JWTSecret:       "weave-test-secret",
		TimewayAPIURL:   mockTimeway.URL,
		SSOSharedSecret: sharedSecret,
	}

	handler := SSOCallbackHandler(cfg)

	// 1. Empty ticket -> 400
	req := httptest.NewRequest(http.MethodPost, "/api/auth/sso/callback", bytes.NewReader([]byte(`{"ticket":""}`)))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for empty ticket, got %d", rec.Code)
	}

	// 2. Invalid ticket -> 401
	req = httptest.NewRequest(http.MethodPost, "/api/auth/sso/callback", bytes.NewReader([]byte(`{"ticket":"bad-ticket"}`)))
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for bad ticket, got %d", rec.Code)
	}

	// 3. Valid ticket -> 200 with JWT and user
	req = httptest.NewRequest(http.MethodPost, "/api/auth/sso/callback", bytes.NewReader([]byte(`{"ticket":"valid-ticket-123"}`)))
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid ticket, got %d, body: %s", rec.Code, rec.Body.String())
	}

	var resp AuthResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}

	if resp.User.ID != "newuser@example.com" {
		t.Fatalf("expected user id newuser@example.com, got %q", resp.User.ID)
	}
	if resp.User.Name != "新用户" {
		t.Fatalf("expected user name 新用户, got %q", resp.User.Name)
	}

	// Verify token validity
	token, err := jwt.Parse(resp.Token, func(t *jwt.Token) (interface{}, error) {
		return []byte(cfg.JWTSecret), nil
	})
	if err != nil || !token.Valid {
		t.Fatalf("expected valid JWT token, err: %v", err)
	}

	// 4. Ticket with relative avatar URL -> avatar prefixed with Timeway domain
	req = httptest.NewRequest(http.MethodPost, "/api/auth/sso/callback", bytes.NewReader([]byte(`{"ticket":"ticket-relative-avatar"}`)))
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for ticket with relative avatar, got %d, body: %s", rec.Code, rec.Body.String())
	}

	var relResp AuthResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &relResp); err != nil {
		t.Fatalf("failed to decode relative response: %v", err)
	}

	expectedAvatar := mockTimeway.URL + "/api/v1/uploads/avatars/relative.png"
	if relResp.User.Avatar != expectedAvatar {
		t.Fatalf("expected avatar %q, got %q", expectedAvatar, relResp.User.Avatar)
	}
}

func TestResolveTimewayAvatarURL(t *testing.T) {
	cfg := &config.Config{
		TimewayWebURL: "http://sso.example.internal:8001/sso",
		TimewayAPIURL: "http://sso.example.internal:8001/api/v1",
	}

	tests := []struct {
		name     string
		input    string
		reqHost  string
		expected string
	}{
		{
			name:     "empty avatar",
			input:    "",
			expected: "",
		},
		{
			name:     "absolute https URL",
			input:    "https://example.com/avatar.jpg",
			expected: "https://example.com/avatar.jpg",
		},
		{
			name:     "absolute http URL",
			input:    "http://other.com/avatar.png",
			expected: "http://other.com/avatar.png",
		},
		{
			name:     "relative avatar with slash",
			input:    "/api/v1/uploads/avatars/user.jpg",
			expected: "http://sso.example.internal:8001/api/v1/uploads/avatars/user.jpg",
		},
		{
			name:     "relative avatar without slash",
			input:    "api/v1/uploads/avatars/user.jpg",
			expected: "http://sso.example.internal:8001/api/v1/uploads/avatars/user.jpg",
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := resolveTimewayAvatarURL(tc.input, cfg, tc.reqHost)
			if got != tc.expected {
				t.Errorf("resolveTimewayAvatarURL(%q) = %q, expected %q", tc.input, got, tc.expected)
			}
		})
	}

	// Test localhost dynamic replacement
	localCfg := &config.Config{
		TimewayWebURL: "http://localhost:8001/sso",
	}
	gotLocal := resolveTimewayAvatarURL("/api/v1/uploads/avatars/local.jpg", localCfg, "192.168.1.50:8080")
	expectedLocal := "http://192.168.1.50:8001/api/v1/uploads/avatars/local.jpg"
	if gotLocal != expectedLocal {
		t.Errorf("expected localhost to be replaced by host, got %q, expected %q", gotLocal, expectedLocal)
	}
}
