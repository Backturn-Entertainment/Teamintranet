package api

import (
	"log"
	"net/http"
	"time"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// authedHandler bekommt den bereits geladenen Benutzer.
type authedHandler func(http.ResponseWriter, *http.Request, *model.User)

// WithAuth prüft Session, Aktivierung und aktive Sperren.
func (s *Server) WithAuth(next authedHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user, err := s.Auth.CurrentUser(r)
		if err != nil {
			log.Printf("auth lookup: %v", err)
			httpx.WriteError(w, http.StatusInternalServerError, "Interner Serverfehler")
			return
		}
		if user == nil {
			httpx.WriteError(w, http.StatusUnauthorized, "Nicht angemeldet")
			return
		}
		if !user.IsActive {
			httpx.WriteError(w, http.StatusForbidden, "Dieser Account ist deaktiviert")
			return
		}
		user = s.refreshBan(user)
		if user.IsBanned {
			httpx.WriteJSON(w, http.StatusForbidden, map[string]any{
				"error":    "Dein Account ist gesperrt",
				"banned":   true,
				"reason":   user.BanReason,
				"banUntil": user.BanUntil,
			})
			return
		}
		next(w, r, user)
	}
}

// refreshBan hebt abgelaufene Sperren sofort beim nächsten Request auf.
func (s *Server) refreshBan(user *model.User) *model.User {
	if !user.IsBanned || user.BanUntil == "" {
		return user
	}
	expires, err := time.Parse(time.RFC3339, user.BanUntil)
	if err != nil || !expires.Before(time.Now()) {
		return user
	}
	database.ExpireBans(s.DB)
	if fresh, err := database.GetUserByID(s.DB, user.ID); err == nil {
		return fresh
	}
	return user
}

// WithPerm verlangt eine bestimmte Berechtigung.
func (s *Server) WithPerm(permission string, next authedHandler) http.HandlerFunc {
	return s.WithAuth(func(w http.ResponseWriter, r *http.Request, user *model.User) {
		if !model.HasPermission(user.Permissions, permission) {
			httpx.WriteError(w, http.StatusForbidden, "Keine Berechtigung für diese Aktion")
			return
		}
		next(w, r, user)
	})
}

// WithAnyPerm erlaubt mehrere alternative Berechtigungen (z. B. für Seiten).
func (s *Server) WithAnyPerm(permissions []string, next authedHandler) http.HandlerFunc {
	return s.WithAuth(func(w http.ResponseWriter, r *http.Request, user *model.User) {
		if !model.AnyPermission(user.Permissions, permissions...) {
			httpx.WriteError(w, http.StatusForbidden, "Keine Berechtigung für diese Aktion")
			return
		}
		next(w, r, user)
	})
}

// ProtectFiles schützt Profilbilder, Hintergründe und andere Uploads vor
// unangemeldetem Abruf. Der Dateiname allein reicht damit nicht mehr aus.
func (s *Server) ProtectFiles(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user, err := s.Auth.CurrentUser(r)
		if err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "Interner Serverfehler")
			return
		}
		if user == nil || !user.IsActive {
			httpx.WriteError(w, http.StatusUnauthorized, "Nicht angemeldet")
			return
		}
		if s.refreshBan(user).IsBanned {
			httpx.WriteError(w, http.StatusForbidden, "Account gesperrt")
			return
		}
		next.ServeHTTP(w, r)
	})
}
