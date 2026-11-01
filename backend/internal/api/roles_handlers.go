package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// handleListRoles liefert alle Rollen inklusive Benutzeranzahl.
func (s *Server) handleListRoles(w http.ResponseWriter, r *http.Request, user *model.User) {
	roles, err := database.ListRoles(s.DB)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Rollen konnten nicht geladen werden")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": roles})
}

// handleListPermissions gibt den Berechtigungskatalog für die Rollen-Matrix aus.
func (s *Server) handleListPermissions(w http.ResponseWriter, r *http.Request, user *model.User) {
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": model.PermissionCatalog})
}

// handleCreateRole legt eine neue, nicht-systemische Rolle an.
func (s *Server) handleCreateRole(w http.ResponseWriter, r *http.Request, actor *model.User) {
	var request roleRequest
	if err := httpx.DecodeJSON(w, r, &request, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	prepared, err := s.validateRoleRequest(actor, request, 0)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	result, err := s.DB.Exec(
		`INSERT INTO roles (name, color, level, permissions, is_system) VALUES (?, ?, ?, ?, 0)`,
		prepared.Name, prepared.Color, prepared.Level, prepared.PermissionsJSON,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Rolle konnte nicht erstellt werden")
		return
	}
	id, _ := result.LastInsertId()
	s.audit(actor.ID, "role.create", "role", fmt.Sprint(id), "Rolle "+prepared.Name+" erstellt")
	role, _ := database.GetRoleByID(s.DB, id)
	httpx.WriteJSON(w, http.StatusCreated, role)
}

// handleUpdateRole ändert Name, Farbe, Rang und Berechtigungen einer Rolle.
func (s *Server) handleUpdateRole(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	role, err := database.GetRoleByID(s.DB, id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Rolle nicht gefunden")
		return
	}
	if role.IsSystem {
		httpx.WriteError(w, http.StatusBadRequest, "Die Administrator-Rolle ist geschützt")
		return
	}
	if !isAdministrator(actor) && role.Level >= actor.RoleLevel {
		httpx.WriteError(w, http.StatusForbidden, "Du kannst diese Rolle nicht bearbeiten")
		return
	}
	var request roleRequest
	if err := httpx.DecodeJSON(w, r, &request, 64<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	prepared, err := s.validateRoleRequest(actor, request, role.ID)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	if _, err := s.DB.Exec(
		`UPDATE roles SET name = ?, color = ?, level = ?, permissions = ? WHERE id = ?`,
		prepared.Name, prepared.Color, prepared.Level, prepared.PermissionsJSON, role.ID,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Rolle konnte nicht gespeichert werden")
		return
	}
	s.audit(actor.ID, "role.update", "role", fmt.Sprint(role.ID), "Rolle "+prepared.Name+" aktualisiert")
	updated, _ := database.GetRoleByID(s.DB, role.ID)
	httpx.WriteJSON(w, http.StatusOK, updated)
}

// handleDeleteRole entfernt nur unbenutzte, nicht-systemische Rollen.
func (s *Server) handleDeleteRole(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	role, err := database.GetRoleByID(s.DB, id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Rolle nicht gefunden")
		return
	}
	if role.IsSystem {
		httpx.WriteError(w, http.StatusBadRequest, "Die Administrator-Rolle ist geschützt")
		return
	}
	if !isAdministrator(actor) && role.Level >= actor.RoleLevel {
		httpx.WriteError(w, http.StatusForbidden, "Du kannst diese Rolle nicht löschen")
		return
	}
	if role.UserCount > 0 {
		httpx.WriteError(w, http.StatusConflict, "Diese Rolle ist noch Benutzern zugewiesen")
		return
	}
	if _, err := s.DB.Exec(`DELETE FROM roles WHERE id = ?`, role.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Rolle konnte nicht gelöscht werden")
		return
	}
	s.audit(actor.ID, "role.delete", "role", fmt.Sprint(role.ID), "Rolle "+role.Name+" gelöscht")
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

type roleRequest struct {
	Name        string   `json:"name"`
	Color       string   `json:"color"`
	Level       int      `json:"level"`
	Permissions []string `json:"permissions"`
}

type preparedRole struct {
	Name            string
	Color           string
	Level           int
	PermissionsJSON string
}

// validateRoleRequest prüft Eingaben und verhindert Rechte-Eskalation.
func (s *Server) validateRoleRequest(actor *model.User, request roleRequest, existingID int64) (*preparedRole, error) {
	name, err := httpx.ClampText(request.Name, 40)
	if err != nil || len([]rune(name)) < 2 {
		return nil, fmt.Errorf("Der Rollenname muss zwischen 2 und 40 Zeichen lang sein")
	}
	if !httpx.ValidColor(request.Color) {
		return nil, fmt.Errorf("Bitte gib eine gültige Hex-Farbe an")
	}
	if request.Level < 1 || request.Level >= 100 {
		return nil, fmt.Errorf("Der Rang muss zwischen 1 und 99 liegen")
	}
	if !isAdministrator(actor) && request.Level >= actor.RoleLevel {
		return nil, fmt.Errorf("Der Rang muss unter deinem eigenen Rang liegen")
	}
	if len(request.Permissions) > len(model.PermissionCatalog) {
		return nil, fmt.Errorf("Zu viele Berechtigungen")
	}

	seen := map[string]bool{}
	permissions := make([]string, 0, len(request.Permissions))
	for _, permission := range request.Permissions {
		if permission == "*" {
			return nil, fmt.Errorf("Wildcard-Berechtigungen sind nur der Administrator-Rolle vorbehalten")
		}
		if !model.ValidPermissions[permission] {
			return nil, fmt.Errorf("Unbekannte Berechtigung: %s", permission)
		}
		if !isAdministrator(actor) && !model.HasPermission(actor.Permissions, permission) {
			return nil, fmt.Errorf("Du kannst keine Berechtigung vergeben, die du selbst nicht besitzt")
		}
		if !seen[permission] {
			permissions = append(permissions, permission)
			seen[permission] = true
		}
	}

	var duplicate int64
	s.DB.QueryRow(`SELECT id FROM roles WHERE name = ? AND id != ?`, name, existingID).Scan(&duplicate)
	if duplicate > 0 {
		return nil, fmt.Errorf("Eine Rolle mit diesem Namen existiert bereits")
	}

	encoded, _ := json.Marshal(permissions)
	return &preparedRole{
		Name:            name,
		Color:           strings.ToUpper(request.Color),
		Level:           request.Level,
		PermissionsJSON: string(encoded),
	}, nil
}
