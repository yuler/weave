package api

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"weave/server/config"
)

// Minimal 1x1 valid PNG image bytes
var samplePNG = []byte{
	0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
	0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
	0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
	0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
	0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
	0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
}

// Minimal valid JPEG image bytes
var sampleJPEG = []byte{
	0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
	0x01, 0x01, 0x00, 0x60, 0x00, 0x60, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
	0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
	0x09, 0x08, 0x0a, 0x0c, 0x14, 0x0d, 0x0c, 0x0b, 0x0b, 0x0c, 0x19, 0x12,
	0x13, 0x0f, 0x14, 0x1d, 0x1a, 0x1f, 0x1e, 0x1d, 0x1a, 0x1c, 0x1c, 0x20,
	0x24, 0x2e, 0x27, 0x20, 0x22, 0x2c, 0x23, 0x1c, 0x1c, 0x28, 0x37, 0x29,
	0x2c, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1f, 0x27, 0x39, 0x3d, 0x38, 0x32,
	0x3c, 0x2e, 0x33, 0x34, 0x32, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
	0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x1f, 0x00, 0x00,
	0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00,
	0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
	0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xbf, 0x80,
	0xff, 0xd9,
}

func createMultipartRequest(t *testing.T, fieldName, fileName string, content []byte) (*http.Request, string) {
	t.Helper()
	body := &bytes.Buffer{}
	writer := multipart.NewWriter(body)
	part, err := writer.CreateFormFile(fieldName, fileName)
	if err != nil {
		t.Fatalf("failed to create form file: %v", err)
	}
	if _, err := io.Copy(part, bytes.NewReader(content)); err != nil {
		t.Fatalf("failed to write content: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("failed to close writer: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/api/upload", body)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	return req, writer.FormDataContentType()
}

func TestUploadHandler_Success(t *testing.T) {
	tempDir := t.TempDir()
	cfg := &config.Config{
		UploadDir: tempDir,
	}

	router := NewRouter(cfg)

	// 1. Upload PNG
	req, _ := createMultipartRequest(t, "file", "test.png", samplePNG)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp UploadResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}

	if !strings.HasPrefix(resp.URL, "/api/uploads/") || !strings.HasSuffix(resp.URL, ".png") {
		t.Errorf("unexpected URL format: %s", resp.URL)
	}
	if resp.Size != int64(len(samplePNG)) {
		t.Errorf("expected size %d, got %d", len(samplePNG), resp.Size)
	}

	// Verify file saved on disk
	savedPath := filepath.Join(tempDir, resp.Filename)
	data, err := os.ReadFile(savedPath)
	if err != nil {
		t.Fatalf("saved file cannot be read: %v", err)
	}
	if !bytes.Equal(data, samplePNG) {
		t.Errorf("saved file content does not match original")
	}

	// 2. Serve static uploaded file via router
	getReq := httptest.NewRequest(http.MethodGet, resp.URL, nil)
	getRec := httptest.NewRecorder()
	router.ServeHTTP(getRec, getReq)

	if getRec.Code != http.StatusOK {
		t.Fatalf("expected status 200 on GET, got %d", getRec.Code)
	}
	if getRec.Header().Get("Cache-Control") == "" {
		t.Errorf("expected Cache-Control header to be set")
	}
	if !bytes.Equal(getRec.Body.Bytes(), samplePNG) {
		t.Errorf("served content does not match uploaded PNG")
	}
}

func TestUploadHandler_JPEG(t *testing.T) {
	tempDir := t.TempDir()
	cfg := &config.Config{
		UploadDir: tempDir,
	}
	router := NewRouter(cfg)

	req, _ := createMultipartRequest(t, "file", "photo.jpeg", sampleJPEG)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp UploadResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	if !strings.HasSuffix(resp.Filename, ".jpeg") && !strings.HasSuffix(resp.Filename, ".jpg") {
		t.Errorf("expected jpeg/jpg extension, got %s", resp.Filename)
	}
}

func TestUploadHandler_InvalidType(t *testing.T) {
	tempDir := t.TempDir()
	cfg := &config.Config{
		UploadDir: tempDir,
	}
	router := NewRouter(cfg)

	req, _ := createMultipartRequest(t, "file", "document.txt", []byte("hello world this is plain text"))
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected status 400 for text file, got %d", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "仅支持") {
		t.Errorf("expected error message to contain format restriction, got: %s", rec.Body.String())
	}
}

func TestUploadHandler_ExceedsLimit(t *testing.T) {
	tempDir := t.TempDir()
	cfg := &config.Config{
		UploadDir: tempDir,
	}
	router := NewRouter(cfg)

	// Create oversized payload: 5MB + 10KB
	oversized := make([]byte, 5*1024*1024+10*1024)
	copy(oversized, samplePNG) // start with PNG header so MIME sniff would pass

	req, _ := createMultipartRequest(t, "file", "huge.png", oversized)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected status 400 for oversized file, got %d", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "5MB") {
		t.Errorf("expected error message to mention 5MB, got: %s", rec.Body.String())
	}
}

func TestServeUploadHandler_NotFoundAndTraversal(t *testing.T) {
	tempDir := t.TempDir()
	cfg := &config.Config{
		UploadDir: tempDir,
	}
	router := NewRouter(cfg)

	// Non-existent file
	req := httptest.NewRequest(http.MethodGet, "/api/uploads/non-existent.png", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Errorf("expected 404, got %d", rec.Code)
	}

	// Path traversal attempt
	req = httptest.NewRequest(http.MethodGet, "/api/uploads/../../etc/passwd", nil)
	rec = httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Errorf("expected 404 for traversal attempt, got %d", rec.Code)
	}
}
