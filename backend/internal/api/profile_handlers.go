package api

import (
	"fmt"
	"net/http"
	"regexp"
	"strings"

	"teamintranet/backend/internal/auth"
	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
	"teamintranet/backend/internal/storage"
)

var backgroundFilePattern = regexp.MustCompile(`^/uploads/backgrounds/[A-Za-z0-9_-]+\.(jpg|png|webp|gif)$`)

// backgroundPresets werden im Frontend als animierte Szenen angeboten.
// Die alten Werte bleiben gültig, damit bestehende Profile weiter funktionieren.
var backgroundPresets = map[string]bool{
	"graphite": true, "autumn": true, "winter": true, "christmas": true,
	"spring": true, "summer": true, "midnight": true, "rain": true,
	"auto": true, "aurora": true, "forest": true, "ember": true, "nebula": true,
}

// handleUpdateProfile speichert Anzeigename, E-Mail und Hintergrund.
func (s *Server) handleUpdateProfile(w http.ResponseWriter, r *http.Request, user *model.User) {
	var request struct {
		DisplayName *string `json:"displayName"`
		Email       *string `json:"email"`
		Background  *string `json:"background"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 32<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	fresh, err := database.GetUserByID(s.DB, user.ID)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Interner Serverfehler")
		return
	}

	if request.DisplayName != nil {
		name, err := httpx.ClampText(*request.DisplayName, 60)
		if err != nil || len([]rune(name)) < 2 {
			httpx.WriteError(w, http.StatusBadRequest, "Der Anzeigename muss zwischen 2 und 60 Zeichen lang sein")
			return
		}
		fresh.DisplayName = name
	}
	if request.Email != nil {
		email := strings.TrimSpace(*request.Email)
		if !httpx.ValidEmail(email) {
			httpx.WriteError(w, http.StatusBadRequest, "Bitte gib eine gültige E-Mail-Adresse an")
			return
		}
		var existingID int64
		if err := s.DB.QueryRow(`SELECT id FROM users WHERE email = ? AND id != ?`, email, user.ID).Scan(&existingID); err == nil {
			httpx.WriteError(w, http.StatusConflict, "Diese E-Mail-Adresse wird bereits verwendet")
			return
		}
		fresh.Email = email
	}
	if request.Background != nil {
		background := strings.TrimSpace(*request.Background)
		if !backgroundPresets[background] && !backgroundFilePattern.MatchString(background) {
			httpx.WriteError(w, http.StatusBadRequest, "Unbekannter Hintergrund")
			return
		}
		if fresh.Background != background {
			s.Storage.RemoveUpload(fresh.Background)
		}
		fresh.Background = background
	}

	if _, err := s.DB.Exec(
		`UPDATE users SET display_name = ?, email = ?, background = ? WHERE id = ?`,
		fresh.DisplayName, fresh.Email, fresh.Background, user.ID,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Profil konnte nicht gespeichert werden")
		return
	}
	s.audit(user.ID, "profile.update", "user", fmt.Sprint(user.ID), "Profil aktualisiert")
	updated, _ := database.GetUserByID(s.DB, user.ID)
	httpx.WriteJSON(w, http.StatusOK, s.meResponse(updated))
}

// handleChangePassword invalidiert alle anderen Sessions.
func (s *Server) handleChangePassword(w http.ResponseWriter, r *http.Request, user *model.User) {
	var request struct {
		CurrentPassword string `json:"currentPassword"`
		NewPassword     string `json:"newPassword"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 16<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	if !auth.CheckPassword(user.PasswordHash, request.CurrentPassword) {
		httpx.WriteError(w, http.StatusBadRequest, "Das aktuelle Passwort ist falsch")
		return
	}
	if len(request.NewPassword) < 8 || len(request.NewPassword) > 128 {
		httpx.WriteError(w, http.StatusBadRequest, "Das neue Passwort muss mindestens 8 Zeichen lang sein")
		return
	}
	hash, err := auth.HashPassword(request.NewPassword)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Passwort konnte nicht gespeichert werden")
		return
	}
	if _, err := s.DB.Exec(`UPDATE users SET password_hash = ? WHERE id = ?`, hash, user.ID); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Passwort konnte nicht gespeichert werden")
		return
	}
	s.Auth.DeleteOtherSessions(r, user.ID)
	s.DB.Exec(`DELETE FROM login_challenges WHERE user_id = ?`, user.ID)
	s.audit(user.ID, "profile.password", "user", fmt.Sprint(user.ID), "Passwort geändert")
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// handleUploadAvatar speichert ein neues Profilbild und löscht das alte.
func (s *Server) handleUploadAvatar(w http.ResponseWriter, r *http.Request, user *model.User) {
	path, err := s.Storage.SaveImage(w, r, "file", "avatars", 5<<20)
	if err != nil {
		message, ok := storage.AsUserError(err)
		if !ok {
			message = "Profilbild konnte nicht gespeichert werden"
		}
		httpx.WriteError(w, http.StatusBadRequest, message)
		return
	}
	old := user.Avatar
	if _, err := s.DB.Exec(`UPDATE users SET avatar = ? WHERE id = ?`, path, user.ID); err != nil {
		s.Storage.RemoveUpload(path)
		httpx.WriteError(w, http.StatusInternalServerError, "Profilbild konnte nicht gespeichert werden")
		return
	}
	s.Storage.RemoveUpload(old)
	s.audit(user.ID, "profile.avatar", "user", fmt.Sprint(user.ID), "Profilbild geändert")
	updated, _ := database.GetUserByID(s.DB, user.ID)
	httpx.WriteJSON(w, http.StatusOK, s.meResponse(updated))
}

// handleUploadBackground speichert ein eigenes Hintergrundbild.
func (s *Server) handleUploadBackground(w http.ResponseWriter, r *http.Request, user *model.User) {
	path, err := s.Storage.SaveImage(w, r, "file", "backgrounds", 12<<20)
	if err != nil {
		message, ok := storage.AsUserError(err)
		if !ok {
			message = "Hintergrund konnte nicht gespeichert werden"
		}
		httpx.WriteError(w, http.StatusBadRequest, message)
		return
	}
	old := user.Background
	if _, err := s.DB.Exec(`UPDATE users SET background = ? WHERE id = ?`, path, user.ID); err != nil {
		s.Storage.RemoveUpload(path)
		httpx.WriteError(w, http.StatusInternalServerError, "Hintergrund konnte nicht gespeichert werden")
		return
	}
	s.Storage.RemoveUpload(old)
	s.audit(user.ID, "profile.background", "user", fmt.Sprint(user.ID), "Hintergrund geändert")
	updated, _ := database.GetUserByID(s.DB, user.ID)
	httpx.WriteJSON(w, http.StatusOK, s.meResponse(updated))
}
