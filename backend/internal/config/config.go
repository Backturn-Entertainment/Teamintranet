// Package config liest die Laufzeitkonfiguration aus Umgebungsvariablen.
package config

import (
	"os"
	"strconv"
)

// Config bündelt alle Pfade und Einstellungen des Servers.
type Config struct {
	Port           string
	DBPath         string
	DataDir        string
	UploadsDir     string
	CloudDir       string
	WebDir         string
	AppName        string
	AdminPassword  string
	CookieSecure   bool
	TrustProxy     bool
	SessionHours   int
	DiscordWebhook string
}

// Load liefert sinnvolle Defaults für die lokale Entwicklung.
// In Produktion werden die Werte über Umgebungsvariablen überschrieben.
func Load() Config {
	return Config{
		Port:           envOr("PORT", "8080"),
		DBPath:         envOr("DB_PATH", "data/teamintranet.db"),
		DataDir:        envOr("DATA_DIR", "data"),
		UploadsDir:     envOr("UPLOADS_DIR", "data/uploads"),
		CloudDir:       envOr("CLOUD_DIR", "data/cloud"),
		WebDir:         envOr("WEB_DIR", "../frontend/dist"),
		AppName:        envOr("APP_NAME", "BACKTURN Intranet"),
		AdminPassword:  os.Getenv("ADMIN_PASSWORD"),
		CookieSecure:   envOr("COOKIE_SECURE", "false") == "true",
		TrustProxy:     envOr("TRUST_PROXY", "false") == "true",
		SessionHours:   envInt("SESSION_HOURS", 168),
		DiscordWebhook: os.Getenv("DISCORD_WEBHOOK_URL"),
	}
}

func envOr(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func envInt(key string, fallback int) int {
	value, err := strconv.Atoi(os.Getenv(key))
	if err != nil || value <= 0 {
		return fallback
	}
	return value
}
