package api

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"weave/server/config"
)

// 5MB max upload size limit
const MaxUploadSize = 5 * 1024 * 1024

type UploadResponse struct {
	URL      string `json:"url"`
	Filename string `json:"filename"`
	Size     int64  `json:"size"`
}

func UploadHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Limit the request body size to 5MB + 1KB buffer for multipart headers
		r.Body = http.MaxBytesReader(w, r.Body, MaxUploadSize+1024)

		if err := r.ParseMultipartForm(MaxUploadSize); err != nil {
			var maxBytesErr *http.MaxBytesError
			if errors.As(err, &maxBytesErr) {
				http.Error(w, "图片大小不能超过 5MB", http.StatusBadRequest)
				return
			}
			http.Error(w, "解析上传表单失败: "+err.Error(), http.StatusBadRequest)
			return
		}

		file, header, err := r.FormFile("file")
		if err != nil {
			http.Error(w, "未找到上传文件 (field: file)", http.StatusBadRequest)
			return
		}
		defer file.Close()

		if header.Size > MaxUploadSize {
			http.Error(w, "图片大小不能超过 5MB", http.StatusBadRequest)
			return
		}

		// Read the first 512 bytes to sniff content type
		headerBytes := make([]byte, 512)
		n, err := file.Read(headerBytes)
		if err != nil && err != io.EOF {
			http.Error(w, "读取文件内容失败", http.StatusInternalServerError)
			return
		}

		contentType := http.DetectContentType(headerBytes[:n])
		var ext string
		switch contentType {
		case "image/jpeg":
			ext = ".jpg"
			if strings.HasSuffix(strings.ToLower(header.Filename), ".jpeg") {
				ext = ".jpeg"
			}
		case "image/png":
			ext = ".png"
		case "image/gif":
			ext = ".gif"
		case "image/webp":
			ext = ".webp"
		default:
			http.Error(w, "仅支持 JPG, PNG, GIF, WebP 格式的图片", http.StatusBadRequest)
			return
		}

		// Reset read offset to beginning
		if _, err := file.Seek(0, io.SeekStart); err != nil {
			http.Error(w, "重置文件读取指针失败", http.StatusInternalServerError)
			return
		}

		// Ensure upload directory exists
		if err := os.MkdirAll(cfg.UploadDir, 0755); err != nil {
			http.Error(w, "创建上传目录失败", http.StatusInternalServerError)
			return
		}

		filename := fmt.Sprintf("%s%s", uuid.New().String(), ext)
		dstPath := filepath.Join(cfg.UploadDir, filename)

		dst, err := os.Create(dstPath)
		if err != nil {
			http.Error(w, "保存文件失败: "+err.Error(), http.StatusInternalServerError)
			return
		}
		defer dst.Close()

		written, err := io.Copy(dst, file)
		if err != nil {
			_ = os.Remove(dstPath)
			http.Error(w, "写入文件失败: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(UploadResponse{
			URL:      "/api/uploads/" + filename,
			Filename: filename,
			Size:     written,
		})
	}
}

func ServeUploadHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		filename := chi.URLParam(r, "filename")
		cleanName := filepath.Base(filename)
		if cleanName != filename || strings.Contains(filename, "..") || filename == "" {
			http.NotFound(w, r)
			return
		}

		filePath := filepath.Join(cfg.UploadDir, cleanName)
		if fi, err := os.Stat(filePath); os.IsNotExist(err) || fi.IsDir() {
			http.NotFound(w, r)
			return
		}

		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		http.ServeFile(w, r, filePath)
	}
}
