package api

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"weave/server/config"
	"weave/server/db"

	"github.com/golang-jwt/jwt/v5"
)

func setupTestDB(t *testing.T) (*config.Config, http.Handler) {
	t.Helper()
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "test.db")

	database, err := db.InitDB(dbPath)
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}

	t.Cleanup(func() {
		database.Close()
		db.DB = nil
		_ = os.Remove(dbPath)
	})

	cfg := &config.Config{
		JWTSecret: "test-secret",
	}
	router := NewRouter(cfg)
	return cfg, router
}

func TestFNV1aHash32ExactMatches(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"", "811c9dc5"},
		{"# asd", "77d26aa2"},
		{"你好", "86938da3"},
		{"```go\npackage main\n```", "5d10bc0e"},
	}

	for _, tt := range tests {
		actual := FNV1aHash32(tt.input)
		if actual != tt.expected {
			t.Errorf("FNV1aHash32(%q) = %q, want %q", tt.input, actual, tt.expected)
		}
	}
}

func TestParseMarkdownToBlocksAndReconstruct(t *testing.T) {
	codeBlockPart := "```python\nprint(\"Hello world\")\n```"
	md := "# Main Title\n\nThis is a paragraph.\n\n" + codeBlockPart + "\n\n" + `$$
E = mc^2
$$

> This is a callout note

<details>
<summary>Click to view</summary>
Hidden details
</details>

<svg width="100" height="100">
<circle cx="50" cy="50" r="40" />
</svg>

| Name | Age |
| --- | --- |
| Alice | 24 |

---

Final line paragraph.`

	blocks := ParseMarkdownToBlocks(md)
	if len(blocks) != 10 {
		t.Fatalf("expected 10 blocks, got %d", len(blocks))
	}

	expectedTypes := []string{
		"heading",
		"paragraph",
		"codeBlock",
		"blockMath",
		"callout",
		"details",
		"svgBlock",
		"table",
		"horizontalRule",
		"paragraph",
	}

	for i, b := range blocks {
		if b.Type != expectedTypes[i] {
			t.Errorf("block %d: expected type %q, got %q", i, expectedTypes[i], b.Type)
		}
		if len(b.ID) != 12 {
			t.Errorf("block %d: expected 12-char ID, got %q (len %d)", i, b.ID, len(b.ID))
		}
		if b.Hash != FNV1aHash32(b.Markdown) {
			t.Errorf("block %d: expected hash %q, got %q", i, FNV1aHash32(b.Markdown), b.Hash)
		}
	}

	reconstructed := BlocksToMarkdown(blocks)
	if reconstructed != md {
		t.Fatalf("reconstructed markdown does not match original.\nGot:\n%s\nWant:\n%s", reconstructed, md)
	}
}

