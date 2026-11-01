package api

import (
	"fmt"
	"net/http"
	"strings"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// Project ist ein internes Projekt mit Fortschritt und Status.
type Project struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Status      string `json:"status"`
	Progress    int    `json:"progress"`
	Link        string `json:"link"`
	OwnerID     int64  `json:"ownerId"`
	OwnerName   string `json:"ownerName"`
	OwnerAvatar string `json:"ownerAvatar"`
	CreatedAt   string `json:"createdAt"`
}

var projectStatuses = map[string]bool{
	"active": true, "paused": true, "completed": true, "archived": true,
}

const projectSelect = `SELECT p.id, p.name, p.description, p.status, p.progress, p.link,
	p.owner_id, COALESCE(u.display_name, 'Team'), COALESCE(u.avatar, ''), p.created_at
	FROM projects p LEFT JOIN users u ON u.id = p.owner_id`

func scanProject(row interface{ Scan(dest ...any) error }) (*Project, error) {
	var project Project
	err := row.Scan(
		&project.ID, &project.Name, &project.Description, &project.Status,
		&project.Progress, &project.Link, &project.OwnerID, &project.OwnerName,
		&project.OwnerAvatar, &project.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &project, nil
}

func (s *Server) queryProjects(limit int, activeOnly bool) ([]*Project, error) {
	query := projectSelect
	if activeOnly {
		query += ` WHERE p.status = 'active'`
	}
	query += ` ORDER BY CASE p.status WHEN 'active' THEN 0 WHEN 'paused' THEN 1
		WHEN 'completed' THEN 2 ELSE 3 END, p.created_at DESC`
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

	projects := []*Project{}
	for rows.Next() {
		project, err := scanProject(rows)
		if err == nil {
			projects = append(projects, project)
		}
	}
	return projects, rows.Err()
}

func (s *Server) getProject(id int64) (*Project, error) {
	return scanProject(s.DB.QueryRow(projectSelect+` WHERE p.id = ?`, id))
}

// handleListProjects liefert alle Projekte für Dashboard und Verwaltung.
func (s *Server) handleListProjects(w http.ResponseWriter, r *http.Request, user *model.User) {
	projects, err := s.queryProjects(0, false)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Projekte konnten nicht geladen werden")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": projects})
}

// handleCreateProject erstellt ein Projekt.
func (s *Server) handleCreateProject(w http.ResponseWriter, r *http.Request, actor *model.User) {
	var request projectRequest
	if err := httpx.DecodeJSON(w, r, &request, 32<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	project, err := validateProject(request)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	result, err := s.DB.Exec(
		`INSERT INTO projects (name, description, status, progress, link, owner_id, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		project.Name, project.Description, project.Status, project.Progress,
		project.Link, actor.ID, database.Now(),
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Projekt konnte nicht erstellt werden")
		return
	}
	id, _ := result.LastInsertId()
	s.audit(actor.ID, "project.create", "project", fmt.Sprint(id), "Projekt erstellt: "+project.Name)
	created, _ := s.getProject(id)
	httpx.WriteJSON(w, http.StatusCreated, created)
}

// handleUpdateProject aktualisiert alle Projektfelder.
func (s *Server) handleUpdateProject(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	if _, err := s.getProject(id); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Projekt nicht gefunden")
		return
	}
	var request projectRequest
	if err := httpx.DecodeJSON(w, r, &request, 32<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	project, err := validateProject(request)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	if _, err := s.DB.Exec(
		`UPDATE projects SET name = ?, description = ?, status = ?, progress = ?, link = ? WHERE id = ?`,
		project.Name, project.Description, project.Status, project.Progress, project.Link, id,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Projekt konnte nicht gespeichert werden")
		return
	}
	s.audit(actor.ID, "project.update", "project", fmt.Sprint(id), "Projekt aktualisiert: "+project.Name)
	updated, _ := s.getProject(id)
	httpx.WriteJSON(w, http.StatusOK, updated)
}

// handleDeleteProject entfernt ein Projekt.
func (s *Server) handleDeleteProject(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	project, err := s.getProject(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Projekt nicht gefunden")
		return
	}
	if _, err := s.DB.Exec(`DELETE FROM projects WHERE id = ?`, id); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Projekt konnte nicht gelöscht werden")
		return
	}
	s.audit(actor.ID, "project.delete", "project", fmt.Sprint(id), "Projekt gelöscht: "+project.Name)
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

type projectRequest struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Status      string `json:"status"`
	Progress    int    `json:"progress"`
	Link        string `json:"link"`
}

// validateProject normalisiert und prüft alle Projektfelder.
func validateProject(request projectRequest) (*Project, error) {
	name, err := httpx.ClampText(request.Name, 80)
	if err != nil || len([]rune(name)) < 2 {
		return nil, fmt.Errorf("Der Projektname muss zwischen 2 und 80 Zeichen lang sein")
	}
	description, err := httpx.ClampText(request.Description, 1000)
	if err != nil {
		return nil, err
	}
	status := strings.ToLower(strings.TrimSpace(request.Status))
	if status == "" {
		status = "active"
	}
	if !projectStatuses[status] {
		return nil, fmt.Errorf("Unbekannter Projektstatus")
	}
	if request.Progress < 0 || request.Progress > 100 {
		return nil, fmt.Errorf("Der Fortschritt muss zwischen 0 und 100 liegen")
	}
	link := strings.TrimSpace(request.Link)
	if link != "" {
		if len(link) > 300 || (!strings.HasPrefix(link, "https://") && !strings.HasPrefix(link, "http://")) {
			return nil, fmt.Errorf("Der Projektlink muss mit http:// oder https:// beginnen")
		}
	}
	return &Project{
		Name: name, Description: description, Status: status,
		Progress: request.Progress, Link: link,
	}, nil
}
