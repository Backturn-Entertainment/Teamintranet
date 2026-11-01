package api

import (
	"fmt"
	"net/http"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
	"teamintranet/backend/internal/notify"
)

// NewsItem ist die angereicherte Darstellung einer Neuigkeit.
type NewsItem struct {
	ID              int64  `json:"id"`
	Title           string `json:"title"`
	Body            string `json:"body"`
	Pinned          bool   `json:"pinned"`
	AuthorID        int64  `json:"authorId"`
	AuthorName      string `json:"authorName"`
	AuthorAvatar    string `json:"authorAvatar"`
	AuthorRoleColor string `json:"authorRoleColor"`
	CreatedAt       string `json:"createdAt"`
	UpdatedAt       string `json:"updatedAt"`
}

const newsSelect = `SELECT n.id, n.title, n.body, n.pinned, n.author_id,
	u.display_name, u.avatar, r.color, n.created_at, n.updated_at
	FROM news n JOIN users u ON u.id = n.author_id JOIN roles r ON r.id = u.role_id`

func scanNews(row interface{ Scan(dest ...any) error }) (*NewsItem, error) {
	var item NewsItem
	var pinned int
	err := row.Scan(
		&item.ID, &item.Title, &item.Body, &pinned, &item.AuthorID,
		&item.AuthorName, &item.AuthorAvatar, &item.AuthorRoleColor,
		&item.CreatedAt, &item.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	item.Pinned = pinned == 1
	return &item, nil
}

func (s *Server) queryNews(limit int) ([]*NewsItem, error) {
	query := newsSelect + ` ORDER BY n.pinned DESC, n.created_at DESC`
	arguments := []any{}
	if limit > 0 {
		query += ` LIMIT ?`
		arguments = append(arguments, limit)
	}
	rows, err := s.DB.Query(query, arguments...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := []*NewsItem{}
	for rows.Next() {
		item, err := scanNews(rows)
		if err == nil {
			items = append(items, item)
		}
	}
	return items, rows.Err()
}

func (s *Server) getNews(id int64) (*NewsItem, error) {
	return scanNews(s.DB.QueryRow(newsSelect+` WHERE n.id = ?`, id))
}

// handleListNews liefert alle Neuigkeiten, angepinnte zuerst.
func (s *Server) handleListNews(w http.ResponseWriter, r *http.Request, user *model.User) {
	items, err := s.queryNews(0)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Neuigkeiten konnten nicht geladen werden")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}

// handleCreateNews veröffentlicht eine Neuigkeit und benachrichtigt das Team.
func (s *Server) handleCreateNews(w http.ResponseWriter, r *http.Request, actor *model.User) {
	var request struct {
		Title  string `json:"title"`
		Body   string `json:"body"`
		Pinned bool   `json:"pinned"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 128<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	title, err := httpx.ClampText(request.Title, 140)
	if err != nil || len([]rune(title)) < 4 {
		httpx.WriteError(w, http.StatusBadRequest, "Der Titel muss zwischen 4 und 140 Zeichen lang sein")
		return
	}
	body, err := httpx.ClampText(request.Body, 20000)
	if err != nil || body == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Der Text darf nicht leer sein")
		return
	}
	now := database.Now()
	result, err := s.DB.Exec(
		`INSERT INTO news (title, body, author_id, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
		title, body, actor.ID, boolToInt(request.Pinned), now, now,
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Neuigkeit konnte nicht erstellt werden")
		return
	}
	id, _ := result.LastInsertId()
	item, _ := s.getNews(id)
	s.audit(actor.ID, "news.create", "news", fmt.Sprint(id), "Neuigkeit erstellt: "+title)
	s.Notify.NotifyAll(actor.ID, "Neue Neuigkeit", title, "info", "/news")
	s.Notify.DiscordNotify("Neue Neuigkeit: "+title, describeUser(actor)+"\n\n"+excerpt(body, 300), notify.ColorInfo)
	httpx.WriteJSON(w, http.StatusCreated, item)
}

// handleUpdateNews erlaubt das Bearbeiten von Titel, Text und Pinning.
func (s *Server) handleUpdateNews(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	item, err := s.getNews(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Neuigkeit nicht gefunden")
		return
	}
	var request struct {
		Title  *string `json:"title"`
		Body   *string `json:"body"`
		Pinned *bool   `json:"pinned"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 128<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	if request.Title != nil {
		title, err := httpx.ClampText(*request.Title, 140)
		if err != nil || len([]rune(title)) < 4 {
			httpx.WriteError(w, http.StatusBadRequest, "Der Titel muss zwischen 4 und 140 Zeichen lang sein")
			return
		}
		item.Title = title
	}
	if request.Body != nil {
		body, err := httpx.ClampText(*request.Body, 20000)
		if err != nil || body == "" {
			httpx.WriteError(w, http.StatusBadRequest, "Der Text darf nicht leer sein")
			return
		}
		item.Body = body
	}
	if request.Pinned != nil {
		item.Pinned = *request.Pinned
	}
	if _, err := s.DB.Exec(
		`UPDATE news SET title = ?, body = ?, pinned = ?, updated_at = ? WHERE id = ?`,
		item.Title, item.Body, boolToInt(item.Pinned), database.Now(), item.ID,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Neuigkeit konnte nicht gespeichert werden")
		return
	}
	s.audit(actor.ID, "news.update", "news", fmt.Sprint(item.ID), "Neuigkeit bearbeitet: "+item.Title)
	updated, _ := s.getNews(item.ID)
	httpx.WriteJSON(w, http.StatusOK, updated)
}

// handleDeleteNews entfernt eine Neuigkeit dauerhaft.
func (s *Server) handleDeleteNews(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	item, err := s.getNews(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Neuigkeit nicht gefunden")
		return
	}
	if _, err := s.DB.Exec(`DELETE FROM news WHERE id = ?`, id); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Neuigkeit konnte nicht gelöscht werden")
		return
	}
	s.audit(actor.ID, "news.delete", "news", fmt.Sprint(id), "Neuigkeit gelöscht: "+item.Title)
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// excerpt kürzt lange Texte für Discord-Benachrichtigungen.
func excerpt(text string, limit int) string {
	runes := []rune(text)
	if len(runes) <= limit {
		return text
	}
	return string(runes[:limit]) + "…"
}
