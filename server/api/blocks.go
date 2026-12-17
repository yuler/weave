package api

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"hash/fnv"
	"strings"
	"time"

	"weave/server/db"
)

// Block represents an individual content block matching allsum.io
type Block struct {
	ID       string `json:"id"`
	Type     string `json:"type"`
	Markdown string `json:"markdown"`
	Hash     string `json:"hash"`
}

// DocResponse represents the document payload matching allsum.io GET /api/docs/:id?page=default
type DocResponse struct {
	ID         string  `json:"id"`
	Title      string  `json:"title"`
	Generation int     `json:"generation"`
	Markdown   string  `json:"markdown"`
	Blocks     []Block `json:"blocks"`
}

// PageSummary represents a page item for GET /api/docs/:id/pages
type PageSummary struct {
	ID        string `json:"id"`
	Index     int    `json:"index"`
	Title     string `json:"title"`
	Bytes     int    `json:"bytes"`
	UpdatedAt int64  `json:"updatedAt"` // millisecond timestamp
}

// PagesResponse represents the response for GET /api/docs/:id/pages
type PagesResponse struct {
	Pages []PageSummary `json:"pages"`
	Rev   int           `json:"rev"`
}

// DocAccessResponse represents the response for GET /api/docs/:id/access
type DocAccessResponse struct {
	Access string      `json:"access"`
	Owner  UserSummary `json:"owner"`
}

// UserSummary represents owner info
type UserSummary struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	AvatarURL string `json:"avatarUrl"`
}

// FNV1aHash32 returns the 8-char lowercase hex representation of FNV-1a 32-bit hash.
func FNV1aHash32(s string) string {
	h := fnv.New32a()
	h.Write([]byte(s))
	return fmt.Sprintf("%08x", h.Sum32())
}

// GenerateBlockID returns a 12-char random hex string matching allsum.io block IDs.
func GenerateBlockID() string {
	b := make([]byte, 6)
	if _, err := rand.Read(b); err != nil {
		return fmt.Sprintf("%012x", time.Now().UnixNano()%0xffffffffffff)
	}
	return hex.EncodeToString(b)
}

// DetectBlockType inspects markdown and infers the block type matching allsum.io.
func DetectBlockType(md string) string {
	s := strings.TrimSpace(md)
	if strings.HasPrefix(s, "#") {
		return "heading"
	}
	if strings.HasPrefix(s, ">") {
		return "callout"
	}
	if strings.HasPrefix(s, "<details") {
		return "details"
	}
	if strings.HasPrefix(s, "<svg") {
		return "svgBlock"
	}
	if strings.HasPrefix(s, "```") || strings.HasPrefix(s, "~~~") {
		return "codeBlock"
	}
	if strings.HasPrefix(s, "$$") && strings.HasSuffix(s, "$$") {
		return "blockMath"
	}
	if strings.HasPrefix(s, "|") && (strings.Contains(s, "---") || strings.Contains(s, "|")) {
		return "table"
	}
	if strings.HasPrefix(s, "![") && strings.HasSuffix(s, ")") {
		return "image"
	}
	if s == "---" || s == "***" || s == "___" {
		return "horizontalRule"
	}
	return "paragraph"
}

func isSpecialBlockStart(line string) bool {
	s := strings.TrimSpace(line)
	if strings.HasPrefix(s, "#") || strings.HasPrefix(s, "```") || strings.HasPrefix(s, "~~~") ||
		strings.HasPrefix(s, "$$") || strings.HasPrefix(s, "<details") || strings.HasPrefix(s, "<svg") ||
		strings.HasPrefix(s, ">") || s == "---" || s == "***" || s == "___" {
		return true
	}
	if strings.HasPrefix(s, "|") && strings.Contains(s[1:], "|") {
		return true
	}
	if strings.HasPrefix(s, "![") && strings.HasSuffix(s, ")") {
		return true
	}
	return false
}

