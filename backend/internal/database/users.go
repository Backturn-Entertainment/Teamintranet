package database

import (
	"database/sql"
	"encoding/json"
	"time"

	"teamintranet/backend/internal/model"
)

// userSelect ist die gemeinsame Projektion für alle Benutzerabfragen.
// Passwort-Hash und 2FA-Secret bleiben intern (json:"-").
const userSelect = `SELECT u.id, u.username, u.email, u.display_name, u.password_hash, u.role_id,
	r.name, r.color, r.level, r.permissions, u.avatar, u.background, u.totp_secret,
	u.totp_enabled, u.is_active, u.is_banned, u.ban_reason, u.ban_until,
	u.created_at, u.last_seen_at
	FROM users u JOIN roles r ON r.id = u.role_id`

// ScanUser wandelt eine Datenbankzeile in ein User-Modell um.
func ScanUser(row interface{ Scan(dest ...any) error }) (*model.User, error) {
	var user model.User
	var permissions string
	var totpEnabled, isActive, isBanned int
	var banUntil, lastSeen sql.NullString
	err := row.Scan(
		&user.ID, &user.Username, &user.Email, &user.DisplayName, &user.PasswordHash,
		&user.RoleID, &user.RoleName, &user.RoleColor, &user.RoleLevel, &permissions,
		&user.Avatar, &user.Background, &user.TotpSecret, &totpEnabled, &isActive,
		&isBanned, &user.BanReason, &banUntil, &user.CreatedAt, &lastSeen,
	)
	if err != nil {
		return nil, err
	}
	_ = json.Unmarshal([]byte(permissions), &user.Permissions)
	if user.Permissions == nil {
		user.Permissions = []string{}
	}
	user.TotpEnabled = totpEnabled == 1
	user.IsActive = isActive == 1
	user.IsBanned = isBanned == 1
	if banUntil.Valid {
		user.BanUntil = banUntil.String
	}
	if lastSeen.Valid {
		user.LastSeenAt = lastSeen.String
	}
	return &user, nil
}

// GetUserByID lädt einen Account über seine ID.
func GetUserByID(db *sql.DB, id int64) (*model.User, error) {
	return ScanUser(db.QueryRow(userSelect+` WHERE u.id = ?`, id))
}

// GetUserByUsername wird beim Login verwendet.
func GetUserByUsername(db *sql.DB, username string) (*model.User, error) {
	return ScanUser(db.QueryRow(userSelect+` WHERE u.username = ?`, username))
}

// GetUserBySession lädt den Benutzer einer gültigen Session.
func GetUserBySession(db *sql.DB, tokenHash, now string) (*model.User, error) {
	return ScanUser(db.QueryRow(
		userSelect+` JOIN sessions s ON s.user_id = u.id WHERE s.token_hash = ? AND s.expires_at > ?`,
		tokenHash, now,
	))
}

// ListUsers liefert alle Accounts, optional nur aktive (Verzeichnis).
func ListUsers(db *sql.DB, activeOnly bool) ([]*model.User, error) {
	query := userSelect
	if activeOnly {
		query += ` WHERE u.is_active = 1`
	}
	query += ` ORDER BY r.level DESC, u.display_name COLLATE NOCASE`
	rows, err := db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	users := []*model.User{}
	for rows.Next() {
		user, err := ScanUser(rows)
		if err == nil {
			users = append(users, user)
		}
	}
	return users, rows.Err()
}

// TouchLastSeen aktualisiert höchstens alle zwei Minuten den Online-Status.
func TouchLastSeen(db *sql.DB, userID int64) {
	cutoff := time.Now().UTC().Add(-2 * time.Minute).Format(time.RFC3339)
	db.Exec(
		`UPDATE users SET last_seen_at = ? WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < ?)`,
		Now(), userID, cutoff,
	)
}

// CountActiveAdminsExcluding schützt davor, den letzten Administrator zu entfernen.
func CountActiveAdminsExcluding(db *sql.DB, excludedID int64) int {
	var count int
	db.QueryRow(
		`SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id
		 WHERE u.is_active = 1 AND r.level >= 100 AND u.id != ?`, excludedID,
	).Scan(&count)
	return count
}
