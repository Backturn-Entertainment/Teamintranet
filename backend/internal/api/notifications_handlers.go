package api

import (
	"net/http"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// Notification ist ein Eintrag in der Glocke.
type Notification struct {
	ID        int64  `json:"id"`
	Title     string `json:"title"`
	Body      string `json:"body"`
	Kind      string `json:"kind"`
	Link      string `json:"link"`
	Read      bool   `json:"read"`
	CreatedAt string `json:"createdAt"`
}

// handleListNotifications liefert die letzten 40 Meldungen.
func (s *Server) handleListNotifications(w http.ResponseWriter, r *http.Request, user *model.User) {
	rows, err := s.DB.Query(
		`SELECT id, title, body, kind, link, read, created_at
		 FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`, user.ID,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Benachrichtigungen konnten nicht geladen werden")
		return
	}
	defer rows.Close()
	items := []*Notification{}
	for rows.Next() {
		var item Notification
		var read int
		if err := rows.Scan(&item.ID, &item.Title, &item.Body, &item.Kind, &item.Link, &read, &item.CreatedAt); err == nil {
			item.Read = read == 1
			items = append(items, &item)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"items":  items,
		"unread": database.UnreadCount(s.DB, user.ID),
	})
}

// handleReadNotification markiert eine einzelne Meldung als gelesen.
func (s *Server) handleReadNotification(w http.ResponseWriter, r *http.Request, user *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	if _, err := s.DB.Exec(`UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?`, id, user.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Benachrichtigung konnte nicht aktualisiert werden")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// handleReadAllNotifications leert den Zähler in der Glocke.
func (s *Server) handleReadAllNotifications(w http.ResponseWriter, r *http.Request, user *model.User) {
	if _, err := s.DB.Exec(`UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0`, user.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Benachrichtigungen konnten nicht aktualisiert werden")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
