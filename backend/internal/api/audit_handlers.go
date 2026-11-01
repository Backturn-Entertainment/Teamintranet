package api

import (
	"net/http"

	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// AuditEntry ist eine Zeile im Aktivitätsprotokoll.
type AuditEntry struct {
	ID         int64  `json:"id"`
	ActorID    int64  `json:"actorId"`
	ActorName  string `json:"actorName"`
	Action     string `json:"action"`
	TargetType string `json:"targetType"`
	TargetID   string `json:"targetId"`
	Details    string `json:"details"`
	CreatedAt  string `json:"createdAt"`
}

const auditSelect = `SELECT a.id, COALESCE(a.actor_id, 0), COALESCE(u.display_name, 'System'),
	a.action, a.target_type, a.target_id, a.details, a.created_at
	FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id`

func (s *Server) queryAudit(limit int) ([]*AuditEntry, error) {
	rows, err := s.DB.Query(auditSelect+` ORDER BY a.created_at DESC LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []*AuditEntry{}
	for rows.Next() {
		var entry AuditEntry
		if err := rows.Scan(
			&entry.ID, &entry.ActorID, &entry.ActorName, &entry.Action,
			&entry.TargetType, &entry.TargetID, &entry.Details, &entry.CreatedAt,
		); err == nil {
			items = append(items, &entry)
		}
	}
	return items, rows.Err()
}

// handleListAudit zeigt die letzten 100 Protokolleinträge.
func (s *Server) handleListAudit(w http.ResponseWriter, r *http.Request, user *model.User) {
	items, err := s.queryAudit(100)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Protokoll konnte nicht geladen werden")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}
