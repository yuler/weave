package api

import (
	"bytes"
	"context"
	cryptorand "crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"crypto/tls"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"math/big"
	"math/rand"
	"net/http"
	"net/smtp"
	"net/url"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"weave/server/config"
	"weave/server/db"
)

type User struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Avatar    string `json:"avatar"`
	Color     string `json:"color"`
	CreatedAt string `json:"createdAt"`
}

type LoginRequest struct {
	UserID string `json:"userId"`
	Name   string `json:"name"`
}

type AuthResponse struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

type AuthConfigResponse struct {
	SSOEnabled          bool     `json:"ssoEnabled"`
	TimewayWebURL       string   `json:"timewayWebUrl,omitempty"`
	AllowedEmailDomains []string `json:"allowedEmailDomains"`
	IsDevelopment       bool     `json:"isDevelopment"`
}

func GetAuthConfigHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		webURL := ""
		if cfg.SSOEnabled() {
			webURL = cfg.TimewayWebURL
			host := r.Host
			if colonIdx := strings.Index(host, ":"); colonIdx != -1 {
				host = host[:colonIdx]
			}
			if host != "localhost" && host != "127.0.0.1" && host != "" {
				webURL = strings.Replace(webURL, "localhost", host, 1)
				webURL = strings.Replace(webURL, "127.0.0.1", host, 1)
			}
		}

		domains := cfg.AllowedEmailDomains
		if domains == nil {
			domains = []string{}
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(AuthConfigResponse{
			SSOEnabled:          cfg.SSOEnabled(),
			TimewayWebURL:       webURL,
			AllowedEmailDomains: domains,
			IsDevelopment:       cfg.IsDevelopment(),
		})
	}
}

type contextKey string

const UserContextKey contextKey = "currentUser"

var avatarColors = []string{
	"#6366f1", // Indigo
	"#10b981", // Emerald
	"#f59e0b", // Amber
	"#ec4899", // Pink
	"#3b82f6", // Blue
	"#8b5cf6", // Purple
	"#14b8a6", // Teal
	"#f97316", // Orange
}

// resolveTimewayAvatarURL ensures relative avatar URLs from Timeway have the timeway domain prefix added.
func resolveTimewayAvatarURL(rawAvatarURL string, cfg *config.Config, reqHost string) string {
	rawAvatarURL = strings.TrimSpace(rawAvatarURL)
	if rawAvatarURL == "" {
		return ""
	}
	if strings.HasPrefix(rawAvatarURL, "http://") || strings.HasPrefix(rawAvatarURL, "https://") || strings.HasPrefix(rawAvatarURL, "data:") {
		return rawAvatarURL
	}

	targetURL := strings.TrimSpace(cfg.TimewayWebURL)
	if targetURL == "" {
		targetURL = strings.TrimSpace(cfg.TimewayAPIURL)
	}
	if targetURL == "" {
		return rawAvatarURL
	}

	if reqHost != "" {
		clientHost := reqHost
		if colonIdx := strings.Index(clientHost, ":"); colonIdx != -1 {
			clientHost = clientHost[:colonIdx]
		}
		if clientHost != "localhost" && clientHost != "127.0.0.1" && clientHost != "example.com" && clientHost != "" {
			targetURL = strings.Replace(targetURL, "localhost", clientHost, 1)
			targetURL = strings.Replace(targetURL, "127.0.0.1", clientHost, 1)
		}
	}

	if !strings.HasPrefix(targetURL, "http://") && !strings.HasPrefix(targetURL, "https://") {
		targetURL = "http://" + targetURL
	}

	var origin string
	parsed, err := url.Parse(targetURL)
	if err == nil && parsed.Scheme != "" && parsed.Host != "" {
		origin = fmt.Sprintf("%s://%s", parsed.Scheme, parsed.Host)
	} else {
		origin = strings.TrimRight(targetURL, "/")
	}

	if !strings.HasPrefix(rawAvatarURL, "/") {
		rawAvatarURL = "/" + rawAvatarURL
	}
	return origin + rawAvatarURL
}

func GetUsersHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		rows, err := db.DB.Query("SELECT id, name, avatar, color, created_at FROM users WHERE id NOT LIKE 'guest-%' ORDER BY created_at ASC")
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		users := []User{}
		for rows.Next() {
			var u User
			if err := rows.Scan(&u.ID, &u.Name, &u.Avatar, &u.Color, &u.CreatedAt); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			if strings.HasPrefix(u.Avatar, "/api/v1/uploads/") || strings.HasPrefix(u.Avatar, "/uploads/avatars/") {
				u.Avatar = resolveTimewayAvatarURL(u.Avatar, cfg, r.Host)
			}
			users = append(users, u)
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(users)
	}
}

func LoginHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req LoginRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "invalid request body", http.StatusBadRequest)
			return
		}

		cleanID := strings.TrimSpace(req.UserID)
		cleanName := strings.TrimSpace(req.Name)

		// Non-guest users must authenticate via SSO callback; arbitrary login without SSO is rejected
		if cleanID != "" && !strings.HasPrefix(cleanID, "guest-") {
			http.Error(w, "login required via SSO", http.StatusForbidden)
			return
		}

		var u User
		if cleanID != "" {
			err := db.DB.QueryRow("SELECT id, name, avatar, color, created_at FROM users WHERE id = ?", cleanID).
				Scan(&u.ID, &u.Name, &u.Avatar, &u.Color, &u.CreatedAt)
			if err != nil && err != sql.ErrNoRows {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}

			// If guest exists and a new name is provided, update it
			if u.ID != "" && cleanName != "" && cleanName != u.Name {
				_, _ = db.DB.Exec("UPDATE users SET name = ? WHERE id = ?", cleanName, u.ID)
				u.Name = cleanName
			}
		}

		// If user not found, create a new guest user
		if u.ID == "" {
			if cleanID != "" {
				u.ID = cleanID
			} else {
				u.ID = "guest-" + uuid.New().String()[:8]
			}
			if cleanName == "" {
				cleanName = "访客"
			}
			u.Name = cleanName
			u.Avatar = fmt.Sprintf("https://api.dicebear.com/7.x/identicon/svg?seed=%s", u.ID)
			rIdx := rand.Intn(len(avatarColors))
			u.Color = avatarColors[rIdx]
			u.CreatedAt = time.Now().Format("2006-01-02 15:04:05")

			_, err := db.DB.Exec("INSERT INTO users (id, name, avatar, color, created_at) VALUES (?, ?, ?, ?, ?)",
				u.ID, u.Name, u.Avatar, u.Color, u.CreatedAt)
			if err != nil {
				http.Error(w, "failed to create user: "+err.Error(), http.StatusInternalServerError)
				return
			}
		}

		// Generate JWT token
		token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
			"sub":   u.ID,
			"name":  u.Name,
			"color": u.Color,
			"exp":   time.Now().Add(30 * 24 * time.Hour).Unix(),
		})

		tokenString, err := token.SignedString([]byte(cfg.JWTSecret))
		if err != nil {
			http.Error(w, "failed to generate token: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(AuthResponse{
			Token: tokenString,
			User:  u,
		})
	}
}

type UpdateGuestNameRequest struct {
	Name string `json:"name"`
}

func UpdateGuestNameHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		u, ok := r.Context().Value(UserContextKey).(*User)
		if !ok || u == nil {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}

		if !strings.HasPrefix(u.ID, "guest-") {
			http.Error(w, "only guest users can modify their temporary name", http.StatusForbidden)
			return
		}

		var req UpdateGuestNameRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "invalid request body", http.StatusBadRequest)
			return
		}

		cleanName := strings.TrimSpace(req.Name)
		if cleanName == "" {
			http.Error(w, "name cannot be empty", http.StatusBadRequest)
			return
		}
		if len(cleanName) > 50 {
			cleanName = cleanName[:50]
		}

		_, err := db.DB.Exec("UPDATE users SET name = ? WHERE id = ?", cleanName, u.ID)
		if err != nil {
			http.Error(w, "failed to update name: "+err.Error(), http.StatusInternalServerError)
			return
		}
		u.Name = cleanName

		// Generate new token with updated name claim
		token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
			"sub":   u.ID,
			"name":  u.Name,
			"color": u.Color,
			"exp":   time.Now().Add(30 * 24 * time.Hour).Unix(),
		})

		tokenString, err := token.SignedString([]byte(cfg.JWTSecret))
		if err != nil {
			http.Error(w, "failed to generate token: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(AuthResponse{
			Token: tokenString,
			User:  *u,
		})
	}
}

