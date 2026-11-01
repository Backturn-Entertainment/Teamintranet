package api

import (
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"teamintranet/backend/internal/auth"
	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// handleHealth dient als einfacher Lifecycle-Check fÃ¼r Deployments.
func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok", "name": s.Cfg.AppName})
}

// handleLogin prÃ¼ft Zugangsdaten, Bans und startet ggf. die 2FA-Challenge.
func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 32<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	request.Username = strings.TrimSpace(request.Username)
	if request.Username == "" || request.Password == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Benutzername und Passwort sind erforderlich")
		return
	}

	rateKey := "login|" + httpx.ClientIP(r, s.Cfg.TrustProxy) + "|" + strings.ToLower(request.Username)
	if !s.Limiter.Allow(rateKey, 10, 15*time.Minute) {
		httpx.WriteError(w, http.StatusTooManyRequests, "Zu viele Anmeldeversuche. Bitte versuche es spÃ¤ter erneut.")
		return
	}

	user, err := database.GetUserByUsername(s.DB, request.Username)
	if err != nil {
		auth.FakePasswordCheck(request.Password)
		httpx.WriteError(w, http.StatusUnauthorized, "Benutzername oder Passwort falsch")
		return
	}
	if !auth.CheckPassword(user.PasswordHash, request.Password) {
		httpx.WriteError(w, http.StatusUnauthorized, "Benutzername oder Passwort falsch")
		return
	}
	if !user.IsActive {
		httpx.WriteError(w, http.StatusForbidden, "Dieser Account ist deaktiviert")
		return
	}

	user = s.refreshBan(user)
	if user.IsBanned {
		detail := "Dein Account ist gesperrt"
		if user.BanReason != "" {
			detail += ": " + user.BanReason
		}
		if user.BanUntil != "" {
			if expires, err := time.Parse(time.RFC3339, user.BanUntil); err == nil {
				detail += fmt.Sprintf(" (bis %s)", expires.Local().Format("02.01.2006 15:04"))
			}
		} else {
			detail += " (unbegrenzt)"
		}
		httpx.WriteError(w, http.StatusForbidden, detail)
		return
	}

	s.Limiter.Reset(rateKey)

	if user.TotpEnabled {
		s.startTwoFactorChallenge(w, user)
		return
	}
	if err := s.Auth.CreateSession(w, r, user.ID); err != nil {
		log.Printf("create session: %v", err)
		httpx.WriteError(w, http.StatusInternalServerError, "Session konnte nicht erstellt werden")
		return
	}
	s.audit(user.ID, "auth.login", "user", fmt.Sprint(user.ID), "Anmeldung")
	httpx.WriteJSON(w, http.StatusOK, s.meResponse(user))
}

// startTwoFactorChallenge erzeugt ein kurzlebiges Token fÃ¼r den zweiten Schritt.
func (s *Server) startTwoFactorChallenge(w http.ResponseWriter, user *model.User) {
	challenge, err := httpx.RandomToken(32)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Interner Serverfehler")
		return
	}
	s.DB.Exec(`DELETE FROM login_challenges WHERE expires_at <= ?`, database.Now())
	expires := time.Now().UTC().Add(5 * time.Minute).Format(time.RFC3339)
	if _, err := s.DB.Exec(
		`INSERT INTO login_challenges (token_hash, user_id, expires_at) VALUES (?, ?, ?)`,
		auth.HashToken(challenge), user.ID, expires,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Interner Serverfehler")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"twoFactorRequired": true, "challenge": challenge})
}

