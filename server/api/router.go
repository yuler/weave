package api

import (
	"net/http"
	"os"
	"path/filepath"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"weave/server/collab"
	"weave/server/config"
)

func NewRouter(cfg *config.Config) http.Handler {
	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	// Setup CORS
	r.Use(cors.Handler(cors.Options{
		AllowOriginFunc: func(r *http.Request, origin string) bool {
			return true
		},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.Use(AuthMiddleware(cfg))

	r.Get("/healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})

	r.Get("/api/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok"}`))
	})

	r.Get("/design.md", func(w http.ResponseWriter, r *http.Request) {
		candidates := []string{"./DESIGN.md", "../DESIGN.md", "../../DESIGN.md", "DESIGN.md"}
		for _, c := range candidates {
			if data, err := os.ReadFile(c); err == nil {
				w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
				w.Write(data)
				return
			}
		}
		http.NotFound(w, r)
	})

	// API routes
	r.Route("/api", func(r chi.Router) {
		r.Route("/auth", func(r chi.Router) {
			r.Get("/config", GetAuthConfigHandler(cfg))
			r.Get("/users", GetUsersHandler(cfg))
			r.Post("/login", LoginHandler(cfg))
			r.Post("/request-code", RequestEmailCodeHandler(cfg))
			r.Post("/verify-code", VerifyEmailCodeHandler(cfg))
			r.Post("/email/request-code", RequestEmailCodeHandler(cfg))
			r.Post("/email/verify-code", VerifyEmailCodeHandler(cfg))
			r.Post("/sso/callback", SSOCallbackHandler(cfg))
			r.Get("/me", GetMeHandler)
			r.Put("/guest/name", UpdateGuestNameHandler(cfg))
		})

		r.Route("/documents", func(r chi.Router) {
			r.Get("/", GetDocumentsHandler)
			r.Post("/", CreateDocumentHandler)
			r.Post("/reorder", ReorderDocumentsHandler)
			r.Get("/{id}", GetDocumentHandler)
			r.Put("/{id}", UpdateDocumentHandler)
			r.Delete("/{id}", DeleteDocumentHandler)
			r.Get("/{id}/pages", GetDocPagesHandler)
			r.Get("/{id}/access", GetDocAccessHandler)
		})

		r.Route("/docs", func(r chi.Router) {
			r.Get("/", GetDocumentsHandler)
			r.Post("/", CreateDocumentHandler)
			r.Get("/{id}", GetDocDetailsHandler)
			r.Put("/{id}", UpdateDocDetailsHandler)
			r.Patch("/{id}", UpdateDocDetailsHandler)
			r.Delete("/{id}", DeleteDocumentHandler)
			r.Get("/{id}/pages", GetDocPagesHandler)
			r.Get("/{id}/access", GetDocAccessHandler)
		})

		r.Post("/upload", UploadHandler(cfg))
		r.Get("/uploads/{filename}", ServeUploadHandler(cfg))
	})

	// Direct uploads access fallback
	r.Get("/uploads/{filename}", ServeUploadHandler(cfg))

	// WebSocket collaboration route
	r.Get("/ws/docs/{id}", collab.ServeDocWS)

	// Static file serving for React SPA with fallback to index.html
	distPaths := []string{"./web_dist", "../web/dist", "./dist"}
	var staticDir string
	for _, p := range distPaths {
		if fi, err := os.Stat(p); err == nil && fi.IsDir() {
			staticDir = p
			break
		}
	}

	if staticDir != "" {
		fs := http.FileServer(http.Dir(staticDir))
		r.HandleFunc("/*", func(w http.ResponseWriter, r *http.Request) {
			requestedPath := filepath.Join(staticDir, filepath.Clean(r.URL.Path))
			if fi, err := os.Stat(requestedPath); os.IsNotExist(err) || fi.IsDir() {
				http.ServeFile(w, r, filepath.Join(staticDir, "index.html"))
				return
			}
			fs.ServeHTTP(w, r)
		})
	}

	return r
}
