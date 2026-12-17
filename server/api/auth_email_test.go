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

func setupEmailAuthTestDB(t *testing.T) {
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "test_email_auth.db")
	database, err := db.InitDB(dbPath)
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}
	t.Cleanup(func() {
		database.Close()
		db.DB = nil
	})
}

func TestAuthConfigHandler(t *testing.T) {
	// 1. SSO enabled
	cfgSSO := &config.Config{
		AppEnv:              "development",
		TimewayAPIURL:       "http://timeway.internal/api/v1",
		TimewayWebURL:       "http://localhost:5173/sso",
		AllowedEmailDomains: []string{"example.com", "company.org"},
	}
	handler := GetAuthConfigHandler(cfgSSO)
	req := httptest.NewRequest(http.MethodGet, "/api/auth/config", nil)
	req.Host = "192.168.1.100:8080"
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}

	var resp AuthConfigResponse
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode failed: %v", err)
	}
	if !resp.SSOEnabled {
		t.Errorf("expected SSOEnabled to be true")
	}
	if resp.TimewayWebURL != "http://192.168.1.100:5173/sso" {
		t.Errorf("expected dynamic host replacement, got %s", resp.TimewayWebURL)
	}
	if len(resp.AllowedEmailDomains) != 2 || resp.AllowedEmailDomains[0] != "example.com" {
		t.Errorf("unexpected allowed email domains: %v", resp.AllowedEmailDomains)
	}
	if !resp.IsDevelopment {
		t.Errorf("expected IsDevelopment to be true")
	}

	// 2. SSO disabled (open-source default)
	cfgStandalone := &config.Config{
		AppEnv:        "production",
		TimewayAPIURL: "",
	}
	handlerStandalone := GetAuthConfigHandler(cfgStandalone)
	req2 := httptest.NewRequest(http.MethodGet, "/api/auth/config", nil)
	rec2 := httptest.NewRecorder()
	handlerStandalone.ServeHTTP(rec2, req2)

	var resp2 AuthConfigResponse
	_ = json.NewDecoder(rec2.Body).Decode(&resp2)
	if resp2.SSOEnabled {
		t.Errorf("expected SSOEnabled to be false when TimewayAPIURL is empty")
	}
	if resp2.TimewayWebURL != "" {
		t.Errorf("expected empty TimewayWebURL when SSO disabled, got %s", resp2.TimewayWebURL)
	}
	if resp2.IsDevelopment {
		t.Errorf("expected IsDevelopment to be false in production")
	}
}

func TestEmailCodeLoginFlow(t *testing.T) {
	setupEmailAuthTestDB(t)

	cfg := &config.Config{
		AppEnv:              "development",
		JWTSecret:           "email-auth-test-secret",
		AllowedEmailDomains: []string{"example.com"},
	}

	reqCodeHandler := RequestEmailCodeHandler(cfg)
	verifyCodeHandler := VerifyEmailCodeHandler(cfg)

	// 1. Invalid email format -> 400
	{
		body, _ := json.Marshal(RequestCodeRequest{Email: "invalid-email"})
		req := httptest.NewRequest(http.MethodPost, "/api/auth/request-code", bytes.NewReader(body))
		rec := httptest.NewRecorder()
		reqCodeHandler.ServeHTTP(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for invalid email, got %d", rec.Code)
		}
	}

	// 2. Domain restriction check -> 403
	{
		body, _ := json.Marshal(RequestCodeRequest{Email: "user@disallowed.com"})
		req := httptest.NewRequest(http.MethodPost, "/api/auth/request-code", bytes.NewReader(body))
		rec := httptest.NewRecorder()
		reqCodeHandler.ServeHTTP(rec, req)
		if rec.Code != http.StatusForbidden {
			t.Fatalf("expected 403 for disallowed domain, got %d", rec.Code)
		}
	}

	// 3. Allowed domain -> 200 with dev_code in development
	var devCode string
	{
		body, _ := json.Marshal(RequestCodeRequest{Email: "testuser@example.com"})
		req := httptest.NewRequest(http.MethodPost, "/api/auth/request-code", bytes.NewReader(body))
		rec := httptest.NewRecorder()
		reqCodeHandler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
		}
		var resp RequestCodeResponse
		if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
			t.Fatalf("failed to decode response: %v", err)
		}
		if len(resp.DevCode) != 6 {
			t.Fatalf("expected 6-digit dev_code, got %q", resp.DevCode)
		}
		devCode = resp.DevCode
	}

	// 4. Immediate second request -> 429 Too Many Requests (60s cooldown)
	{
		body, _ := json.Marshal(RequestCodeRequest{Email: "testuser@example.com"})
		req := httptest.NewRequest(http.MethodPost, "/api/auth/request-code", bytes.NewReader(body))
		rec := httptest.NewRecorder()
		reqCodeHandler.ServeHTTP(rec, req)
		if rec.Code != http.StatusTooManyRequests {
			t.Fatalf("expected 429 cooldown, got %d", rec.Code)
		}
	}

	// 5. Verify with wrong code -> 400
	{
		body, _ := json.Marshal(VerifyCodeRequest{
			Email: "testuser@example.com",
			Code:  "999999",
		})
		req := httptest.NewRequest(http.MethodPost, "/api/auth/verify-code", bytes.NewReader(body))
		rec := httptest.NewRecorder()
		verifyCodeHandler.ServeHTTP(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 for wrong code, got %d", rec.Code)
		}
	}

	// 6. Verify with correct code -> 200 & returns JWT token & user created
	{
		body, _ := json.Marshal(VerifyCodeRequest{
			Email: "testuser@example.com",
			Code:  devCode,
		})
		req := httptest.NewRequest(http.MethodPost, "/api/auth/verify-code", bytes.NewReader(body))
		rec := httptest.NewRecorder()
		verifyCodeHandler.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200 on valid code, got %d: %s", rec.Code, rec.Body.String())
		}

		var authResp AuthResponse
		if err := json.NewDecoder(rec.Body).Decode(&authResp); err != nil {
			t.Fatalf("failed to decode auth response: %v", err)
		}
		if authResp.User.ID != "testuser@example.com" {
			t.Errorf("expected user.id = testuser@example.com, got %s", authResp.User.ID)
		}
		if authResp.User.Name != "testuser" {
			t.Errorf("expected user.name = testuser, got %s", authResp.User.Name)
		}

		// Verify JWT validity
		token, err := jwt.Parse(authResp.Token, func(token *jwt.Token) (interface{}, error) {
			return []byte(cfg.JWTSecret), nil
		})
		if err != nil || !token.Valid {
			t.Fatalf("invalid token returned: %v", err)
		}
		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok || claims["sub"] != "testuser@example.com" {
			t.Fatalf("invalid claims: %v", claims)
		}
	}

	// 7. Verify code again after consumption -> 400 (already deleted)
	{
		body, _ := json.Marshal(VerifyCodeRequest{
			Email: "testuser@example.com",
			Code:  devCode,
		})
		req := httptest.NewRequest(http.MethodPost, "/api/auth/verify-code", bytes.NewReader(body))
		rec := httptest.NewRecorder()
		verifyCodeHandler.ServeHTTP(rec, req)
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400 when verifying already used code, got %d", rec.Code)
		}
	}
}

