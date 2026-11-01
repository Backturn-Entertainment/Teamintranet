// Package api enthält alle HTTP-Endpunkte, aufgeteilt nach Fachbereichen.
package api

import (
	"database/sql"

	"teamintranet/backend/internal/auth"
	"teamintranet/backend/internal/config"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/notify"
	"teamintranet/backend/internal/storage"
)

// Server bündelt alle Abhängigkeiten der API-Handler.
type Server struct {
	DB      *sql.DB
	Cfg     config.Config
	Auth    *auth.Service
	Notify  *notify.Service
	Storage *storage.Service
	Limiter *httpx.RateLimiter
}

// New verdrahtet Datenbank, Auth, Benachrichtigungen und Dateispeicher.
func New(db *sql.DB, cfg config.Config) *Server {
	return &Server{
		DB:      db,
		Cfg:     cfg,
		Auth:    auth.New(db, cfg),
		Notify:  notify.New(db, cfg.DiscordWebhook),
		Storage: storage.New(cfg.UploadsDir, cfg.CloudDir),
		Limiter: httpx.NewRateLimiter(),
	}
}
