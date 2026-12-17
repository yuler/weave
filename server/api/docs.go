package api

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"weave/server/db"
)

type Document struct {
	ID        string  `json:"id"`
	Title     string  `json:"title"`
	Icon      string  `json:"icon"`
	Cover     string  `json:"cover"`
	ParentID  *string `json:"parentId"`
	SortOrder int     `json:"sortOrder"`
	OwnerID   string  `json:"ownerId"`
	OwnerName string  `json:"ownerName,omitempty"`
	CreatedAt string  `json:"createdAt"`
	UpdatedAt string  `json:"updatedAt"`
}

type CreateDocRequest struct {
	Title    string  `json:"title"`
	Icon     string  `json:"icon,omitempty"`
	Cover    string  `json:"cover,omitempty"`
	ParentID *string `json:"parentId,omitempty"`
}

type UpdateDocRequest struct {
	Title     *string `json:"title,omitempty"`
	Icon      *string `json:"icon,omitempty"`
	Cover     *string `json:"cover,omitempty"`
	ParentID  *string `json:"parentId,omitempty"`
	SortOrder *int    `json:"sortOrder,omitempty"`
}

type ReorderItem struct {
	ID        string  `json:"id"`
	ParentID  *string `json:"parentId"`
	SortOrder int     `json:"sortOrder"`
}

type ReorderDocRequest struct {
	Items []ReorderItem `json:"items"`
}

