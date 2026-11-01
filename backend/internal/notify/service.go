// Package notify bündelt interne Benachrichtigungen und die Discord-Anbindung.
package notify

import (
	"database/sql"
	"encoding/json"
	"log"
	"strings"

	"teamintranet/backend/internal/model"
)

// Service schreibt Benachrichtigungen und verschickt Discord-Embeds.
type Service struct {
	DB              *sql.DB
	FallbackWebhook string
}

// New erstellt den Benachrichtigungsservice.
func New(db *sql.DB, fallbackWebhook string) *Service {
	return &Service{DB: db, FallbackWebhook: fallbackWebhook}
}

// Notify legt eine Benachrichtigung für einen Benutzer an.
func (s *Service) Notify(userID int64, title, body, kind, link string) {
	if userID <= 0 {
		return
	}
	if _, err := s.DB.Exec(
		`INSERT INTO notifications (user_id, title, body, kind, link) VALUES (?, ?, ?, ?, ?)`,
		userID, title, body, kind, link,
	); err != nil {
		log.Printf("notify user %d: %v", userID, err)
	}
}

// NotifyAll informiert alle aktiven Accounts außer dem Auslöser.
func (s *Service) NotifyAll(excludeID int64, title, body, kind, link string) {
	rows, err := s.DB.Query(`SELECT id FROM users WHERE is_active = 1 AND id != ?`, excludeID)
	if err != nil {
		log.Printf("notify all: %v", err)
		return
	}
	var ids []int64
	for rows.Next() {
		var id int64
		if rows.Scan(&id) == nil {
			ids = append(ids, id)
		}
	}
	rows.Close()
	for _, id := range ids {
		s.Notify(id, title, body, kind, link)
	}
}

// NotifyPermission informiert alle Rollen, die eine Berechtigung besitzen.
func (s *Service) NotifyPermission(permission string, excludeID int64, title, body, kind, link string) {
	rows, err := s.DB.Query(
		`SELECT u.id, r.permissions FROM users u JOIN roles r ON r.id = u.role_id
		 WHERE u.is_active = 1 AND u.id != ?`, excludeID,
	)
	if err != nil {
		log.Printf("notify permission: %v", err)
		return
	}
	var ids []int64
	for rows.Next() {
		var id int64
		var rawPermissions string
		if rows.Scan(&id, &rawPermissions) != nil {
			continue
		}
		var permissions []string
		json.Unmarshal([]byte(rawPermissions), &permissions)
		if model.HasPermission(permissions, permission) {
			ids = append(ids, id)
		}
	}
	rows.Close()
	for _, id := range ids {
		s.Notify(id, title, body, kind, link)
	}
}

// WebhookURL liest den Webhook aus den Einstellungen, sonst aus der Umgebung.
func (s *Service) WebhookURL() string {
	var value string
	if err := s.DB.QueryRow(`SELECT value FROM app_settings WHERE key = 'discord_webhook'`).Scan(&value); err == nil {
		value = strings.TrimSpace(value)
		if value != "" && ValidWebhookURL(value) {
			return value
		}
	}
	fallback := strings.TrimSpace(s.FallbackWebhook)
	if ValidWebhookURL(fallback) {
		return fallback
	}
	return ""
}

// MaskWebhook zeigt nur genug Zeichen, um den Webhook wiederzuerkennen.
func MaskWebhook(url string) string {
	if url == "" {
		return ""
	}
	if len(url) <= 24 {
		return strings.Repeat("•", len(url))
	}
	return url[:38] + "…" + url[len(url)-6:]
}
