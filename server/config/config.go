package config

import (
	"os"
	"path/filepath"
	"strings"
)

type Config struct {
	AppEnv              string
	Port                string
	DatabasePath        string
	JWTSecret           string
	UploadDir           string
	TimewayAPIURL       string
	TimewayWebURL       string
	SSOSharedSecret     string
	SMTPHost            string
	SMTPPort            string
	SMTPUser            string
	SMTPPass            string
	SMTPFrom            string
	AllowedEmailDomains []string
}

func (c *Config) SSOEnabled() bool {
	return strings.TrimSpace(c.TimewayAPIURL) != ""
}

func (c *Config) IsDevelopment() bool {
	return strings.ToLower(strings.TrimSpace(c.AppEnv)) != "production"
}

func (c *Config) IsSMTPConfigured() bool {
	return strings.TrimSpace(c.SMTPHost) != ""
}

func loadDotEnv() {
	paths := []string{".env", "../.env"}
	for _, path := range paths {
		content, err := os.ReadFile(path)
		if err != nil {
			continue
		}
		lines := strings.Split(string(content), "\n")
		for _, line := range lines {
			line = strings.TrimSpace(line)
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			parts := strings.SplitN(line, "=", 2)
			if len(parts) == 2 {
				key := strings.TrimSpace(parts[0])
				val := strings.TrimSpace(parts[1])
				val = strings.Trim(val, `"'`)
				if os.Getenv(key) == "" {
					os.Setenv(key, val)
				}
			}
		}
		break
	}
}

func Load() *Config {
	loadDotEnv()

	port := os.Getenv("SERVER_PORT")
	if port == "" {
		port = os.Getenv("PORT")
	}
	if port == "" {
		port = "8080"
	}

	dbPath := os.Getenv("DATABASE_PATH")
	if dbPath == "" {
		dbPath = "./data/weave.db"
	}

	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		jwtSecret = "weave-secret-key-123456"
	}

	uploadDir := os.Getenv("UPLOAD_DIR")
	if uploadDir == "" {
		uploadDir = filepath.Join(filepath.Dir(dbPath), "uploads")
	}
	_ = os.MkdirAll(uploadDir, 0755)

	appEnv := os.Getenv("APP_ENV")
	if appEnv == "" {
		appEnv = "development"
	}

	timewayAPIURL := os.Getenv("TIMEWAY_API_URL")

	timewayWebURL := os.Getenv("TIMEWAY_WEB_URL")
	if timewayWebURL == "" {
		timewayWebURL = os.Getenv("VITE_TIMEWAY_WEB_URL")
	}

	ssoSharedSecret := os.Getenv("SSO_SHARED_SECRET")

	smtpHost := os.Getenv("SMTP_HOST")
	smtpPort := os.Getenv("SMTP_PORT")
	if smtpPort == "" {
		smtpPort = "587"
	}
	smtpUser := os.Getenv("SMTP_USER")
	smtpPass := os.Getenv("SMTP_PASS")
	smtpFrom := os.Getenv("SMTP_FROM")
	if smtpFrom == "" {
		smtpFrom = smtpUser
	}
	if smtpFrom == "" {
		smtpFrom = "noreply@weave.local"
	}

	var allowedDomains []string
	rawDomains := os.Getenv("ALLOWED_EMAIL_DOMAINS")
	if strings.TrimSpace(rawDomains) != "" {
		for _, d := range strings.Split(rawDomains, ",") {
			d = strings.TrimSpace(strings.ToLower(d))
			d = strings.TrimPrefix(d, "@")
			if d != "" {
				allowedDomains = append(allowedDomains, d)
			}
		}
	}

	return &Config{
		AppEnv:              appEnv,
		Port:                port,
		DatabasePath:        dbPath,
		JWTSecret:           jwtSecret,
		UploadDir:           uploadDir,
		TimewayAPIURL:       strings.TrimRight(timewayAPIURL, "/"),
		TimewayWebURL:       strings.TrimRight(timewayWebURL, "/"),
		SSOSharedSecret:     ssoSharedSecret,
		SMTPHost:            smtpHost,
		SMTPPort:            smtpPort,
		SMTPUser:            smtpUser,
		SMTPPass:            smtpPass,
		SMTPFrom:            smtpFrom,
		AllowedEmailDomains: allowedDomains,
	}
}
