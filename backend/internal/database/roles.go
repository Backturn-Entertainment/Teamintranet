package database

import (
	"database/sql"
	"encoding/json"

	"teamintranet/backend/internal/model"
)

const roleSelect = `SELECT r.id, r.name, r.color, r.level, r.permissions, r.is_system,
	r.created_at, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id)
	FROM roles r`

// ScanRole erzeugt ein Rollen-Modell aus einer Datenbankzeile.
func ScanRole(row interface{ Scan(dest ...any) error }) (*model.Role, error) {
	var role model.Role
	var permissions string
	var system int
	if err := row.Scan(
		&role.ID, &role.Name, &role.Color, &role.Level, &permissions,
		&system, &role.CreatedAt, &role.UserCount,
	); err != nil {
		return nil, err
	}
	_ = json.Unmarshal([]byte(permissions), &role.Permissions)
	if role.Permissions == nil {
		role.Permissions = []string{}
	}
	role.IsSystem = system == 1
	return &role, nil
}

// GetRoleByID lädt eine einzelne Rolle.
func GetRoleByID(db *sql.DB, id int64) (*model.Role, error) {
	return ScanRole(db.QueryRow(roleSelect+` WHERE r.id = ?`, id))
}

// ListRoles liefert alle Rollen absteigend nach Rang.
func ListRoles(db *sql.DB) ([]*model.Role, error) {
	rows, err := db.Query(roleSelect + ` ORDER BY r.level DESC, r.name COLLATE NOCASE`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	roles := []*model.Role{}
	for rows.Next() {
		role, err := ScanRole(rows)
		if err == nil {
			roles = append(roles, role)
		}
	}
	return roles, rows.Err()
}
