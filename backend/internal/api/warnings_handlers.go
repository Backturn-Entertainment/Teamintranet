package api

import (
	"database/sql"
	"fmt"
	"net/http"
	"strings"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
	"teamintranet/backend/internal/notify"
)

// Warning ist eine Verwarnung inklusive lesbarer Namen für die Tabelle.
type Warning struct {
	ID            int64  `json:"id"`
	UserID        int64  `json:"userId"`
	UserName      string `json:"userName"`
	UserAvatar    string `json:"userAvatar"`
	ModeratorID   int64  `json:"moderatorId"`
	ModeratorName string `json:"moderatorName"`
	Reason        string `json:"reason"`
	Severity      string `json:"severity"`
	Points        int    `json:"points"`
	Active        bool   `json:"active"`
	RevokedByName string `json:"revokedByName"`
	RevokedAt     string `json:"revokedAt"`
	CreatedAt     string `json:"createdAt"`
}

var warningSeverities = map[string]int{"low": 1, "medium": 3, "high": 5}

const warningSelect = `SELECT w.id, w.user_id, u.display_name, u.avatar, w.moderator_id,
	m.display_name, w.reason, w.severity, w.points, w.active,
	COALESCE(r.display_name, ''), w.revoked_at, w.created_at
	FROM warnings w
	JOIN users u ON u.id = w.user_id
	JOIN users m ON m.id = w.moderator_id
	LEFT JOIN users r ON r.id = w.revoked_by`

func scanWarning(row interface{ Scan(dest ...any) error }) (*Warning, error) {
	var warning Warning
	var active int
	var revokedAt sql.NullString
	err := row.Scan(
		&warning.ID, &warning.UserID, &warning.UserName, &warning.UserAvatar,
		&warning.ModeratorID, &warning.ModeratorName, &warning.Reason,
		&warning.Severity, &warning.Points, &active, &warning.RevokedByName,
		&revokedAt, &warning.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	warning.Active = active == 1
	if revokedAt.Valid {
		warning.RevokedAt = revokedAt.String
	}
	return &warning, nil
}

func (s *Server) getWarning(id int64) (*Warning, error) {
	return scanWarning(s.DB.QueryRow(warningSelect+` WHERE w.id = ?`, id))
}

// handleListWarnings liefert alle Verwarnungen für die Moderationstabelle.
func (s *Server) handleListWarnings(w http.ResponseWriter, r *http.Request, user *model.User) {
	rows, err := s.DB.Query(warningSelect + ` ORDER BY w.created_at DESC LIMIT 500`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Verwarnungen konnten nicht geladen werden")
		return
	}
	defer rows.Close()
	items := []*Warning{}
	for rows.Next() {
		warning, err := scanWarning(rows)
		if err == nil {
			items = append(items, warning)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}

// handleCreateWarning erstellt eine Verwarnung und benachrichtigt das Mitglied.
func (s *Server) handleCreateWarning(w http.ResponseWriter, r *http.Request, actor *model.User) {
	var request struct {
		UserID   int64  `json:"userId"`
		Reason   string `json:"reason"`
		Severity string `json:"severity"`
		Points   int    `json:"points"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 32<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	target, err := database.GetUserByID(s.DB, request.UserID)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Benutzer nicht gefunden")
		return
	}
	if !canManageUser(actor, target) {
		httpx.WriteError(w, http.StatusForbidden, "Du kannst nur Mitglieder mit niedrigerem Rang verwarnen")
		return
	}
	reason, err := httpx.ClampText(request.Reason, 500)
	if err != nil || len([]rune(reason)) < 3 {
		httpx.WriteError(w, http.StatusBadRequest, "Bitte gib einen Grund mit mindestens 3 Zeichen an")
		return
	}
	severity := strings.ToLower(strings.TrimSpace(request.Severity))
	defaultPoints, ok := warningSeverities[severity]
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Ungültige Schweregrad-Auswahl")
		return
	}
	if request.Points == 0 {
		request.Points = defaultPoints
	}
	if request.Points < 1 || request.Points > 100 {
		httpx.WriteError(w, http.StatusBadRequest, "Punkte müssen zwischen 1 und 100 liegen")
		return
	}

	result, err := s.DB.Exec(
		`INSERT INTO warnings (user_id, moderator_id, reason, severity, points, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
		target.ID, actor.ID, reason, severity, request.Points, database.Now(),
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Verwarnung konnte nicht erstellt werden")
		return
	}
	id, _ := result.LastInsertId()
	s.Notify.Notify(target.ID, "Verwarnung erhalten", reason, "warning", "/moderation")
	s.Notify.DiscordNotify(
		"Neue Verwarnung",
		fmt.Sprintf("%s wurde von %s verwarnt (%s, %d Punkte)\n%s", describeUser(target), describeUser(actor), severity, request.Points, reason),
		notify.ColorWarning,
	)
	s.audit(actor.ID, "warning.create", "warning", fmt.Sprint(id), "Verwarnung für "+target.Username)
	created, _ := s.getWarning(id)
	httpx.WriteJSON(w, http.StatusCreated, created)
}

// handleRevokeWarning widerruft eine Verwarnung, löscht sie aber nicht.
func (s *Server) handleRevokeWarning(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	warning, err := s.getWarning(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Verwarnung nicht gefunden")
		return
	}
	if !warning.Active {
		httpx.WriteError(w, http.StatusBadRequest, "Diese Verwarnung ist bereits inaktiv")
		return
	}
	target, err := database.GetUserByID(s.DB, warning.UserID)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Benutzer nicht gefunden")
		return
	}
	if !isAdministrator(actor) && (target.ID == actor.ID || target.RoleLevel >= actor.RoleLevel) {
		httpx.WriteError(w, http.StatusForbidden, "Du kannst diese Verwarnung nicht widerrufen")
		return
	}
	if _, err := s.DB.Exec(
		`UPDATE warnings SET active = 0, revoked_by = ?, revoked_at = ? WHERE id = ?`,
		actor.ID, database.Now(), id,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Verwarnung konnte nicht widerrufen werden")
		return
	}
	s.Notify.Notify(warning.UserID, "Verwarnung widerrufen", "Deine Verwarnung wurde von "+describeUser(actor)+" widerrufen.", "success", "/moderation")
	s.Notify.DiscordNotify("Verwarnung widerrufen", describeUser(actor)+" hat eine Verwarnung widerrufen.", notify.ColorSuccess)
	s.audit(actor.ID, "warning.revoke", "warning", fmt.Sprint(id), "Verwarnung widerrufen")
	updated, _ := s.getWarning(id)
	httpx.WriteJSON(w, http.StatusOK, updated)
}
