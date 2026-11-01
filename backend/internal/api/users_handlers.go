package api

import (
	"fmt"
	"net/http"
	"strings"

	"teamintranet/backend/internal/auth"
	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// handleListUsers liefert das Teamverzeichnis. E-Mail-Adressen sehen nur
// Account-Manager; normale Mitglieder erhalten reine Stammdaten.
func (s *Server) handleListUsers(w http.ResponseWriter, r *http.Request, actor *model.User) {
	canManage := model.HasPermission(actor.Permissions, "admin.users")
	users, err := database.ListUsers(s.DB, !canManage)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Benutzer konnten nicht geladen werden")
		return
	}
	if !canManage {
		// Das Verzeichnis liefert nur Stammdaten. E-Mail, 2FA-Status,
		// Berechtigungen und Sicherheitsfelder bleiben der Verwaltung vorbehalten.
		for _, user := range users {
			if user.ID != actor.ID {
				user.Email = ""
				user.Background = ""
				user.Permissions = []string{}
				user.TotpEnabled = false
				user.BanReason = ""
				user.BanUntil = ""
				user.CreatedAt = ""
				user.LastSeenAt = ""
			}
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": users, "canManage": canManage})
}

// handleCreateUser legt einen neuen Account über die Administration an.
func (s *Server) handleCreateUser(w http.ResponseWriter, r *http.Request, actor *model.User) {
	var request struct {
		Username    string `json:"username"`
		Email       string `json:"email"`
		DisplayName string `json:"displayName"`
		Password    string `json:"password"`
		RoleID      int64  `json:"roleId"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 32<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	request.Username = strings.TrimSpace(request.Username)
	request.Email = strings.TrimSpace(request.Email)
	request.DisplayName = strings.TrimSpace(request.DisplayName)
	if !httpx.ValidUsername(request.Username) {
		httpx.WriteError(w, http.StatusBadRequest, "Benutzername: 3–32 Zeichen, nur Buchstaben, Zahlen, Punkt, Bindestrich und Unterstrich")
		return
	}
	if !httpx.ValidEmail(request.Email) {
		httpx.WriteError(w, http.StatusBadRequest, "Bitte gib eine gültige E-Mail-Adresse an")
		return
	}
	if len([]rune(request.DisplayName)) < 2 || len([]rune(request.DisplayName)) > 60 {
		httpx.WriteError(w, http.StatusBadRequest, "Der Anzeigename muss zwischen 2 und 60 Zeichen lang sein")
		return
	}
	if len(request.Password) < 8 || len(request.Password) > 128 {
		httpx.WriteError(w, http.StatusBadRequest, "Das Passwort muss mindestens 8 Zeichen lang sein")
		return
	}
	role, err := database.GetRoleByID(s.DB, request.RoleID)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Die ausgewählte Rolle existiert nicht")
		return
	}
	if !isAdministrator(actor) && role.Level >= actor.RoleLevel {
		httpx.WriteError(w, http.StatusForbidden, "Du kannst keine Rolle auf oder über deinem eigenen Rang vergeben")
		return
	}

	hash, err := auth.HashPassword(request.Password)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Account konnte nicht erstellt werden")
		return
	}
	result, err := s.DB.Exec(
		`INSERT INTO users (username, email, display_name, password_hash, role_id) VALUES (?, ?, ?, ?, ?)`,
		request.Username, request.Email, request.DisplayName, hash, role.ID,
	)
	if err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "unique") {
			httpx.WriteError(w, http.StatusConflict, "Benutzername oder E-Mail-Adresse wird bereits verwendet")
			return
		}
		httpx.WriteError(w, http.StatusInternalServerError, "Account konnte nicht erstellt werden")
		return
	}
	id, _ := result.LastInsertId()
	s.audit(actor.ID, "user.create", "user", fmt.Sprint(id), "Account "+request.Username+" erstellt")
	created, _ := database.GetUserByID(s.DB, id)
	httpx.WriteJSON(w, http.StatusCreated, created)
}

// handleUpdateUser verwaltet Rolle, Status und Anzeigename eines Accounts.
func (s *Server) handleUpdateUser(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	target, err := database.GetUserByID(s.DB, id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Benutzer nicht gefunden")
		return
	}
	var request struct {
		RoleID      *int64  `json:"roleId"`
		IsActive    *bool   `json:"isActive"`
		DisplayName *string `json:"displayName"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 32<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	if target.ID == actor.ID && (request.RoleID != nil || (request.IsActive != nil && !*request.IsActive)) {
		httpx.WriteError(w, http.StatusBadRequest, "Du kannst deine eigene Rolle oder deinen Account nicht ändern")
		return
	}
	if !isAdministrator(actor) && actor.RoleLevel <= target.RoleLevel {
		httpx.WriteError(w, http.StatusForbidden, "Du kannst keinen Benutzer auf oder über deinem eigenen Rang bearbeiten")
		return
	}

	var newRole *model.Role
	if request.RoleID != nil {
		newRole, err = database.GetRoleByID(s.DB, *request.RoleID)
		if err != nil {
			httpx.WriteError(w, http.StatusBadRequest, "Die ausgewählte Rolle existiert nicht")
			return
		}
		if !isAdministrator(actor) && newRole.Level >= actor.RoleLevel {
			httpx.WriteError(w, http.StatusForbidden, "Du kannst keine Rolle auf oder über deinem eigenen Rang vergeben")
			return
		}
	}

	willDeactivate := request.IsActive != nil && !*request.IsActive
	willDemote := newRole != nil && newRole.Level < 100
	if target.RoleLevel >= 100 && (willDeactivate || willDemote) {
		if database.CountActiveAdminsExcluding(s.DB, target.ID) == 0 {
			httpx.WriteError(w, http.StatusBadRequest, "Der letzte Administrator kann nicht herabgestuft oder deaktiviert werden")
			return
		}
	}

	roleChanged := newRole != nil && newRole.ID != target.RoleID
	if request.DisplayName != nil {
		name, err := httpx.ClampText(*request.DisplayName, 60)
		if err != nil || len([]rune(name)) < 2 {
			httpx.WriteError(w, http.StatusBadRequest, "Der Anzeigename muss zwischen 2 und 60 Zeichen lang sein")
			return
		}
		target.DisplayName = name
	}
	active := target.IsActive
	if request.IsActive != nil {
		active = *request.IsActive
	}
	oldRoleID := target.RoleID
	if newRole != nil {
		target.RoleID = newRole.ID
	}

	tx, err := s.DB.Begin()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Benutzer konnte nicht gespeichert werden")
		return
	}
	if _, err := tx.Exec(
		`UPDATE users SET display_name = ?, role_id = ?, is_active = ? WHERE id = ?`,
		target.DisplayName, target.RoleID, boolToInt(active), target.ID,
	); err != nil {
		tx.Rollback()
		httpx.WriteError(w, http.StatusInternalServerError, "Benutzer konnte nicht gespeichert werden")
		return
	}
	if roleChanged {
		if _, err := tx.Exec(
			`INSERT INTO rank_changes (user_id, actor_id, type, from_role_id, to_role_id, reason, created_at)
			 VALUES (?, ?, 'change', ?, ?, ?, ?)`,
			target.ID, actor.ID, oldRoleID, newRole.ID, "Durch Administration geändert", database.Now(),
		); err != nil {
			tx.Rollback()
			httpx.WriteError(w, http.StatusInternalServerError, "Benutzer konnte nicht gespeichert werden")
			return
		}
	}
	if err := tx.Commit(); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Benutzer konnte nicht gespeichert werden")
		return
	}
	if !active {
		s.Auth.DeleteUserSessions(target.ID)
		s.DB.Exec(`DELETE FROM login_challenges WHERE user_id = ?`, target.ID)
	}
	if roleChanged {
		s.Notify.Notify(target.ID, "Deine Rolle wurde geändert", fmt.Sprintf("Du bist jetzt %s.", newRole.Name), "info", "/settings")
	}
	action := "Benutzer aktualisiert"
	if roleChanged {
		action = "Rolle geändert"
	}
	s.audit(actor.ID, "user.update", "user", fmt.Sprint(target.ID), action+" ("+target.Username+")")
	updated, _ := database.GetUserByID(s.DB, target.ID)
	httpx.WriteJSON(w, http.StatusOK, updated)
}

// handleSetPassword setzt ein Passwort als Administrator neu.
func (s *Server) handleSetPassword(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	target, err := database.GetUserByID(s.DB, id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Benutzer nicht gefunden")
		return
	}
	if !isAdministrator(actor) && actor.RoleLevel <= target.RoleLevel {
		httpx.WriteError(w, http.StatusForbidden, "Du kannst keinen Benutzer auf oder über deinem eigenen Rang bearbeiten")
		return
	}
	var request struct {
		Password string `json:"password"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 16<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	if len(request.Password) < 8 || len(request.Password) > 128 {
		httpx.WriteError(w, http.StatusBadRequest, "Das Passwort muss mindestens 8 Zeichen lang sein")
		return
	}
	hash, err := auth.HashPassword(request.Password)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Passwort konnte nicht gespeichert werden")
		return
	}
	if _, err := s.DB.Exec(`UPDATE users SET password_hash = ? WHERE id = ?`, hash, target.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Passwort konnte nicht gespeichert werden")
		return
	}
	s.Auth.DeleteUserSessions(target.ID)
	s.DB.Exec(`DELETE FROM login_challenges WHERE user_id = ?`, target.ID)
	s.Notify.Notify(target.ID, "Passwort zurückgesetzt", "Ein Administrator hat dein Passwort zurückgesetzt. Bitte melde dich neu an.", "warning", "/settings")
	s.audit(actor.ID, "user.password_reset", "user", fmt.Sprint(target.ID), "Passwort zurückgesetzt ("+target.Username+")")
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func boolToInt(value bool) int {
	if value {
		return 1
	}
	return 0
}
