package api

import (
	"fmt"
	"net/http"
	"sort"
	"strings"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
	"teamintranet/backend/internal/notify"
)

// RankChange dokumentiert Beförderungen und Degradierungen.
type RankChange struct {
	ID           int64  `json:"id"`
	UserID       int64  `json:"userId"`
	UserName     string `json:"userName"`
	UserAvatar   string `json:"userAvatar"`
	ActorID      int64  `json:"actorId"`
	ActorName    string `json:"actorName"`
	Type         string `json:"type"`
	FromRoleName string `json:"fromRoleName"`
	ToRoleName   string `json:"toRoleName"`
	Reason       string `json:"reason"`
	CreatedAt    string `json:"createdAt"`
}

const rankSelect = `SELECT rc.id, rc.user_id, u.display_name, u.avatar, rc.actor_id, a.display_name,
	rc.type, COALESCE(fr.name, '—'), tr.name, rc.reason, rc.created_at
	FROM rank_changes rc
	JOIN users u ON u.id = rc.user_id
	JOIN users a ON a.id = rc.actor_id
	JOIN roles tr ON tr.id = rc.to_role_id
	LEFT JOIN roles fr ON fr.id = rc.from_role_id`

func scanRankChange(row interface{ Scan(dest ...any) error }) (*RankChange, error) {
	var change RankChange
	err := row.Scan(
		&change.ID, &change.UserID, &change.UserName, &change.UserAvatar,
		&change.ActorID, &change.ActorName, &change.Type, &change.FromRoleName,
		&change.ToRoleName, &change.Reason, &change.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &change, nil
}

func (s *Server) getRankChange(id int64) (*RankChange, error) {
	return scanRankChange(s.DB.QueryRow(rankSelect+` WHERE rc.id = ?`, id))
}

// handleListRankChanges zeigt die letzten 100 Rangwechsel.
func (s *Server) handleListRankChanges(w http.ResponseWriter, r *http.Request, user *model.User) {
	rows, err := s.DB.Query(rankSelect + ` ORDER BY rc.created_at DESC LIMIT 100`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Rangwechsel konnten nicht geladen werden")
		return
	}
	defer rows.Close()
	items := []*RankChange{}
	for rows.Next() {
		change, err := scanRankChange(rows)
		if err == nil {
			items = append(items, change)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}

// handleCreateRankChange befördert oder degradiert ein Mitglied.
// Zielrang und eigener Rang werden serverseitig begrenzt, damit niemand
// Rechte über seinem eigenen Level vergeben kann.
func (s *Server) handleCreateRankChange(w http.ResponseWriter, r *http.Request, actor *model.User) {
	var request struct {
		UserID    int64  `json:"userId"`
		Direction string `json:"direction"`
		Reason    string `json:"reason"`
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
		httpx.WriteError(w, http.StatusForbidden, "Du kannst nur Mitglieder mit niedrigerem Rang bearbeiten")
		return
	}
	direction := strings.ToLower(strings.TrimSpace(request.Direction))
	if direction != "promote" && direction != "demote" {
		httpx.WriteError(w, http.StatusBadRequest, "Ungültige Richtung")
		return
	}
	reason, err := httpx.ClampText(request.Reason, 500)
	if err != nil || len([]rune(reason)) < 3 {
		httpx.WriteError(w, http.StatusBadRequest, "Bitte gib einen Grund mit mindestens 3 Zeichen an")
		return
	}

	roles, err := database.ListRoles(s.DB)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Rollen konnten nicht geladen werden")
		return
	}
	sort.Slice(roles, func(i, j int) bool { return roles[i].Level < roles[j].Level })

	var destination *model.Role
	for _, role := range roles {
		if role.Level >= 100 || role.Level >= actor.RoleLevel {
			continue
		}
		if direction == "promote" && role.Level > target.RoleLevel && destination == nil {
			destination = role
		}
		if direction == "demote" && role.Level < target.RoleLevel {
			if destination == nil || role.Level > destination.Level {
				destination = role
			}
		}
	}
	if destination == nil {
		httpx.WriteError(w, http.StatusBadRequest, "Kein passender Zielrang gefunden")
		return
	}

	tx, err := s.DB.Begin()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Rangwechsel konnte nicht gespeichert werden")
		return
	}
	if _, err := tx.Exec(`UPDATE users SET role_id = ? WHERE id = ?`, destination.ID, target.ID); err != nil {
		tx.Rollback()
		httpx.WriteError(w, http.StatusInternalServerError, "Rangwechsel konnte nicht gespeichert werden")
		return
	}
	result, err := tx.Exec(
		`INSERT INTO rank_changes (user_id, actor_id, type, from_role_id, to_role_id, reason, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		target.ID, actor.ID, direction, target.RoleID, destination.ID, reason, database.Now(),
	)
	if err != nil {
		tx.Rollback()
		httpx.WriteError(w, http.StatusInternalServerError, "Rangwechsel konnte nicht gespeichert werden")
		return
	}
	if err := tx.Commit(); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Rangwechsel konnte nicht gespeichert werden")
		return
	}
	id, _ := result.LastInsertId()

	label := "Beförderung"
	color := notify.ColorSuccess
	if direction == "demote" {
		label = "Degradierung"
		color = notify.ColorWarning
	}
	s.Notify.Notify(target.ID, label, fmt.Sprintf("Deine Rolle wurde auf %s geändert. Grund: %s", destination.Name, reason), "info", "/team")
	s.Notify.DiscordNotify(label, fmt.Sprintf("%s: %s → %s\nGrund: %s", describeUser(target), target.RoleName, destination.Name, reason), color)
	s.audit(actor.ID, "rank."+direction, "user", fmt.Sprint(target.ID), target.Username+" → "+destination.Name)
	change, _ := s.getRankChange(id)
	httpx.WriteJSON(w, http.StatusCreated, change)
}