// ParseMarkdownToBlocks decomposes a full markdown document into structured blocks.
func ParseMarkdownToBlocks(md string) []Block {
	lines := strings.Split(md, "\n")
	var blocks []Block
	i := 0
	n := len(lines)

	for i < n {
		line := lines[i]

		// 1. Code block fence
		if strings.HasPrefix(line, "```") || strings.HasPrefix(line, "~~~") {
			fence := line[:3]
			var blockLines []string
			blockLines = append(blockLines, line)
			i++
			for i < n {
				blockLines = append(blockLines, lines[i])
				if strings.HasPrefix(lines[i], fence) {
					i++
					break
				}
				i++
			}
			content := strings.Join(blockLines, "\n")
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "codeBlock",
				Markdown: content,
				Hash:     FNV1aHash32(content),
			})
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 2. Block math ($$)
		if strings.HasPrefix(line, "$$") {
			var blockLines []string
			blockLines = append(blockLines, line)
			i++
			for i < n {
				blockLines = append(blockLines, lines[i])
				if strings.HasPrefix(lines[i], "$$") {
					i++
					break
				}
				i++
			}
			content := strings.Join(blockLines, "\n")
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "blockMath",
				Markdown: content,
				Hash:     FNV1aHash32(content),
			})
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 3. Details (<details ... </details>)
		if strings.HasPrefix(line, "<details") {
			var blockLines []string
			blockLines = append(blockLines, line)
			i++
			for i < n {
				blockLines = append(blockLines, lines[i])
				if strings.Contains(lines[i], "</details>") {
					i++
					break
				}
				i++
			}
			content := strings.Join(blockLines, "\n")
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "details",
				Markdown: content,
				Hash:     FNV1aHash32(content),
			})
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 4. Svg block (<svg ... </svg>)
		if strings.HasPrefix(line, "<svg") {
			var blockLines []string
			blockLines = append(blockLines, line)
			i++
			for i < n {
				blockLines = append(blockLines, lines[i])
				if strings.Contains(lines[i], "</svg>") {
					i++
					break
				}
				i++
			}
			content := strings.Join(blockLines, "\n")
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "svgBlock",
				Markdown: content,
				Hash:     FNV1aHash32(content),
			})
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 5. Callout (> ...)
		if strings.HasPrefix(line, ">") {
			var blockLines []string
			for i < n && strings.HasPrefix(lines[i], ">") {
				blockLines = append(blockLines, lines[i])
				i++
			}
			content := strings.Join(blockLines, "\n")
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "callout",
				Markdown: content,
				Hash:     FNV1aHash32(content),
			})
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 6. Table (| ...)
		if strings.HasPrefix(line, "|") && strings.Contains(line[1:], "|") {
			var blockLines []string
			for i < n && strings.HasPrefix(lines[i], "|") {
				blockLines = append(blockLines, lines[i])
				i++
			}
			content := strings.Join(blockLines, "\n")
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "table",
				Markdown: content,
				Hash:     FNV1aHash32(content),
			})
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 7. Horizontal rule
		if line == "---" || line == "***" || line == "___" {
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "horizontalRule",
				Markdown: line,
				Hash:     FNV1aHash32(line),
			})
			i++
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 8. Heading
		if strings.HasPrefix(line, "#") {
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "heading",
				Markdown: line,
				Hash:     FNV1aHash32(line),
			})
			i++
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 9. Standalone image
		if strings.HasPrefix(line, "![") && strings.HasSuffix(line, ")") {
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "image",
				Markdown: line,
				Hash:     FNV1aHash32(line),
			})
			i++
			if i < n && lines[i] == "" {
				i++
			}
			continue
		}

		// 10. Empty paragraph
		if line == "" {
			blocks = append(blocks, Block{
				ID:       GenerateBlockID(),
				Type:     "paragraph",
				Markdown: "",
				Hash:     FNV1aHash32(""),
			})
			i++
			continue
		}

		// 11. Normal paragraph (gather until blank line or special block)
		var blockLines []string
		for i < n && lines[i] != "" && !isSpecialBlockStart(lines[i]) {
			blockLines = append(blockLines, lines[i])
			i++
		}
		content := strings.Join(blockLines, "\n")
		blocks = append(blocks, Block{
			ID:       GenerateBlockID(),
			Type:     "paragraph",
			Markdown: content,
			Hash:     FNV1aHash32(content),
		})
		if i < n && lines[i] == "" {
			i++
		}
	}

	return blocks
}

// TrimBlocks removes leading and trailing empty blocks from a slice of Block.
func TrimBlocks(blocks []Block) []Block {
	for len(blocks) > 0 && strings.TrimSpace(blocks[0].Markdown) == "" {
		blocks = blocks[1:]
	}
	for len(blocks) > 0 && strings.TrimSpace(blocks[len(blocks)-1].Markdown) == "" {
		blocks = blocks[:len(blocks)-1]
	}
	return blocks
}

