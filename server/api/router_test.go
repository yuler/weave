package api

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"weave/server/config"
)

func TestDesignMdRoute(t *testing.T) {
	cfg := &config.Config{
		JWTSecret: "test-secret",
	}
	router := NewRouter(cfg)

	req := httptest.NewRequest(http.MethodGet, "/design.md", nil)
	rr := httptest.NewRecorder()

	router.ServeHTTP(rr, req)

	if rr.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", rr.Code)
	}

	contentType := rr.Header().Get("Content-Type")
	if !strings.Contains(contentType, "text/markdown") {
		t.Fatalf("expected Content-Type to contain text/markdown, got %q", contentType)
	}

	body := rr.Body.String()
	if !strings.Contains(body, "weave-design-system") {
		t.Fatalf("expected body to contain weave-design-system, got %q", body[:100])
	}
}
