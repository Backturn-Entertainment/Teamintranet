package api

import (
	"database/sql"
	"fmt"
	"net/http"
	"strings"
	"time"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
	"teamintranet/backend/internal/notify"
)

// Vacation ist ein Urlaubsantrag inklusive Entscheider.
type Vacation struct {
	ID            int64  `json:"id"`
	UserID        int64  `json:"userId"`
	UserName      string `json:"userName"`
	UserAvatar    string `json:"userAvatar"`
	StartDate     string `json:"startDate"`
	EndDate       string `json:"endDate"`
	Reason        string `json:"reason"`
	Status        string `json:"status"`
	DecidedByName string `json:"decidedByName"`
	DecidedAt     string `json:"decidedAt"`
	CreatedAt     string `json:"createdAt"`
}

const vacationSelect = `SELECT v.id, v.user_id, u.display_name, u.avatar, v.start_date, v.end_date,
	v.reason, v.status, COALESCE(d.display_name, ''), v.decided_at, v.created_at
	FROM vacations v
	JOIN users u ON u.id = v.user_id
	LEFT JOIN users d ON d.id = v.decided_by`

func scanVacation(row interface{ Scan(dest ...any) error }) (*Vacation, error) {
	var vacation Vacation
	var decidedAt sql.NullString
	err := row.Scan(
		&vacation.ID, &vacation.UserID, &vacation.UserName, &vacation.UserAvatar,
		&vacation.StartDate, &vacation.EndDate, &vacation.Reason, &vacation.Status,
		&vacation.DecidedByName, &decidedAt, &vacation.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	if decidedAt.Valid {
		vacation.DecidedAt = decidedAt.String
	}
	return &vacation, nil
}

func (s *Server) getVacation(id int64) (*Vacation, error) {
	return scanVacation(s.DB.QueryRow(vacationSelect+` WHERE v.id = ?`, id))
}

// handleListVacations zeigt alle Anträge für den Teamkalender.
func (s *Server) handleListVacations(w http.ResponseWriter, r *http.Request, user *model.User) {
	rows, err := s.DB.Query(vacationSelect + ` ORDER BY v.created_at DESC LIMIT 300`)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Urlaubsanträge konnten nicht geladen werden")
		return
	}
	defer rows.Close()
	items := []*Vacation{}
	for rows.Next() {
		vacation, err := scanVacation(rows)
		if err == nil {
			items = append(items, vacation)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"items":     items,
		"canManage": model.HasPermission(user.Permissions, "team.vacations.manage"),
	})
}