type RequestCodeRequest struct {
	Email string `json:"email"`
}

type RequestCodeResponse struct {
	Message   string `json:"message"`
	ExpiresIn int    `json:"expiresIn"`
	DevCode   string `json:"devCode,omitempty"`
}

type VerifyCodeRequest struct {
	Email string `json:"email"`
	Code  string `json:"code"`
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

func isValidEmail(email string) bool {
	parts := strings.Split(email, "@")
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return false
	}
	return strings.Contains(parts[1], ".")
}

func isAllowedDomain(email string, allowedDomains []string) bool {
	if len(allowedDomains) == 0 {
		return true
	}
	parts := strings.Split(email, "@")
	if len(parts) != 2 {
		return false
	}
	domain := strings.ToLower(parts[1])
	for _, allowed := range allowedDomains {
		if domain == allowed {
			return true
		}
	}
	return false
}

func hashVerificationCode(code string) string {
	sum := sha256.Sum256([]byte(code))
	return hex.EncodeToString(sum[:])
}

func generateRandomCode() (string, error) {
	n, err := cryptorand.Int(cryptorand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

func sendVerificationEmail(cfg *config.Config, toEmail, code string) error {
	addr := fmt.Sprintf("%s:%s", cfg.SMTPHost, cfg.SMTPPort)
	subject := "【Weave】您的登录验证码"
	body := fmt.Sprintf("您好！\n\n您的 Weave 登录验证码为：\n\n    %s\n\n验证码有效期为 10 分钟。如果不是您本人的操作，请忽略此邮件。\n", code)

	msg := []byte(fmt.Sprintf("To: %s\r\n"+
		"From: %s\r\n"+
		"Subject: %s\r\n"+
		"Content-Type: text/plain; charset=UTF-8\r\n"+
		"\r\n"+
		"%s", toEmail, cfg.SMTPFrom, subject, body))

	var auth smtp.Auth
	if cfg.SMTPUser != "" && cfg.SMTPPass != "" {
		auth = smtp.PlainAuth("", cfg.SMTPUser, cfg.SMTPPass, cfg.SMTPHost)
	}

	if cfg.SMTPPort == "465" {
		tlsConfig := &tls.Config{
			ServerName: cfg.SMTPHost,
		}
		conn, err := tls.Dial("tcp", addr, tlsConfig)
		if err != nil {
			return fmt.Errorf("tls dial failed: %w", err)
		}
		defer conn.Close()

		client, err := smtp.NewClient(conn, cfg.SMTPHost)
		if err != nil {
			return fmt.Errorf("smtp new client failed: %w", err)
		}
		defer client.Close()

		if auth != nil {
			if ok, _ := client.Extension("AUTH"); ok {
				if err := client.Auth(auth); err != nil {
					return fmt.Errorf("smtp auth failed: %w", err)
				}
			}
		}

		if err := client.Mail(cfg.SMTPFrom); err != nil {
			return fmt.Errorf("smtp mail failed: %w", err)
		}
		if err := client.Rcpt(toEmail); err != nil {
			return fmt.Errorf("smtp rcpt failed: %w", err)
		}

		w, err := client.Data()
		if err != nil {
			return fmt.Errorf("smtp data failed: %w", err)
		}
		if _, err := w.Write(msg); err != nil {
			return fmt.Errorf("smtp write failed: %w", err)
		}
		if err := w.Close(); err != nil {
			return fmt.Errorf("smtp close failed: %w", err)
		}
		return client.Quit()
	}

	return smtp.SendMail(addr, auth, cfg.SMTPFrom, []string{toEmail}, msg)
}

func RequestEmailCodeHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req RequestCodeRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "无效的请求格式", http.StatusBadRequest)
			return
		}

		email := normalizeEmail(req.Email)
		if !isValidEmail(email) {
			http.Error(w, "请输入有效的邮箱地址", http.StatusBadRequest)
			return
		}

		if !isAllowedDomain(email, cfg.AllowedEmailDomains) {
			http.Error(w, fmt.Sprintf("仅允许以下域名邮箱登录: %s", strings.Join(cfg.AllowedEmailDomains, ", ")), http.StatusForbidden)
			return
		}

		now := time.Now().UTC()
		var lastCreatedAtStr string
		err := db.DB.QueryRow("SELECT created_at FROM email_login_codes WHERE email = ?", email).Scan(&lastCreatedAtStr)
		if err == nil {
			if lastCreated, parseErr := time.Parse(time.RFC3339, lastCreatedAtStr); parseErr == nil {
				elapsed := now.Sub(lastCreated)
				if elapsed < 60*time.Second {
					remaining := int((60*time.Second - elapsed).Seconds())
					if remaining < 1 {
						remaining = 1
					}
					http.Error(w, fmt.Sprintf("发送过于频繁，请在 %d 秒后重试", remaining), http.StatusTooManyRequests)
					return
				}
			}
		}

		code, err := generateRandomCode()
		if err != nil {
			http.Error(w, "生成验证码失败", http.StatusInternalServerError)
			return
		}

		expiresAt := now.Add(10 * time.Minute)
		codeHash := hashVerificationCode(code)

		_, err = db.DB.Exec(
			"INSERT INTO email_login_codes (email, code_hash, attempts, expires_at, created_at) VALUES (?, ?, 0, ?, ?) "+
				"ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at, created_at = excluded.created_at",
			email, codeHash, expiresAt.Format(time.RFC3339), now.Format(time.RFC3339),
		)
		if err != nil {
			http.Error(w, "保存验证码失败: "+err.Error(), http.StatusInternalServerError)
			return
		}

		if cfg.IsSMTPConfigured() {
			if err := sendVerificationEmail(cfg, email, code); err != nil {
				log.Printf("[AUTH] 发送验证码邮件失败: %v\n", err)
				if !cfg.IsDevelopment() {
					http.Error(w, "邮件发送失败，请稍后重试或联系管理员", http.StatusInternalServerError)
					return
				}
			}
		} else if !cfg.IsDevelopment() {
			// In production, never permit code generation when SMTP is not configured
			log.Printf("[AUTH] 生产环境未配置 SMTP 服务，无法发送验证码邮件\n")
			http.Error(w, "邮件发信服务未配置，请联系系统管理员配置 SMTP", http.StatusServiceUnavailable)
			return
		}

		resp := RequestCodeResponse{
			Message:   "验证码已生成",
			ExpiresIn: int(10 * time.Minute / time.Second),
		}

		if cfg.IsDevelopment() {
			log.Printf("[AUTH] 登录验证码 (开发模式): %s -> %s\n", email, code)
			resp.DevCode = code
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(resp)
	}
}

func VerifyEmailCodeHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req VerifyCodeRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "无效的请求格式", http.StatusBadRequest)
			return
		}

		email := normalizeEmail(req.Email)
		code := strings.TrimSpace(req.Code)

		if !isValidEmail(email) {
			http.Error(w, "请输入有效的邮箱地址", http.StatusBadRequest)
			return
		}
		if len(code) != 6 {
			http.Error(w, "验证码必须为 6 位数字", http.StatusBadRequest)
			return
		}

		var codeHash, expiresAtStr, createdAtStr string
		var attempts int
		err := db.DB.QueryRow("SELECT code_hash, attempts, expires_at, created_at FROM email_login_codes WHERE email = ?", email).
			Scan(&codeHash, &attempts, &expiresAtStr, &createdAtStr)
		if err == sql.ErrNoRows {
			http.Error(w, "验证码不存在或已失效，请重新获取", http.StatusBadRequest)
			return
		} else if err != nil {
			http.Error(w, "查询验证码失败: "+err.Error(), http.StatusInternalServerError)
			return
		}

		now := time.Now().UTC()
		expiresAt, parseErr := time.Parse(time.RFC3339, expiresAtStr)
		if parseErr == nil && now.After(expiresAt) {
			_, _ = db.DB.Exec("DELETE FROM email_login_codes WHERE email = ?", email)
			http.Error(w, "验证码已过期，请重新获取", http.StatusBadRequest)
			return
		}

		if attempts >= 5 {
			_, _ = db.DB.Exec("DELETE FROM email_login_codes WHERE email = ?", email)
			http.Error(w, "验证码尝试次数过多，已失效，请重新获取", http.StatusBadRequest)
			return
		}

		_, _ = db.DB.Exec("UPDATE email_login_codes SET attempts = attempts + 1 WHERE email = ?", email)

		expectedHash := hashVerificationCode(code)
		if subtle.ConstantTimeCompare([]byte(codeHash), []byte(expectedHash)) != 1 {
			http.Error(w, "验证码不正确", http.StatusBadRequest)
			return
		}

		_, _ = db.DB.Exec("DELETE FROM email_login_codes WHERE email = ?", email)

		var u User
		err = db.DB.QueryRow("SELECT id, name, avatar, color, created_at FROM users WHERE id = ?", email).
			Scan(&u.ID, &u.Name, &u.Avatar, &u.Color, &u.CreatedAt)

		if err == sql.ErrNoRows {
			u.ID = email
			nameParts := strings.Split(email, "@")
			displayName := nameParts[0]
			if displayName == "" {
				displayName = email
			}
			u.Name = displayName
			u.Avatar = fmt.Sprintf("https://api.dicebear.com/7.x/avataaars/svg?seed=%s", displayName)
			rIdx := rand.Intn(len(avatarColors))
			u.Color = avatarColors[rIdx]
			u.CreatedAt = time.Now().Format("2006-01-02 15:04:05")

			_, err = db.DB.Exec("INSERT INTO users (id, name, avatar, color, created_at) VALUES (?, ?, ?, ?, ?)",
				u.ID, u.Name, u.Avatar, u.Color, u.CreatedAt)
			if err != nil {
				http.Error(w, "创建用户失败: "+err.Error(), http.StatusInternalServerError)
				return
			}
		} else if err != nil {
			http.Error(w, "查询用户信息失败: "+err.Error(), http.StatusInternalServerError)
			return
		}

		token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
			"sub":   u.ID,
			"name":  u.Name,
			"color": u.Color,
			"exp":   time.Now().Add(30 * 24 * time.Hour).Unix(),
		})

		tokenString, err := token.SignedString([]byte(cfg.JWTSecret))
		if err != nil {
			http.Error(w, "生成认证令牌失败: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(AuthResponse{
			Token: tokenString,
			User:  u,
		})
	}
}

