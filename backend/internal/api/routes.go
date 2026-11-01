package api

import (
	"net/http"

	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

// RegisterRoutes hängt alle API-Endpunkte an den übergebenen Mux.
// Die Reihenfolge ist fachlich gruppiert, damit neue Endpunkte leicht zu finden sind.
func (s *Server) RegisterRoutes(mux *http.ServeMux) {
	// Health & Authentifizierung.
	mux.HandleFunc("GET /api/health", s.handleHealth)
	mux.HandleFunc("POST /api/auth/login", s.handleLogin)
	mux.HandleFunc("POST /api/auth/2fa", s.handleTwoFactor)
	mux.HandleFunc("POST /api/auth/logout", s.handleLogout)
	mux.HandleFunc("GET /api/auth/me", s.handleMe)

	// Eigenes Profil & Sicherheit.
	mux.HandleFunc("GET /api/me", s.WithAuth(func(w http.ResponseWriter, r *http.Request, user *model.User) {
		httpx.WriteJSON(w, http.StatusOK, s.meResponse(user))
	}))
	mux.HandleFunc("PATCH /api/me", s.WithAuth(s.handleUpdateProfile))
	mux.HandleFunc("POST /api/me/password", s.WithAuth(s.handleChangePassword))
	mux.HandleFunc("POST /api/me/avatar", s.WithAuth(s.handleUploadAvatar))
	mux.HandleFunc("POST /api/me/background", s.WithAuth(s.handleUploadBackground))
	mux.HandleFunc("POST /api/me/2fa/setup", s.WithAuth(s.handleTwoFactorSetup))
	mux.HandleFunc("POST /api/me/2fa/enable", s.WithAuth(s.handleTwoFactorEnable))
	mux.HandleFunc("POST /api/me/2fa/disable", s.WithAuth(s.handleTwoFactorDisable))

	// Dashboard.
	mux.HandleFunc("GET /api/dashboard", s.WithAuth(s.handleDashboard))

	// Accounts.
	mux.HandleFunc("GET /api/users", s.WithAuth(s.handleListUsers))
	mux.HandleFunc("POST /api/users", s.WithPerm("admin.users", s.handleCreateUser))
	mux.HandleFunc("PATCH /api/users/{id}", s.WithPerm("admin.users", s.handleUpdateUser))
	mux.HandleFunc("POST /api/users/{id}/password", s.WithPerm("admin.users", s.handleSetPassword))

	// Rollen & Berechtigungen.
	mux.HandleFunc("GET /api/roles", s.WithAuth(s.handleListRoles))
	mux.HandleFunc("GET /api/permissions", s.WithAuth(s.handleListPermissions))
	mux.HandleFunc("POST /api/roles", s.WithPerm("admin.roles", s.handleCreateRole))
	mux.HandleFunc("PATCH /api/roles/{id}", s.WithPerm("admin.roles", s.handleUpdateRole))
	mux.HandleFunc("DELETE /api/roles/{id}", s.WithPerm("admin.roles", s.handleDeleteRole))

	// Projekte.
	mux.HandleFunc("GET /api/projects", s.WithAuth(s.handleListProjects))
	mux.HandleFunc("POST /api/projects", s.WithPerm("admin.projects", s.handleCreateProject))
	mux.HandleFunc("PATCH /api/projects/{id}", s.WithPerm("admin.projects", s.handleUpdateProject))
	mux.HandleFunc("DELETE /api/projects/{id}", s.WithPerm("admin.projects", s.handleDeleteProject))

	// Neuigkeiten.
	mux.HandleFunc("GET /api/news", s.WithAuth(s.handleListNews))
	mux.HandleFunc("POST /api/news", s.WithPerm("news.manage", s.handleCreateNews))
	mux.HandleFunc("PATCH /api/news/{id}", s.WithPerm("news.manage", s.handleUpdateNews))
	mux.HandleFunc("DELETE /api/news/{id}", s.WithPerm("news.manage", s.handleDeleteNews))

	// Moderation.
	mux.HandleFunc("GET /api/warnings", s.WithPerm("moderation.view", s.handleListWarnings))
	mux.HandleFunc("POST /api/warnings", s.WithPerm("moderation.warn", s.handleCreateWarning))
	mux.HandleFunc("POST /api/warnings/{id}/revoke", s.WithPerm("moderation.manage", s.handleRevokeWarning))
	mux.HandleFunc("GET /api/bans", s.WithPerm("moderation.view", s.handleListBans))
	mux.HandleFunc("POST /api/bans", s.WithPerm("moderation.ban", s.handleCreateBan))
	mux.HandleFunc("POST /api/bans/{id}/lift", s.WithPerm("moderation.ban", s.handleLiftBan))

	// Teamintern: Ränge & Urlaub.
	mux.HandleFunc("GET /api/rank-changes", s.WithAuth(s.handleListRankChanges))
	mux.HandleFunc("POST /api/rank-changes", s.WithPerm("team.ranks", s.handleCreateRankChange))
	mux.HandleFunc("GET /api/vacations", s.WithAuth(s.handleListVacations))
	mux.HandleFunc("POST /api/vacations", s.WithAuth(s.handleCreateVacation))
	mux.HandleFunc("POST /api/vacations/{id}/decide", s.WithPerm("team.vacations.manage", s.handleDecideVacation))
	mux.HandleFunc("DELETE /api/vacations/{id}", s.WithAuth(s.handleDeleteVacation))

	// Cloud.
	mux.HandleFunc("GET /api/cloud", s.WithAuth(s.handleListCloud))
	mux.HandleFunc("POST /api/cloud", s.WithPerm("team.cloud", s.handleUploadCloud))
	mux.HandleFunc("GET /api/cloud/{id}/download", s.WithAuth(s.handleDownloadCloud))
	mux.HandleFunc("DELETE /api/cloud/{id}", s.WithAuth(s.handleDeleteCloud))

	// Benachrichtigungen.
	mux.HandleFunc("GET /api/notifications", s.WithAuth(s.handleListNotifications))
	mux.HandleFunc("POST /api/notifications/read-all", s.WithAuth(s.handleReadAllNotifications))
	mux.HandleFunc("POST /api/notifications/{id}/read", s.WithAuth(s.handleReadNotification))

	// Discord.
	mux.HandleFunc("GET /api/discord", s.WithPerm("team.discord", s.handleGetDiscord))
	mux.HandleFunc("PUT /api/discord", s.WithPerm("team.discord", s.handleUpdateDiscord))
	mux.HandleFunc("POST /api/discord/test", s.WithPerm("team.discord", s.handleTestDiscord))

	// Protokoll.
	mux.HandleFunc("GET /api/audit", s.WithPerm("audit.view", s.handleListAudit))

	// Unbekannte API-Routen bekommen JSON statt HTML.
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		httpx.WriteError(w, http.StatusNotFound, "API-Endpunkt nicht gefunden")
	})
}
