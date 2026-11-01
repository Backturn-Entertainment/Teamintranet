package database

import "database/sql"

// UnreadCount zählt ungelesene Benachrichtigungen für die Glocke im Header.
func UnreadCount(db *sql.DB, userID int64) int {
	var count int
	db.QueryRow(`SELECT COUNT(*) FROM notifications WHERE user_id = ? AND read = 0`, userID).Scan(&count)
	return count
}
