package api

import (
	"net/http"
	"time"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// onlineMember ist die schlanke Darstellung für die Online-Liste.
type onlineMember struct {
	ID          int64  `json:"id"`
	DisplayName string `json:"displayName"`
	Avatar      string `json:"avatar"`
	RoleName    string `json:"roleName"`
	RoleColor   string `json:"roleColor"`
	LastSeenAt  string `json:"lastSeenAt"`
}

type monthlyCount struct {
	Month string `json:"month"`
	Count int    `json:"count"`
}

// handleDashboard bündelt alle Kennzahlen für die Startseite in einem Request.
func (s *Server) handleDashboard(w http.ResponseWriter, r *http.Request, user *model.User) {
	onlineCutoff := time.Now().UTC().Add(-15 * time.Minute).Format(time.RFC3339)
	counts := map[string]int{
		"members":          s.count(`SELECT COUNT(*) FROM users WHERE is_active = 1`),
		"online":           s.count(`SELECT COUNT(*) FROM users WHERE is_active = 1 AND is_banned = 0 AND last_seen_at >= ?`, onlineCutoff),
		"warnings":         s.count(`SELECT COUNT(*) FROM warnings WHERE active = 1`),
		"bans":             s.count(`SELECT COUNT(*) FROM bans WHERE active = 1`),
		"pendingVacations": s.count(`SELECT COUNT(*) FROM vacations WHERE status = 'pending'`),
		"activeProjects":   s.count(`SELECT COUNT(*) FROM projects WHERE status = 'active'`),
		"news":             s.count(`SELECT COUNT(*) FROM news`),
		"cloudFiles":       s.count(`SELECT COUNT(*) FROM cloud_files`),
	}

	recentNews, _ := s.queryNews(4)
	projects, _ := s.queryProjects(4, true)

	data := map[string]any{
		"counts":              counts,
		"unreadNotifications": database.UnreadCount(s.DB, user.ID),
		"warningsByMonth":     s.warningsByMonth(),
		"recentNews":          recentNews,
		"projects":            projects,
		"upcomingAbsences":    s.upcomingAbsences(),
		"onlineMembers":       s.onlineMembers(onlineCutoff),
	}
	if model.HasPermission(user.Permissions, "audit.view") {
		activity, _ := s.queryAudit(6)
		data["recentActivity"] = activity
	}
	httpx.WriteJSON(w, http.StatusOK, data)
}

// count kapselt einfache COUNT-Abfragen inklusive Fehlerfall.
func (s *Server) count(query string, arguments ...any) int {
	var value int
	s.DB.QueryRow(query, arguments...).Scan(&value)
	return value
}

// warningsByMonth liefert die letzten sechs Monate für das Dashboard-Diagramm.
func (s *Server) warningsByMonth() []monthlyCount {
	counts := map[string]int{}
	rows, err := s.DB.Query(
		`SELECT substr(created_at, 1, 7), COUNT(*) FROM warnings
		 GROUP BY substr(created_at, 1, 7) ORDER BY 1 DESC LIMIT 6`,
	)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var month string
			var count int
			if rows.Scan(&month, &count) == nil {
				counts[month] = count
			}
		}
	}
	result := make([]monthlyCount, 0, 6)
	for offset := 5; offset >= 0; offset-- {
		month := time.Now().AddDate(0, -offset, 0).Format("2006-01")
		result = append(result, monthlyCount{Month: month, Count: counts[month]})
	}
	return result
}

// upcomingAbsences zeigt genehmigte Urlaube ab heute.
func (s *Server) upcomingAbsences() []*Vacation {
	today := time.Now().Format("2006-01-02")
	rows, err := s.DB.Query(
		vacationSelect+` WHERE v.status = 'approved' AND v.end_date >= ? ORDER BY v.start_date ASC LIMIT 5`,
		today,
	)
	if err != nil {
		return []*Vacation{}
	}
	defer rows.Close()
	items := []*Vacation{}
	for rows.Next() {
		vacation, err := scanVacation(rows)
		if err == nil {
			items = append(items, vacation)
		}
	}
	return items
}

// onlineMembers liefert aktive Mitglieder der letzten 15 Minuten.
func (s *Server) onlineMembers(cutoff string) []*onlineMember {
	rows, err := s.DB.Query(
		`SELECT u.id, u.display_name, u.avatar, r.name, r.color, u.last_seen_at
		 FROM users u JOIN roles r ON r.id = u.role_id
		 WHERE u.is_active = 1 AND u.is_banned = 0 AND u.last_seen_at >= ?
		 ORDER BY u.last_seen_at DESC LIMIT 6`, cutoff,
	)
	if err != nil {
		return []*onlineMember{}
	}
	defer rows.Close()
	items := []*onlineMember{}
	for rows.Next() {
		var member onlineMember
		if rows.Scan(&member.ID, &member.DisplayName, &member.Avatar, &member.RoleName, &member.RoleColor, &member.LastSeenAt) == nil {
			items = append(items, &member)
		}
	}
	return items
}
