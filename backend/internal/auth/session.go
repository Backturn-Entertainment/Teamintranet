package auth

import (
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"net/http"
	"time"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// SessionCookie ist der Name des HTTP-only Session-Cookies.
const SessionCookie = "bt_session"

// HashToken speichert nie das Klartext-Token in der Datenbank.
func HashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// CreateSession legt eine Session an und setzt das Cookie.
func (s *Service) CreateSession(w http.ResponseWriter, r *http.Request, userID int64) error {
	token, err := httpx.RandomToken(32)
	if err != nil {
		return err
	}
	expires := time.Now().UTC().Add(time.Duration(s.Cfg.SessionHours) * time.Hour)
	if _, err := s.DB.Exec(
		`INSERT INTO sessions (token_hash, user_id, expires_at, user_agent) VALUES (?, ?, ?, ?)`,
		HashToken(token), userID, expires.UTC().Format(time.RFC3339), r.UserAgent(),
	); err != nil {
		return err
	}
	http.SetCookie(w, &http.Cookie{
		Name:     SessionCookie,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   s.Cfg.CookieSecure || r.TLS != nil,
		Expires:  expires,
		MaxAge:   s.Cfg.SessionHours * 3600,
	})
	return nil
}

// ClearSession löscht die aktuelle Session und das Cookie.
func (s *Service) ClearSession(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(SessionCookie); err == nil && cookie.Value != "" {
		s.DB.Exec(`DELETE FROM sessions WHERE token_hash = ?`, HashToken(cookie.Value))
	}
	http.SetCookie(w, &http.Cookie{
		Name:     SessionCookie,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   s.Cfg.CookieSecure,
		MaxAge:   -1,
	})
}

// CurrentUser liefert den angemeldeten Benutzer oder nil.
func (s *Service) CurrentUser(r *http.Request) (*model.User, error) {
	cookie, err := r.Cookie(SessionCookie)
	if err != nil || cookie.Value == "" {
		return nil, nil
	}
	user, err := database.GetUserBySession(s.DB, HashToken(cookie.Value), database.Now())
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if lastSeen, err := time.Parse(time.RFC3339, user.LastSeenAt); err != nil || time.Since(lastSeen) > 2*time.Minute {
		database.TouchLastSeen(s.DB, user.ID)
	}
	return user, nil
}

// DeleteUserSessions meldet einen Benutzer überall ab (z. B. bei Ban).
func (s *Service) DeleteUserSessions(userID int64) {
	s.DB.Exec(`DELETE FROM sessions WHERE user_id = ?`, userID)
}

// DeleteOtherSessions behält die aktuelle Session nach einem Passwortwechsel.
func (s *Service) DeleteOtherSessions(r *http.Request, userID int64) {
	current := ""
	if cookie, err := r.Cookie(SessionCookie); err == nil {
		current = HashToken(cookie.Value)
	}
	s.DB.Exec(`DELETE FROM sessions WHERE user_id = ? AND token_hash != ?`, userID, current)
}
