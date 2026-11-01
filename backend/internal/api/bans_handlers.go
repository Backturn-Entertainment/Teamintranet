package api

import (
	"database/sql"
	"fmt"
	"net/http"
	"time"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
	"teamintranet/backend/internal/notify"
)

// Ban ist eine Sperre mit optionalem Ablaufdatum.
type Ban struct {
	ID            int64  `json:"id"`
	UserID        int64  `json:"userId"`
	UserName      string `json:"userName"`
	UserAvatar    string `json:"userAvatar"`
	ModeratorID   int64  `json:"moderatorId"`
	ModeratorName string `json:"moderatorName"`
	Reason        string `json:"reason"`
	ExpiresAt     string `json:"expiresAt"`
	Active        bool   `json:"active"`
	LiftedByName  string `json:"liftedByName"`
	LiftedAt      string `json:"liftedAt"`
	CreatedAt     string `json:"createdAt"`
}

const banSelect = `SELECT b.id, b.user_id, u.display_name, u.avatar, b.moderator_id,
	m.display_name, b.reason, b.expires_at, b.active,
	COALESCE(l.display_name, ''), b.lifted_at, b.created_at
	FROM bans b
	JOIN users u ON u.id = b.user_id
	JOIN users m ON m.id = b.moderator_id
	LEFT JOIN users l ON l.id = b.lifted_by`

func scanBan(row interface{ Scan(dest ...any) error }) (*Ban, error) {
	var ban Ban
	var expiresAt, liftedAt sql.NullString
	var active int
	err := row.Scan(
		&ban.ID, &ban.UserID, &ban.UserName, &ban.UserAvatar,
		&ban.ModeratorID, &ban.ModeratorName, &ban.Reason, &expiresAt,
		&active, &ban.LiftedByName, &liftedAt, &ban.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	ban.Active = active == 1
	if expiresAt.Valid {
		ban.ExpiresAt = expiresAt.String
	}
	if liftedAt.Valid {
		ban.LiftedAt = liftedAt.String
	}
	return &ban, nil
}

func (s *Server) getBan(id int64) (*Ban, error) {
	return scanBan(s.DB.QueryRow(banSelect+` WHERE b.id = ?`, id))
}

// handleListBans liefert die Ban-Historie.
func (s *Server) handleListBans(w http.ResponseWriter, r *http.Request, user *model.User) {
	rows, err := s.DB.Query(banSelect + ` ORDER BY b.active DESC, b.created_at DESC LIMIT 500`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Bans konnten nicht geladen werden")
		return
	}
	defer rows.Close()
	items := []*Ban{}
	for rows.Next() {
		ban, err := scanBan(rows)
		if err == nil {
			items = append(items, ban)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}

// handleCreateBan sperrt einen Account und beendet alle Sessions sofort.
func (s *Server) handleCreateBan(w http.ResponseWriter, r *http.Request, actor *model.User) {
	var request struct {
		UserID        int64  `json:"userId"`
		Reason        string `json:"reason"`
		DurationHours int    `json:"durationHours"`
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
		httpx.WriteError(w, http.StatusForbidden, "Du kannst nur Mitglieder mit niedrigerem Rang sperren")
		return
	}
	if s.refreshBan(target).IsBanned {
		httpx.WriteError(w, http.StatusConflict, "Dieser Account ist bereits gesperrt")
		return
	}
	reason, err := httpx.ClampText(request.Reason, 500)
	if err != nil || len([]rune(reason)) < 3 {
		httpx.WriteError(w, http.StatusBadRequest, "Bitte gib einen Grund mit mindestens 3 Zeichen an")
		return
	}
	if request.DurationHours < 0 || request.DurationHours > 87600 {
		httpx.WriteError(w, http.StatusBadRequest, "Ungültige Bandauer")
		return
	}

	var expires any
	var expiresAt string
	if request.DurationHours > 0 {
		expiry := time.Now().UTC().Add(time.Duration(request.DurationHours) * time.Hour)
		expiresAt = expiry.Format(time.RFC3339)
		expires = expiresAt
	}
	tx, err := s.DB.Begin()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Ban konnte nicht erstellt werden")
		return
	}
	result, err := tx.Exec(
		`INSERT INTO bans (user_id, moderator_id, reason, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`,
		target.ID, actor.ID, reason, expires, database.Now(),
	)
	if err != nil {
		tx.Rollback()
		httpx.WriteError(w, http.StatusInternalServerError, "Ban konnte nicht erstellt werden")
		return
	}
	id, _ := result.LastInsertId()
	if _, err := tx.Exec(
		`UPDATE users SET is_banned = 1, ban_reason = ?, ban_until = ? WHERE id = ?`,
		reason, expires, target.ID,
	); err != nil {
		tx.Rollback()
		httpx.WriteError(w, http.StatusInternalServerError, "Ban konnte nicht angewendet werden")
		return
	}
	if err := tx.Commit(); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Ban konnte nicht angewendet werden")
		return
	}
	s.Auth.DeleteUserSessions(target.ID)
	s.DB.Exec(`DELETE FROM login_challenges WHERE user_id = ?`, target.ID)
	s.Notify.Notify(target.ID, "Account gesperrt", reason, "danger", "")
	s.Notify.DiscordNotify(
		"Account gesperrt",
		fmt.Sprintf("%s wurde von %s gesperrt (%s)\nGrund: %s", describeUser(target), describeUser(actor), banDescription(reason, expiresAt), reason),
		notify.ColorDanger,
	)
	s.audit(actor.ID, "ban.create", "user", fmt.Sprint(target.ID), "Ban für "+target.Username)
	created, _ := s.getBan(id)
	httpx.WriteJSON(w, http.StatusCreated, created)
}

// handleLiftBan hebt eine aktive Sperre auf.
func (s *Server) handleLiftBan(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	ban, err := s.getBan(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Ban nicht gefunden")
		return
	}
	if !ban.Active {
		httpx.WriteError(w, http.StatusBadRequest, "Dieser Ban ist bereits inaktiv")
		return
	}
	if _, err := s.DB.Exec(
		`UPDATE bans SET active = 0, lifted_by = ?, lifted_at = ? WHERE id = ?`,
		actor.ID, database.Now(), id,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Ban konnte nicht aufgehoben werden")
		return
	}
	var remaining int
	s.DB.QueryRow(`SELECT COUNT(*) FROM bans WHERE user_id = ? AND active = 1`, ban.UserID).Scan(&remaining)
	if remaining == 0 {
		s.DB.Exec(`UPDATE users SET is_banned = 0, ban_reason = '', ban_until = NULL WHERE id = ?`, ban.UserID)
	}
	s.Notify.Notify(ban.UserID, "Sperre aufgehoben", "Deine Sperre wurde von "+describeUser(actor)+" aufgehoben.", "success", "/dashboard")
	s.Notify.DiscordNotify("Sperre aufgehoben", describeUser(actor)+" hat eine Sperre aufgehoben.", notify.ColorSuccess)
	s.audit(actor.ID, "ban.lift", "user", fmt.Sprint(ban.UserID), "Ban aufgehoben")
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