type SSOCallbackRequest struct {
	Ticket string `json:"ticket"`
}

type timewayVerifyResponse struct {
	Email       string `json:"email"`
	DisplayName string `json:"display_name"`
	AvatarURL   string `json:"avatar_url"`
	Admin       bool   `json:"admin"`
}

func SSOCallbackHandler(cfg *config.Config) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !cfg.SSOEnabled() {
			http.Error(w, "SSO is not enabled on this server", http.StatusNotFound)
			return
		}

		var req SSOCallbackRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Ticket) == "" {
			http.Error(w, "ticket is required", http.StatusBadRequest)
			return
		}

		verifyURL := fmt.Sprintf("%s/sso/verify-ticket", cfg.TimewayAPIURL)
		reqPayload, _ := json.Marshal(map[string]string{"ticket": strings.TrimSpace(req.Ticket)})
		httpReq, err := http.NewRequestWithContext(r.Context(), http.MethodPost, verifyURL, bytes.NewReader(reqPayload))
		if err != nil {
			http.Error(w, "failed to create verify request: "+err.Error(), http.StatusInternalServerError)
			return
		}
		httpReq.Header.Set("Content-Type", "application/json")
		if cfg.SSOSharedSecret != "" {
			httpReq.Header.Set("X-SSO-Secret", cfg.SSOSharedSecret)
		}

		client := &http.Client{Timeout: 10 * time.Second}
		resp, err := client.Do(httpReq)
		if err != nil {
			http.Error(w, "failed to reach Timeway service: "+err.Error(), http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()

		if resp.StatusCode != http.StatusOK {
			var errResp struct {
				Error string `json:"error"`
			}
			_ = json.NewDecoder(resp.Body).Decode(&errResp)
			errMsg := errResp.Error
			if errMsg == "" {
				errMsg = fmt.Sprintf("Timeway returned status %d", resp.StatusCode)
			}
			http.Error(w, "SSO verification failed: "+errMsg, http.StatusUnauthorized)
			return
		}

		var twUser timewayVerifyResponse
		if err := json.NewDecoder(resp.Body).Decode(&twUser); err != nil || strings.TrimSpace(twUser.Email) == "" {
			http.Error(w, "invalid response from Timeway", http.StatusBadGateway)
			return
		}

		email := strings.ToLower(strings.TrimSpace(twUser.Email))
		displayName := strings.TrimSpace(twUser.DisplayName)
		if displayName == "" {
			displayName = email
		}

		resolvedAvatar := resolveTimewayAvatarURL(twUser.AvatarURL, cfg, r.Host)

		var u User
		err = db.DB.QueryRow("SELECT id, name, avatar, color, created_at FROM users WHERE id = ?", email).
			Scan(&u.ID, &u.Name, &u.Avatar, &u.Color, &u.CreatedAt)

		if err == sql.ErrNoRows {
			u.ID = email
			u.Name = displayName
			u.Avatar = resolvedAvatar
			if u.Avatar == "" {
				u.Avatar = fmt.Sprintf("https://api.dicebear.com/7.x/avataaars/svg?seed=%s", displayName)
			}
			rIdx := rand.Intn(len(avatarColors))
			u.Color = avatarColors[rIdx]
			u.CreatedAt = time.Now().Format("2006-01-02 15:04:05")

			_, err = db.DB.Exec("INSERT INTO users (id, name, avatar, color, created_at) VALUES (?, ?, ?, ?, ?)",
				u.ID, u.Name, u.Avatar, u.Color, u.CreatedAt)
			if err != nil {
				http.Error(w, "failed to create user: "+err.Error(), http.StatusInternalServerError)
				return
			}
		} else if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		} else {
			updateAvatar := u.Avatar
			if resolvedAvatar != "" {
				updateAvatar = resolvedAvatar
			} else if strings.HasPrefix(updateAvatar, "/api/v1/uploads/") || strings.HasPrefix(updateAvatar, "/uploads/avatars/") {
				updateAvatar = resolveTimewayAvatarURL(updateAvatar, cfg, r.Host)
			}
			_, _ = db.DB.Exec("UPDATE users SET name = ?, avatar = ? WHERE id = ?", displayName, updateAvatar, email)
			u.Name = displayName
			u.Avatar = updateAvatar
		}

		// Generate JWT token
		token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
			"sub":   u.ID,
			"name":  u.Name,
			"color": u.Color,
			"exp":   time.Now().Add(30 * 24 * time.Hour).Unix(),
		})

		tokenString, err := token.SignedString([]byte(cfg.JWTSecret))
		if err != nil {
			http.Error(w, "failed to generate token: "+err.Error(), http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(AuthResponse{
			Token: tokenString,
			User:  u,
		})
	}
}