// handleTwoFactor schlieÃŸt den Login mit einem TOTP-Code ab.
func (s *Server) handleTwoFactor(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Challenge string `json:"challenge"`
		Code      string `json:"code"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 16<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	request.Challenge = strings.TrimSpace(request.Challenge)
	if request.Challenge == "" || strings.TrimSpace(request.Code) == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Challenge und Code sind erforderlich")
		return
	}

	rateKey := "2fa|" + httpx.ClientIP(r, s.Cfg.TrustProxy) + "|" + auth.HashToken(request.Challenge)[:12]
	if !s.Limiter.Allow(rateKey, 8, 10*time.Minute) {
		httpx.WriteError(w, http.StatusTooManyRequests, "Zu viele Versuche. Bitte melde dich erneut an.")
		return
	}

	var userID int64
	err := s.DB.QueryRow(
		`SELECT user_id FROM login_challenges WHERE token_hash = ? AND expires_at > ?`,
		auth.HashToken(request.Challenge), database.Now(),
	).Scan(&userID)
	if err != nil {
		httpx.WriteError(w, http.StatusUnauthorized, "Der Code ist abgelaufen. Bitte melde dich erneut an.")
		return
	}
	userKey := "2fa-user|" + httpx.ClientIP(r, s.Cfg.TrustProxy) + "|" + strconv.FormatInt(userID, 10)
	if !s.Limiter.Allow(userKey, 12, 10*time.Minute) {
		httpx.WriteError(w, http.StatusTooManyRequests, "Zu viele 2FA-Versuche. Bitte spÃ¤ter erneut versuchen.")
		return
	}
	user, err := database.GetUserByID(s.DB, userID)
	if err != nil || !user.IsActive {
		httpx.WriteError(w, http.StatusForbidden, "Anmeldung nicht mÃ¶glich")
		return
	}
	user = s.refreshBan(user)
	if user.IsBanned {
		httpx.WriteError(w, http.StatusForbidden, "Dein Account ist gesperrt")
		return
	}
	if !auth.ValidTOTP(user.TotpSecret, request.Code) {
		httpx.WriteError(w, http.StatusUnauthorized, "Der Code ist ungÃ¼ltig")
		return
	}

	s.DB.Exec(`DELETE FROM login_challenges WHERE token_hash = ?`, auth.HashToken(request.Challenge))
	s.Limiter.Reset(rateKey)
	s.Limiter.Reset(userKey)
	if err := s.Auth.CreateSession(w, r, user.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Session konnte nicht erstellt werden")
		return
	}
	s.audit(user.ID, "auth.login", "user", fmt.Sprint(user.ID), "Anmeldung mit 2FA")
	httpx.WriteJSON(w, http.StatusOK, s.meResponse(user))
}

// handleLogout lÃ¶scht Session und Cookie.
func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	s.Auth.ClearSession(w, r)
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// handleMe liefert die Session ohne Redirect â€“ ideal fÃ¼r den App-Start.
func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	user, err := s.Auth.CurrentUser(r)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Interner Serverfehler")
		return
	}
	if user == nil || !user.IsActive || user.IsBanned {
		httpx.WriteError(w, http.StatusUnauthorized, "Nicht angemeldet")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, s.meResponse(user))
}

// handleTwoFactorSetup erzeugt ein neues Secret, aktiviert 2FA aber noch nicht.
func (s *Server) handleTwoFactorSetup(w http.ResponseWriter, r *http.Request, user *model.User) {
	if user.TotpEnabled {
		httpx.WriteError(w, http.StatusBadRequest, "Zwei-Faktor-Authentifizierung ist bereits aktiv")
		return
	}
	secret, otpauthURL, err := auth.GenerateTOTP(user.Username)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "2FA konnte nicht eingerichtet werden")
		return
	}
	if _, err := s.DB.Exec(`UPDATE users SET totp_secret = ?, totp_enabled = 0 WHERE id = ?`, secret, user.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "2FA konnte nicht eingerichtet werden")
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"secret": secret, "otpauthUrl": otpauthURL})
}

// handleTwoFactorEnable bestÃ¤tigt den ersten Code und aktiviert 2FA dauerhaft.
func (s *Server) handleTwoFactorEnable(w http.ResponseWriter, r *http.Request, user *model.User) {
	var request struct {
		Code string `json:"code"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 16<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	fresh, err := database.GetUserByID(s.DB, user.ID)
	if err != nil || fresh.TotpSecret == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Bitte starte die 2FA-Einrichtung erneut")
		return
	}
	if !auth.ValidTOTP(fresh.TotpSecret, request.Code) {
		httpx.WriteError(w, http.StatusBadRequest, "Der Code ist ungÃ¼ltig")
		return
	}
	if _, err := s.DB.Exec(`UPDATE users SET totp_enabled = 1 WHERE id = ?`, user.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "2FA konnte nicht aktiviert werden")
		return
	}
	s.audit(user.ID, "2fa.enable", "user", fmt.Sprint(user.ID), "2FA aktiviert")
	updated, _ := database.GetUserByID(s.DB, user.ID)
	httpx.WriteJSON(w, http.StatusOK, s.meResponse(updated))
}

// handleTwoFactorDisable verlangt Passwort und gÃ¼ltigen Code.
func (s *Server) handleTwoFactorDisable(w http.ResponseWriter, r *http.Request, user *model.User) {
	var request struct {
		Password string `json:"password"`
		Code     string `json:"code"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 16<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	fresh, err := database.GetUserByID(s.DB, user.ID)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Interner Serverfehler")
		return
	}
	if !auth.CheckPassword(fresh.PasswordHash, request.Password) {
		httpx.WriteError(w, http.StatusBadRequest, "Das Passwort ist falsch")
		return
	}
	if fresh.TotpEnabled && !auth.ValidTOTP(fresh.TotpSecret, request.Code) {
		httpx.WriteError(w, http.StatusBadRequest, "Der 2FA-Code ist ungÃ¼ltig")
		return
	}
	if _, err := s.DB.Exec(`UPDATE users SET totp_secret = '', totp_enabled = 0 WHERE id = ?`, user.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "2FA konnte nicht deaktiviert werden")
		return
	}
	s.audit(user.ID, "2fa.disable", "user", fmt.Sprint(user.ID), "2FA deaktiviert")
	updated, _ := database.GetUserByID(s.DB, user.ID)
	httpx.WriteJSON(w, http.StatusOK, s.meResponse(updated))
}
