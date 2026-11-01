// Package auth verwaltet Sessions, Passwörter und Zwei-Faktor-Authentifizierung.
package auth

import (
	"database/sql"

	"teamintranet/backend/internal/config"
)

// Service bündelt Datenbank und Konfiguration für alle Auth-Vorgänge.
type Service struct {
	DB  *sql.DB
	Cfg config.Config
}

// New erstellt den Auth-Service.
func New(db *sql.DB, cfg config.Config) *Service {
	return &Service{DB: db, Cfg: cfg}
}
