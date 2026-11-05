package database

import (
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"

	"golang.org/x/crypto/bcrypt"
)

type seedRole struct {
	Name        string
	Color       string
	Level       int
	Permissions []string
	System      bool
}

// Seed legt beim ersten Start Rollen, den Admin-Account und eine Willkommens-News an.
// Weitere Demo-Daten werden bewusst nicht erzeugt.
func Seed(db *sql.DB, adminPassword string) error {
	roles := []seedRole{
		{
			Name: "Administrator", Color: "#e4e4e7", Level: 100, System: true,
			Permissions: []string{"*"},
		},
		{
			Name: "Leitung", Color: "#a1a1aa", Level: 80,
			Permissions: []string{
				"news.view", "news.manage",
				"moderation.view", "moderation.warn", "moderation.ban", "moderation.manage",
				"admin.projects", "admin.users",
				"team.ranks", "team.vacations", "team.vacations.manage", "team.cloud", "team.discord",
				"audit.view",
			},
		},
		{
			Name: "Moderator", Color: "#8b8b93", Level: 50,
			Permissions: []string{
				"news.view",
				"moderation.view", "moderation.warn", "moderation.ban", "moderation.manage",
				"team.vacations", "team.cloud",
			},
		},
		{
			Name: "Mitglied", Color: "#71717a", Level: 10,
			Permissions: []string{"news.view", "team.vacations", "team.cloud"},
		},
	}

	for _, role := range roles {
		permissions, _ := json.Marshal(role.Permissions)
		if _, err := db.Exec(
			`INSERT OR IGNORE INTO roles (name, color, level, permissions, is_system) VALUES (?, ?, ?, ?, ?)`,
			role.Name, role.Color, role.Level, string(permissions), boolInt(role.System),
		); err != nil {
			return fmt.Errorf("seed role %s: %w", role.Name, err)
		}
	}

	var userCount int
	if err := db.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&userCount); err != nil {
		return err
	}
	if userCount > 0 {
		return nil
	}

	var adminRoleID int64
	if err := db.QueryRow(`SELECT id FROM roles WHERE name = 'Administrator'`).Scan(&adminRoleID); err != nil {
		return fmt.Errorf("find admin role: %w", err)
	}
	if adminPassword == "" {
		generated, err := generatePassword()
		if err != nil {
			return fmt.Errorf("generate admin password: %w", err)
		}
		adminPassword = generated
	}
	if len([]rune(adminPassword)) < 8 {
		return fmt.Errorf("ADMIN_PASSWORD must contain at least 8 characters")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(adminPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	result, err := db.Exec(
		`INSERT INTO users (username, email, display_name, password_hash, role_id) VALUES (?, ?, ?, ?, ?)`,
		"admin", "admin@backturn.local", "Administrator", string(hash), adminRoleID,
	)
	if err != nil {
		return fmt.Errorf("seed admin: %w", err)
	}
	adminID, _ := result.LastInsertId()

	now := Now()
	body := `Willkommen im BACKTURN Intranet.

Hier findest du alle Neuigkeiten, Projekte und internen Werkzeuge an einem Ort:

- Dashboard mit News und Schnellnavigation
- Moderation mit Verwarnungen und Bans
- Administration von Rollen, Projekten und Accounts
- Teambereich mit Cloud, Rangwechseln, Urlaub und Discord
- Einstellungen für Profilbild, Hintergrund und Zwei-Faktor-Authentifizierung`

	if _, err := db.Exec(
		`INSERT INTO news (title, body, author_id, pinned, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)`,
		"Willkommen im Team-Intranet", body, adminID, now, now,
	); err != nil {
		return fmt.Errorf("seed welcome news: %w", err)
	}

	log.Printf("initial admin account created: username=admin password=%q (please change it)", adminPassword)
	return nil
}

func boolInt(value bool) int {
	if value {
		return 1
	}
	return 0
}

// generatePassword erzeugt ein zufälliges Startpasswort. Es wird nur einmalig
// im Log ausgegeben, damit kein festes Standardpasswort im Code verbleibt.
func generatePassword() (string, error) {
	buffer := make([]byte, 18)
	if _, err := rand.Read(buffer); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(buffer), nil
}