func TestEmailCodeAttemptsExceeded(t *testing.T) {
	setupEmailAuthTestDB(t)

	cfg := &config.Config{
		AppEnv:    "development",
		JWTSecret: "email-auth-test-secret",
	}

	reqCodeHandler := RequestEmailCodeHandler(cfg)
	verifyCodeHandler := VerifyEmailCodeHandler(cfg)

	body, _ := json.Marshal(RequestCodeRequest{Email: "victim@example.com"})
	req := httptest.NewRequest(http.MethodPost, "/api/auth/request-code", bytes.NewReader(body))
	rec := httptest.NewRecorder()
	reqCodeHandler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}

	// 5 wrong attempts
	for i := 1; i <= 5; i++ {
		vBody, _ := json.Marshal(VerifyCodeRequest{
			Email: "victim@example.com",
			Code:  "000000",
		})
		vReq := httptest.NewRequest(http.MethodPost, "/api/auth/verify-code", bytes.NewReader(vBody))
		vRec := httptest.NewRecorder()
		verifyCodeHandler.ServeHTTP(vRec, vReq)
		if vRec.Code != http.StatusBadRequest {
			t.Fatalf("expected 400, got %d", vRec.Code)
		}
	}

	// 6th attempt should fail due to attempts exceeded / code deleted
	vBody, _ := json.Marshal(VerifyCodeRequest{
		Email: "victim@example.com",
		Code:  "000000",
	})
	vReq := httptest.NewRequest(http.MethodPost, "/api/auth/verify-code", bytes.NewReader(vBody))
	vRec := httptest.NewRecorder()
	verifyCodeHandler.ServeHTTP(vRec, vReq)
	if vRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on exceeded attempts, got %d", vRec.Code)
	}
}

func TestSSODisabledReturns404(t *testing.T) {
	cfg := &config.Config{
		TimewayAPIURL: "",
	}
	handler := SSOCallbackHandler(cfg)
	req := httptest.NewRequest(http.MethodPost, "/api/auth/sso/callback", bytes.NewReader([]byte(`{"ticket":"abc"}`)))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 when SSO disabled, got %d", rec.Code)
	}
}

func TestEmailCodeInProductionWithoutSMTP(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "test.db")
	database, err := db.InitDB(dbPath)
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}
	defer database.Close()

	cfg := &config.Config{
		AppEnv:   "production",
		SMTPHost: "",
	}
	handler := RequestEmailCodeHandler(cfg)
	body, _ := json.Marshal(RequestCodeRequest{Email: "user@example.com"})
	req := httptest.NewRequest(http.MethodPost, "/api/auth/request-code", bytes.NewReader(body))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 503 Service Unavailable in production without SMTP, got %d: %s", rec.Code, rec.Body.String())
	}
}