func GetMeHandler(w http.ResponseWriter, r *http.Request) {
	u, ok := r.Context().Value(UserContextKey).(*User)
	if !ok || u == nil {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(u)
}

func AuthMiddleware(cfg *config.Config) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			authHeader := r.Header.Get("Authorization")
			if authHeader == "" {
				next.ServeHTTP(w, r)
				return
			}

			parts := strings.SplitN(authHeader, " ", 2)
			if len(parts) != 2 || strings.ToLower(parts[0]) != "bearer" {
				next.ServeHTTP(w, r)
				return
			}

			tokenString := parts[1]
			token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
				if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
					return nil, fmt.Errorf("unexpected signing method")
				}
				return []byte(cfg.JWTSecret), nil
			})

			if err == nil && token.Valid {
				if claims, ok := token.Claims.(jwt.MapClaims); ok {
					userID, _ := claims["sub"].(string)
					var u User
					err := db.DB.QueryRow("SELECT id, name, avatar, color, created_at FROM users WHERE id = ?", userID).
						Scan(&u.ID, &u.Name, &u.Avatar, &u.Color, &u.CreatedAt)
					if err == nil {
						if strings.HasPrefix(u.Avatar, "/api/v1/uploads/") || strings.HasPrefix(u.Avatar, "/uploads/avatars/") {
							u.Avatar = resolveTimewayAvatarURL(u.Avatar, cfg, r.Host)
						}
						ctx := context.WithValue(r.Context(), UserContextKey, &u)
						next.ServeHTTP(w, r.WithContext(ctx))
						return
					}
				}
			}

			next.ServeHTTP(w, r)
		})
	}
}

func RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		u := r.Context().Value(UserContextKey)
		if u == nil {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r)
	})
}