// handleCreateVacation validiert Zeitraum und Überschneidungen.
func (s *Server) handleCreateVacation(w http.ResponseWriter, r *http.Request, user *model.User) {
	var request struct {
		StartDate string `json:"startDate"`
		EndDate   string `json:"endDate"`
		Reason    string `json:"reason"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 32<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	start, err := time.Parse("2006-01-02", strings.TrimSpace(request.StartDate))
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Ungültiges Startdatum")
		return
	}
	end, err := time.Parse("2006-01-02", strings.TrimSpace(request.EndDate))
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Ungültiges Enddatum")
		return
	}
	today := time.Now().Format("2006-01-02")
	if start.Format("2006-01-02") < today {
		httpx.WriteError(w, http.StatusBadRequest, "Der Urlaub darf nicht in der Vergangenheit beginnen")
		return
	}
	if end.Before(start) {
		httpx.WriteError(w, http.StatusBadRequest, "Das Enddatum muss nach dem Startdatum liegen")
		return
	}
	if end.Sub(start).Hours()/24 > 120 {
		httpx.WriteError(w, http.StatusBadRequest, "Der Urlaubszeitraum darf maximal 120 Tage umfassen")
		return
	}
	reason, err := httpx.ClampText(request.Reason, 500)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	var overlapping int
	s.DB.QueryRow(
		`SELECT COUNT(*) FROM vacations WHERE user_id = ? AND status IN ('pending', 'approved')
		 AND start_date <= ? AND end_date >= ?`,
		user.ID, request.EndDate, request.StartDate,
	).Scan(&overlapping)
	if overlapping > 0 {
		httpx.WriteError(w, http.StatusConflict, "Für diesen Zeitraum existiert bereits ein Urlaubsantrag")
		return
	}

	result, err := s.DB.Exec(
		`INSERT INTO vacations (user_id, start_date, end_date, reason, status, created_at)
		 VALUES (?, ?, ?, ?, 'pending', ?)`,
		user.ID, request.StartDate, request.EndDate, reason, database.Now(),
	)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Urlaubsantrag konnte nicht erstellt werden")
		return
	}
	id, _ := result.LastInsertId()
	s.Notify.NotifyPermission("team.vacations.manage", user.ID, "Neuer Urlaubsantrag",
		fmt.Sprintf("%s beantragt Urlaub vom %s bis %s.", describeUser(user), request.StartDate, request.EndDate),
		"info", "/team")
	s.Notify.DiscordNotify("Neuer Urlaubsantrag",
		fmt.Sprintf("%s: %s – %s\n%s", describeUser(user), request.StartDate, request.EndDate, reason),
		notify.ColorInfo)
	s.audit(user.ID, "vacation.create", "vacation", fmt.Sprint(id), "Urlaubsantrag erstellt")
	created, _ := s.getVacation(id)
	httpx.WriteJSON(w, http.StatusCreated, created)
}

// handleDecideVacation genehmigt oder lehnt einen offenen Antrag ab.
func (s *Server) handleDecideVacation(w http.ResponseWriter, r *http.Request, actor *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	vacation, err := s.getVacation(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Urlaubsantrag nicht gefunden")
		return
	}
	if vacation.Status != "pending" {
		httpx.WriteError(w, http.StatusBadRequest, "Dieser Antrag wurde bereits entschieden")
		return
	}
	if vacation.UserID == actor.ID {
		httpx.WriteError(w, http.StatusForbidden, "Du kannst deinen eigenen Urlaubsantrag nicht entscheiden")
		return
	}
	var request struct {
		Status string `json:"status"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 16<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	status := strings.ToLower(strings.TrimSpace(request.Status))
	if status != "approved" && status != "rejected" {
		httpx.WriteError(w, http.StatusBadRequest, "Ungültiger Status")
		return
	}
	if _, err := s.DB.Exec(
		`UPDATE vacations SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?`,
		status, actor.ID, database.Now(), id,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Antrag konnte nicht gespeichert werden")
		return
	}

	label := "Urlaubsantrag genehmigt"
	kind := "success"
	color := notify.ColorSuccess
	if status == "rejected" {
		label = "Urlaubsantrag abgelehnt"
		kind = "warning"
		color = notify.ColorWarning
	}
	s.Notify.Notify(vacation.UserID, label, fmt.Sprintf("%s – %s", vacation.StartDate, vacation.EndDate), kind, "/team")
	s.Notify.DiscordNotify(label,
		fmt.Sprintf("%s: %s – %s (entschieden von %s)", vacation.UserName, vacation.StartDate, vacation.EndDate, describeUser(actor)),
		color)
	s.audit(actor.ID, "vacation.decide", "vacation", fmt.Sprint(id), label+" ("+vacation.UserName+")")
	updated, _ := s.getVacation(id)
	httpx.WriteJSON(w, http.StatusOK, updated)
}

// handleDeleteVacation erlaubt das Zurückziehen eigener offener Anträge
// sowie das Aufräumen durch Manager.
func (s *Server) handleDeleteVacation(w http.ResponseWriter, r *http.Request, user *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	vacation, err := s.getVacation(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Urlaubsantrag nicht gefunden")
		return
	}
	manager := model.HasPermission(user.Permissions, "team.vacations.manage")
	if vacation.UserID != user.ID && !manager {
		httpx.WriteError(w, http.StatusForbidden, "Keine Berechtigung für diesen Antrag")
		return
	}
	if vacation.Status != "pending" && !manager {
		httpx.WriteError(w, http.StatusBadRequest, "Entschiedene Anträge können nicht mehr zurückgezogen werden")
		return
	}
	if _, err := s.DB.Exec(`DELETE FROM vacations WHERE id = ?`, id); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Antrag konnte nicht gelöscht werden")
		return
	}
	s.audit(user.ID, "vacation.delete", "vacation", fmt.Sprint(id), "Urlaubsantrag gelöscht")
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
