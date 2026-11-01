package database

import (
	"database/sql"
	"log"
)

// LogAudit schreibt eine Aktion ins unveränderliche Aktivitätsprotokoll.
// Fehler beim Logging dürfen den eigentlichen Vorgang nicht abbrechen.
func LogAudit(db *sql.DB, actorID int64, action, targetType, targetID, details string) {
	var actor any
	if actorID > 0 {
		actor = actorID
	}
	if _, err := db.Exec(
		`INSERT INTO audit_log (actor_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)`,
		actor, action, targetType, targetID, details,
	); err != nil {
		log.Printf("audit: %v", err)
	}
}