func GetDocumentsHandler(w http.ResponseWriter, r *http.Request) {
	rows, err := db.DB.Query(`
		SELECT d.id, d.title, COALESCE(d.icon, '📄'), COALESCE(d.cover, ''), d.parent_id, COALESCE(d.sort_order, 0),
		       d.owner_id, COALESCE(u.name, 'Unknown'), d.created_at, d.updated_at
		FROM documents d
		LEFT JOIN users u ON d.owner_id = u.id
		ORDER BY COALESCE(d.sort_order, 0) ASC, d.created_at ASC
	`)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	docs := []Document{}
	for rows.Next() {
		var d Document
		var parentID sql.NullString
		if err := rows.Scan(&d.ID, &d.Title, &d.Icon, &d.Cover, &parentID, &d.SortOrder, &d.OwnerID, &d.OwnerName, &d.CreatedAt, &d.UpdatedAt); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		if parentID.Valid {
			d.ParentID = &parentID.String
		}
		docs = append(docs, d)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(docs)
}

func CreateDocumentHandler(w http.ResponseWriter, r *http.Request) {
	u, ok := r.Context().Value(UserContextKey).(*User)
	ownerID := "alex@example.com"
	if ok && u != nil {
		ownerID = u.ID
	}

	var req CreateDocRequest
	_ = json.NewDecoder(r.Body).Decode(&req)

	title := strings.TrimSpace(req.Title)
	if title == "" {
		title = "未命名文档"
	}

	icon := strings.TrimSpace(req.Icon)
	if icon == "" {
		icon = "📄"
	}

	cover := strings.TrimSpace(req.Cover)

	var parentID *string
	if req.ParentID != nil && strings.TrimSpace(*req.ParentID) != "" {
		trimmedParent := strings.TrimSpace(*req.ParentID)
		parentID = &trimmedParent
	}

	// Calculate next sort_order among siblings
	var maxOrder sql.NullInt64
	var err error
	if parentID == nil {
		err = db.DB.QueryRow(`SELECT MAX(sort_order) FROM documents WHERE parent_id IS NULL`).Scan(&maxOrder)
	} else {
		err = db.DB.QueryRow(`SELECT MAX(sort_order) FROM documents WHERE parent_id = ?`, *parentID).Scan(&maxOrder)
	}
	sortOrder := 0
	if err == nil && maxOrder.Valid {
		sortOrder = int(maxOrder.Int64) + 1
	}

	docID := "doc-" + uuid.New().String()[:8]
	now := time.Now().Format("2006-01-02 15:04:05")

	_, err = db.DB.Exec(`
		INSERT INTO documents (id, title, icon, cover, parent_id, sort_order, owner_id, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, docID, title, icon, cover, parentID, sortOrder, ownerID, now, now)
	if err != nil {
		http.Error(w, "failed to create document: "+err.Error(), http.StatusInternalServerError)
		return
	}

	doc := Document{
		ID:        docID,
		Title:     title,
		Icon:      icon,
		Cover:     cover,
		ParentID:  parentID,
		SortOrder: sortOrder,
		OwnerID:   ownerID,
		CreatedAt: now,
		UpdatedAt: now,
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(doc)
}

func GetDocumentHandler(w http.ResponseWriter, r *http.Request) {
	if r.URL.Query().Get("page") != "" {
		GetDocDetailsHandler(w, r)
		return
	}

	id := chi.URLParam(r, "id")
	if id == "" {
		http.Error(w, "missing document id", http.StatusBadRequest)
		return
	}

	var d Document
	var parentID sql.NullString
	err := db.DB.QueryRow(`
		SELECT d.id, d.title, COALESCE(d.icon, '📄'), COALESCE(d.cover, ''), d.parent_id, COALESCE(d.sort_order, 0),
		       d.owner_id, COALESCE(u.name, 'Unknown'), d.created_at, d.updated_at
		FROM documents d
		LEFT JOIN users u ON d.owner_id = u.id
		WHERE d.id = ?
	`, id).Scan(&d.ID, &d.Title, &d.Icon, &d.Cover, &parentID, &d.SortOrder, &d.OwnerID, &d.OwnerName, &d.CreatedAt, &d.UpdatedAt)

	if err == sql.ErrNoRows {
		http.Error(w, "document not found", http.StatusNotFound)
		return
	} else if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	if parentID.Valid {
		d.ParentID = &parentID.String
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(d)
}

func UpdateDocumentHandler(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		http.Error(w, "missing document id", http.StatusBadRequest)
		return
	}

	var req UpdateDocRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	// Fetch existing document
	var existing Document
	var existingParent sql.NullString
	err := db.DB.QueryRow(`
		SELECT id, title, COALESCE(icon, '📄'), COALESCE(cover, ''), parent_id, COALESCE(sort_order, 0)
		FROM documents WHERE id = ?
	`, id).Scan(&existing.ID, &existing.Title, &existing.Icon, &existing.Cover, &existingParent, &existing.SortOrder)
	if err == sql.ErrNoRows {
		http.Error(w, "document not found", http.StatusNotFound)
		return
	} else if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if existingParent.Valid {
		existing.ParentID = &existingParent.String
	}

	title := existing.Title
	if req.Title != nil {
		trimmed := strings.TrimSpace(*req.Title)
		if trimmed != "" {
			title = trimmed
		}
	}

	icon := existing.Icon
	if req.Icon != nil {
		trimmedIcon := strings.TrimSpace(*req.Icon)
		if trimmedIcon != "" {
			icon = trimmedIcon
		}
	}

	cover := existing.Cover
	if req.Cover != nil {
		cover = strings.TrimSpace(*req.Cover)
	}

	parentID := existing.ParentID
	if req.ParentID != nil {
		if strings.TrimSpace(*req.ParentID) == "" {
			parentID = nil
		} else {
			trimmedParent := strings.TrimSpace(*req.ParentID)
			parentID = &trimmedParent
		}
	}

	sortOrder := existing.SortOrder
	if req.SortOrder != nil {
		sortOrder = *req.SortOrder
	}

	now := time.Now().Format("2006-01-02 15:04:05")
	_, err = db.DB.Exec(`
		UPDATE documents
		SET title = ?, icon = ?, cover = ?, parent_id = ?, sort_order = ?, updated_at = ?
		WHERE id = ?
	`, title, icon, cover, parentID, sortOrder, now, id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"id":        id,
		"title":     title,
		"icon":      icon,
		"cover":     cover,
		"parentId":  parentID,
		"sortOrder": sortOrder,
		"updatedAt": now,
	})
}

func ReorderDocumentsHandler(w http.ResponseWriter, r *http.Request) {
	var req ReorderDocRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	tx, err := db.DB.Begin()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer tx.Rollback()

	stmt, err := tx.Prepare(`UPDATE documents SET parent_id = ?, sort_order = ?, updated_at = ? WHERE id = ?`)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer stmt.Close()

	now := time.Now().Format("2006-01-02 15:04:05")
	for _, item := range req.Items {
		var pid *string
		if item.ParentID != nil && strings.TrimSpace(*item.ParentID) != "" {
			trimmed := strings.TrimSpace(*item.ParentID)
			pid = &trimmed
		}
		if _, err := stmt.Exec(pid, item.SortOrder, now, item.ID); err != nil {
			http.Error(w, "failed to reorder document: "+err.Error(), http.StatusInternalServerError)
			return
		}
	}

	if err := tx.Commit(); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"status":"ok"}`))
}

