// Package database kapselt Verbindung, Migrationen und Abfragen der SQLite-Datenbank.
package database

import (
	"database/sql"
	_ "embed"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

//go:embed schema.sql
var schemaSQL string

// Now liefert den einheitlichen Zeitstempel für alle Datenbankfelder.
func Now() string {
	return time.Now().UTC().Format(time.RFC3339)
}

// Open erstellt die Datenbankdatei inklusive Verzeichnis und aktiviert WAL.
func Open(path string) (*sql.DB, error) {
	if dir := filepath.Dir(path); dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return nil, fmt.Errorf("create database directory: %w", err)
		}
	}
	dsn := "file:" + filepath.ToSlash(path) + "?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	// Eine Verbindung reicht für ein Team-Intranet und vermeidet SQLite-Locks.
	db.SetMaxOpenConns(1)
	if err := db.Ping(); err != nil {
		db.Close()
		return nil, err
	}
	// Die Datenbank enthält personenbezogene Daten und Hashes; auf Unix
	// beschränken wir die Leserechte, soweit die Plattform das unterstützt.
	_ = os.Chmod(path, 0o600)
	return db, nil
}

// Migrate führt das Schema idempotent aus. Neue Tabellen können jederzeit
// mit CREATE TABLE IF NOT EXISTS ergänzt werden.
func Migrate(db *sql.DB) error {
	for _, statement := range strings.Split(schemaSQL, ";") {
		statement = strings.TrimSpace(statement)
		if statement == "" {
			continue
		}
		if _, err := db.Exec(statement); err != nil {
			return fmt.Errorf("migrate: %w", err)
		}
	}
	return nil
}

// ExpireBans deaktiviert abgelaufene Bans und hebt die Sperre auf,
// sofern kein weiterer aktiver Ban existiert.
func ExpireBans(db *sql.DB) int {
	now := Now()
	rows, err := db.Query(
		`SELECT id, user_id FROM bans WHERE active = 1 AND expires_at IS NOT NULL AND expires_at <= ?`, now,
	)
	if err != nil {
		log.Printf("expire bans: %v", err)
		return 0
	}

	type expiredBan struct {
		id     int64
		userID int64
	}
	var expired []expiredBan
	for rows.Next() {
		var item expiredBan
		if rows.Scan(&item.id, &item.userID) == nil {
			expired = append(expired, item)
		}
	}
	rows.Close()

	for _, item := range expired {
		if _, err := db.Exec(`UPDATE bans SET active = 0, lifted_at = ? WHERE id = ?`, now, item.id); err != nil {
			log.Printf("expire ban %d: %v", item.id, err)
			continue
		}
		var active int
		db.QueryRow(`SELECT COUNT(*) FROM bans WHERE user_id = ? AND active = 1`, item.userID).Scan(&active)
		if active == 0 {
			db.Exec(`UPDATE users SET is_banned = 0, ban_reason = '', ban_until = NULL WHERE id = ?`, item.userID)
		}
	}
	return len(expired)
}

// CleanupExpired entfernt abgelaufene Sessions und Login-Challenges.
func CleanupExpired(db *sql.DB) {
	now := Now()
	db.Exec(`DELETE FROM sessions WHERE expires_at <= ?`, now)
	db.Exec(`DELETE FROM login_challenges WHERE expires_at <= ?`, now)
}