func TestDocBlocksAPIEndToEnd(t *testing.T) {
	cfg, router := setupTestDB(t)

	// 1. Create a document via POST /api/documents
	createBody := []byte(`{"title":"Allsum Test Doc","icon":"📘"}`)
	createReq := httptest.NewRequest(http.MethodPost, "/api/documents", bytes.NewReader(createBody))
	createReq.Header.Set("Content-Type", "application/json")
	createRec := httptest.NewRecorder()
	router.ServeHTTP(createRec, createReq)

	if createRec.Code != http.StatusCreated {
		t.Fatalf("failed to create document: code %d, body %s", createRec.Code, createRec.Body.String())
	}

	var createdDoc Document
	if err := json.Unmarshal(createRec.Body.Bytes(), &createdDoc); err != nil {
		t.Fatalf("failed to unmarshal created doc: %v", err)
	}
	docID := createdDoc.ID

	// 2. Query GET /api/docs/{id}?page=default
	getReq := httptest.NewRequest(http.MethodGet, "/api/docs/"+docID+"?page=default", nil)
	getRec := httptest.NewRecorder()
	router.ServeHTTP(getRec, getReq)

	if getRec.Code != http.StatusOK {
		t.Fatalf("GET /api/docs/{id}?page=default failed: code %d, body %s", getRec.Code, getRec.Body.String())
	}

	var docResp DocResponse
	if err := json.Unmarshal(getRec.Body.Bytes(), &docResp); err != nil {
		t.Fatalf("failed to unmarshal DocResponse: %v", err)
	}

	if docResp.ID != docID {
		t.Errorf("expected ID %q, got %q", docID, docResp.ID)
	}
	if docResp.Title != "Allsum Test Doc" {
		t.Errorf("expected Title %q, got %q", "Allsum Test Doc", docResp.Title)
	}
	if docResp.Generation != 0 {
		t.Errorf("expected Generation 0, got %d", docResp.Generation)
	}
	if len(docResp.Blocks) == 0 {
		t.Fatalf("expected auto-initialized blocks, got 0")
	}

	// Verify exact JSON keys in raw response
	var rawMap map[string]interface{}
	if err := json.Unmarshal(getRec.Body.Bytes(), &rawMap); err != nil {
		t.Fatalf("failed to unmarshal raw map: %v", err)
	}
	expectedKeys := []string{"blocks", "generation", "id", "markdown", "title"}
	for _, k := range expectedKeys {
		if _, ok := rawMap[k]; !ok {
			t.Errorf("missing expected key %q in response", k)
		}
	}

	// 3. Update document content via PUT /api/docs/{id}?page=default
	updatedMD := "# Updated Doc Title\n\nFirst paragraph here.\n\n```go\nfmt.Println(\"hello\")\n```"
	putBody, _ := json.Marshal(map[string]interface{}{
		"title":    "Updated Doc Title",
		"markdown": updatedMD,
	})
	putReq := httptest.NewRequest(http.MethodPut, "/api/docs/"+docID+"?page=default", bytes.NewReader(putBody))
	putReq.Header.Set("Content-Type", "application/json")
	putRec := httptest.NewRecorder()
	router.ServeHTTP(putRec, putReq)

	if putRec.Code != http.StatusOK {
		t.Fatalf("PUT /api/docs/{id} failed: code %d, body %s", putRec.Code, putRec.Body.String())
	}

	var updatedResp DocResponse
	if err := json.Unmarshal(putRec.Body.Bytes(), &updatedResp); err != nil {
		t.Fatalf("failed to unmarshal updated DocResponse: %v", err)
	}

	if updatedResp.Generation != 1 {
		t.Errorf("expected Generation 1, got %d", updatedResp.Generation)
	}
	if updatedResp.Title != "Updated Doc Title" {
		t.Errorf("expected Title %q, got %q", "Updated Doc Title", updatedResp.Title)
	}
	if len(updatedResp.Blocks) != 3 {
		t.Fatalf("expected 3 blocks, got %d", len(updatedResp.Blocks))
	}
	if updatedResp.Blocks[0].Type != "heading" || updatedResp.Blocks[1].Type != "paragraph" || updatedResp.Blocks[2].Type != "codeBlock" {
		t.Errorf("unexpected block types: %+v", updatedResp.Blocks)
	}

	// 4. Query GET /api/docs/{id}/pages
	pagesReq := httptest.NewRequest(http.MethodGet, "/api/docs/"+docID+"/pages", nil)
	pagesRec := httptest.NewRecorder()
	router.ServeHTTP(pagesRec, pagesReq)

	if pagesRec.Code != http.StatusOK {
		t.Fatalf("GET /api/docs/{id}/pages failed: code %d, body %s", pagesRec.Code, pagesRec.Body.String())
	}

	var pagesResp PagesResponse
	if err := json.Unmarshal(pagesRec.Body.Bytes(), &pagesResp); err != nil {
		t.Fatalf("failed to unmarshal PagesResponse: %v", err)
	}
	if len(pagesResp.Pages) != 1 {
		t.Fatalf("expected 1 page, got %d", len(pagesResp.Pages))
	}
	if pagesResp.Pages[0].ID != "default" {
		t.Errorf("expected page ID 'default', got %q", pagesResp.Pages[0].ID)
	}
	if pagesResp.Pages[0].Bytes != len([]byte(updatedMD)) {
		t.Errorf("expected page bytes %d, got %d", len([]byte(updatedMD)), pagesResp.Pages[0].Bytes)
	}

	// 5. Query GET /api/docs/{id}/access
	accessReq := httptest.NewRequest(http.MethodGet, "/api/docs/"+docID+"/access", nil)
	accessRec := httptest.NewRecorder()
	router.ServeHTTP(accessRec, accessReq)

	if accessRec.Code != http.StatusOK {
		t.Fatalf("GET /api/docs/{id}/access failed: code %d, body %s", accessRec.Code, accessRec.Body.String())
	}

	var accessResp DocAccessResponse
	if err := json.Unmarshal(accessRec.Body.Bytes(), &accessResp); err != nil {
		t.Fatalf("failed to unmarshal DocAccessResponse: %v", err)
	}
	if accessResp.Access != "read" {
		t.Errorf("expected access 'read' for unauthenticated request, got %q", accessResp.Access)
	}
	if accessResp.Owner.ID == "" {
		t.Errorf("expected non-empty owner ID")
	}

	// Verify owner access when authenticated as owner
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub":  accessResp.Owner.ID,
		"name": "Alex",
	})
	tokenStr, _ := token.SignedString([]byte(cfg.JWTSecret))
	authAccessReq := httptest.NewRequest(http.MethodGet, "/api/docs/"+docID+"/access", nil)
	authAccessReq.Header.Set("Authorization", "Bearer "+tokenStr)
	authAccessRec := httptest.NewRecorder()
	router.ServeHTTP(authAccessRec, authAccessReq)
	if authAccessRec.Code != http.StatusOK {
		t.Fatalf("authenticated GET /api/docs/{id}/access failed: %d", authAccessRec.Code)
	}
	var authAccessResp DocAccessResponse
	_ = json.Unmarshal(authAccessRec.Body.Bytes(), &authAccessResp)
	if authAccessResp.Access != "owner" {
		t.Errorf("expected access 'owner' for document owner, got %q", authAccessResp.Access)
	}

	// 6. Test GET /api/documents/{id}?page=default compatibility
	compatReq := httptest.NewRequest(http.MethodGet, "/api/documents/"+docID+"?page=default", nil)
	compatRec := httptest.NewRecorder()
	router.ServeHTTP(compatRec, compatReq)

	if compatRec.Code != http.StatusOK {
		t.Fatalf("GET /api/documents/{id}?page=default failed: code %d, body %s", compatRec.Code, compatRec.Body.String())
	}
	var compatResp DocResponse
	if err := json.Unmarshal(compatRec.Body.Bytes(), &compatResp); err != nil {
		t.Fatalf("failed to unmarshal DocResponse from /api/documents: %v", err)
	}
	if compatResp.ID != docID || compatResp.Generation != 1 {
		t.Errorf("unexpected compat response: %+v", compatResp)
	}
}

func TestTrimBlocks(t *testing.T) {
	blocks := []Block{
		{ID: "1", Type: "paragraph", Markdown: "   "},
		{ID: "2", Type: "paragraph", Markdown: ""},
		{ID: "3", Type: "heading", Markdown: "# Title"},
		{ID: "4", Type: "paragraph", Markdown: "Content"},
		{ID: "5", Type: "paragraph", Markdown: ""},
		{ID: "6", Type: "paragraph", Markdown: "\n\t  "},
	}

	trimmed := TrimBlocks(blocks)
	if len(trimmed) != 2 {
		t.Fatalf("expected 2 blocks after trimming, got %d", len(trimmed))
	}
	if trimmed[0].ID != "3" || trimmed[1].ID != "4" {
		t.Errorf("unexpected blocks remaining: %+v", trimmed)
	}

	allBlank := []Block{
		{ID: "1", Type: "paragraph", Markdown: ""},
		{ID: "2", Type: "paragraph", Markdown: "   "},
	}
	if len(TrimBlocks(allBlank)) != 0 {
		t.Errorf("expected 0 blocks for all-blank input")
	}
}