func DeleteDocumentHandler(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		http.Error(w, "missing document id", http.StatusBadRequest)
		return
	}

	_, err := db.DB.Exec("DELETE FROM documents WHERE id = ?", id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

// GetDocDetailsHandler serves GET /api/docs/{id}?page=default matching allsum.io
func GetDocDetailsHandler(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		http.Error(w, "missing document id", http.StatusBadRequest)
		return
	}

	page := r.URL.Query().Get("page")
	if page == "" {
		page = "default"
	}

	var title string
	err := db.DB.QueryRow(`SELECT title FROM documents WHERE id = ?`, id).Scan(&title)
	if err == sql.ErrNoRows {
		http.Error(w, "document not found", http.StatusNotFound)
		return
	} else if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	gen, md, blocks, err := LoadDocPageBlocks(id, page, title)
	if err != nil {
		http.Error(w, "failed to load blocks: "+err.Error(), http.StatusInternalServerError)
		return
	}

	resp := DocResponse{
		ID:         id,
		Title:      title,
		Generation: gen,
		Markdown:   md,
		Blocks:     blocks,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// UpdateDocDetailsRequest payload for updating doc blocks or title
type UpdateDocDetailsRequest struct {
	Title    *string  `json:"title,omitempty"`
	Markdown *string  `json:"markdown,omitempty"`
	Blocks   *[]Block `json:"blocks,omitempty"`
}

// UpdateDocDetailsHandler handles PUT /api/docs/{id} or PATCH /api/docs/{id}
func UpdateDocDetailsHandler(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		http.Error(w, "missing document id", http.StatusBadRequest)
		return
	}

	page := r.URL.Query().Get("page")
	if page == "" {
		page = "default"
	}

	var currentTitle string
	err := db.DB.QueryRow(`SELECT title FROM documents WHERE id = ?`, id).Scan(&currentTitle)
	if err == sql.ErrNoRows {
		http.Error(w, "document not found", http.StatusNotFound)
		return
	} else if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	var req UpdateDocDetailsRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body", http.StatusBadRequest)
		return
	}

	now := time.Now().Format("2006-01-02 15:04:05")
	if req.Title != nil {
		trimmed := strings.TrimSpace(*req.Title)
		if trimmed != "" {
			currentTitle = trimmed
			_, _ = db.DB.Exec(`UPDATE documents SET title = ?, updated_at = ? WHERE id = ?`, currentTitle, now, id)
		}
	}

	var curGen int
	_ = db.DB.QueryRow(`SELECT generation FROM doc_pages WHERE doc_id = ? AND id = ?`, id, page).Scan(&curGen)

	var blocks []Block
	var markdown string
	newGen := curGen + 1

	if req.Blocks != nil && len(*req.Blocks) > 0 {
		blocks = TrimBlocks(*req.Blocks)
		if req.Markdown != nil && *req.Markdown != "" {
			markdown = strings.TrimSpace(*req.Markdown)
		} else {
			markdown = BlocksToMarkdown(blocks)
		}
	} else if req.Markdown != nil {
		markdown = strings.TrimSpace(*req.Markdown)
		blocks = TrimBlocks(ParseMarkdownToBlocks(markdown))
	} else {
		// No content change, keep existing blocks
		_, md, b, _ := LoadDocPageBlocks(id, page, currentTitle)
		markdown = strings.TrimSpace(md)
		blocks = TrimBlocks(b)
		newGen = curGen
	}

	if err := SaveDocPageBlocks(id, page, currentTitle, newGen, markdown, blocks); err != nil {
		http.Error(w, "failed to save blocks: "+err.Error(), http.StatusInternalServerError)
		return
	}

	resp := DocResponse{
		ID:         id,
		Title:      currentTitle,
		Generation: newGen,
		Markdown:   markdown,
		Blocks:     blocks,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// GetDocPagesHandler serves GET /api/docs/{id}/pages matching allsum.io
func GetDocPagesHandler(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		http.Error(w, "missing document id", http.StatusBadRequest)
		return
	}

	var title string
	err := db.DB.QueryRow(`SELECT title FROM documents WHERE id = ?`, id).Scan(&title)
	if err == sql.ErrNoRows {
		http.Error(w, "document not found", http.StatusNotFound)
		return
	} else if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	// Ensure default page is loaded/initialized
	_, _, _, _ = LoadDocPageBlocks(id, "default", title)

	rows, err := db.DB.Query(`
		SELECT id, title, markdown, updated_at
		FROM doc_pages
		WHERE doc_id = ?
		ORDER BY id ASC
	`, id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	pages := []PageSummary{}
	idx := 0
	for rows.Next() {
		var pID, pTitle, md, updatedStr string
		if err := rows.Scan(&pID, &pTitle, &md, &updatedStr); err == nil {
			var updatedMs int64
			if t, err := time.Parse("2006-01-02 15:04:05", updatedStr); err == nil {
				updatedMs = t.UnixMilli()
			} else {
				updatedMs = time.Now().UnixMilli()
			}
			pages = append(pages, PageSummary{
				Bytes:     len([]byte(md)),
				ID:        pID,
				Index:     idx,
				Title:     pTitle,
				UpdatedAt: updatedMs,
			})
			idx++
		}
	}

	var rev int
	_ = db.DB.QueryRow(`SELECT generation FROM doc_pages WHERE doc_id = ? AND id = 'default'`, id).Scan(&rev)

	resp := PagesResponse{
		Pages: pages,
		Rev:   rev,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// GetDocAccessHandler serves GET /api/docs/{id}/access matching allsum.io
func GetDocAccessHandler(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		http.Error(w, "missing document id", http.StatusBadRequest)
		return
	}

	var ownerID, ownerName, ownerAvatar string
	err := db.DB.QueryRow(`
		SELECT d.owner_id, COALESCE(u.name, 'Unknown'), COALESCE(u.avatar, '')
		FROM documents d
		LEFT JOIN users u ON d.owner_id = u.id
		WHERE d.id = ?
	`, id).Scan(&ownerID, &ownerName, &ownerAvatar)
	if err == sql.ErrNoRows {
		http.Error(w, "document not found", http.StatusNotFound)
		return
	} else if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	access := "read"
	if u, ok := r.Context().Value(UserContextKey).(*User); ok && u != nil {
		if u.ID == ownerID {
			access = "owner"
		} else {
			access = "write"
		}
	}

	resp := DocAccessResponse{
		Access: access,
		Owner: UserSummary{
			ID:        ownerID,
			Name:      ownerName,
			AvatarURL: ownerAvatar,
		},
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