// BlocksToMarkdown reconstructs the full markdown from block items by joining with double newlines.
func BlocksToMarkdown(blocks []Block) string {
	parts := make([]string, len(blocks))
	for i, b := range blocks {
		parts[i] = b.Markdown
	}
	return strings.Join(parts, "\n\n")
}

// LoadDocPageBlocks fetches or auto-initializes structured blocks for a document page.
func LoadDocPageBlocks(docID, pageID string, docTitle string) (int, string, []Block, error) {
	if pageID == "" {
		pageID = "default"
	}

	var generation int
	var markdown string
	err := db.DB.QueryRow(`
		SELECT generation, markdown FROM doc_pages WHERE doc_id = ? AND id = ?
	`, docID, pageID).Scan(&generation, &markdown)

	if err == nil {
		// Page exists in doc_pages, load blocks from doc_blocks
		rows, err := db.DB.Query(`
			SELECT id, type, markdown, hash
			FROM doc_blocks
			WHERE doc_id = ? AND page_id = ?
			ORDER BY block_order ASC
		`, docID, pageID)
		if err == nil {
			defer rows.Close()
			var blocks []Block
			for rows.Next() {
				var b Block
				if err := rows.Scan(&b.ID, &b.Type, &b.Markdown, &b.Hash); err == nil {
					blocks = append(blocks, b)
				}
			}
			if len(blocks) > 0 {
				return generation, markdown, blocks, nil
			}
		}
	}

	// If page or blocks do not exist yet, initialize default blocks
	defaultMarkdown := fmt.Sprintf("# %s", docTitle)
	blocks := TrimBlocks(ParseMarkdownToBlocks(defaultMarkdown))
	generation = 0
	markdown = defaultMarkdown

	// Save to DB
	if err := SaveDocPageBlocks(docID, pageID, docTitle, generation, markdown, blocks); err != nil {
		// Log but return in-memory blocks
		return generation, markdown, blocks, nil
	}

	return generation, markdown, blocks, nil
}

// SaveDocPageBlocks saves blocks and page markdown atomically.
func SaveDocPageBlocks(docID, pageID, title string, generation int, markdown string, blocks []Block) error {
	blocks = TrimBlocks(blocks)
	markdown = strings.TrimSpace(markdown)

	if pageID == "" {
		pageID = "default"
	}

	tx, err := db.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	now := time.Now().Format("2006-01-02 15:04:05")

	// 1. Upsert doc_pages
	_, err = tx.Exec(`
		INSERT INTO doc_pages (id, doc_id, title, generation, markdown, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(doc_id, id) DO UPDATE SET
			title = excluded.title,
			generation = excluded.generation,
			markdown = excluded.markdown,
			updated_at = excluded.updated_at
	`, pageID, docID, title, generation, markdown, now, now)
	if err != nil {
		return fmt.Errorf("failed to upsert doc_pages: %w", err)
	}

	// 2. Clear old blocks for this page
	_, err = tx.Exec(`DELETE FROM doc_blocks WHERE doc_id = ? AND page_id = ?`, docID, pageID)
	if err != nil {
		return fmt.Errorf("failed to clear doc_blocks: %w", err)
	}

	// 3. Insert blocks
	stmt, err := tx.Prepare(`
		INSERT INTO doc_blocks (id, doc_id, page_id, block_order, type, markdown, hash, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`)
	if err != nil {
		return fmt.Errorf("failed to prepare doc_blocks stmt: %w", err)
	}
	defer stmt.Close()

	for idx, b := range blocks {
		blockID := b.ID
		if strings.TrimSpace(blockID) == "" {
			blockID = GenerateBlockID()
		}
		blockType := b.Type
		if strings.TrimSpace(blockType) == "" {
			blockType = DetectBlockType(b.Markdown)
		}
		blockHash := b.Hash
		if strings.TrimSpace(blockHash) == "" {
			blockHash = FNV1aHash32(b.Markdown)
		}

		_, err = stmt.Exec(blockID, docID, pageID, idx, blockType, b.Markdown, blockHash, now, now)
		if err != nil {
			return fmt.Errorf("failed to insert doc_block %d: %w", idx, err)
		}
	}

	// 4. Update parent document updated_at
	_, _ = tx.Exec(`UPDATE documents SET updated_at = ? WHERE id = ?`, now, docID)

	return tx.Commit()
}
