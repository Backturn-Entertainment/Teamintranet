package api

import (
	"net/http"
	"strings"

	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
	"teamintranet/backend/internal/notify"
)

var discordEvents = []string{
	"Neue Neuigkeiten",
	"Verwarnungen und Widerrufe",
	"Bans und Aufhebungen",
	"Rangwechsel",
	"Urlaubsanträge und Entscheidungen",
}

// discordStatus liefert nur eine maskierte URL, niemals das vollständige Secret.
func (s *Server) discordStatus() map[string]any {
	url := s.Notify.WebhookURL()
	source := ""
	var stored string
	if err := s.DB.QueryRow(`SELECT value FROM app_settings WHERE key = 'discord_webhook'`).Scan(&stored); err == nil && strings.TrimSpace(stored) != "" {
		source = "settings"
	} else if s.Cfg.DiscordWebhook != "" {
		source = "environment"
	}
	return map[string]any{
		"configured": url != "",
		"masked":     notify.MaskWebhook(url),
		"source":     source,
		"events":     discordEvents,
	}
}

// handleGetDiscord zeigt Status und unterstützte Ereignisse.
func (s *Server) handleGetDiscord(w http.ResponseWriter, r *http.Request, user *model.User) {
	httpx.WriteJSON(w, http.StatusOK, s.discordStatus())
}

// handleUpdateDiscord speichert oder entfernt den Webhook.
func (s *Server) handleUpdateDiscord(w http.ResponseWriter, r *http.Request, actor *model.User) {
	var request struct {
		WebhookURL string `json:"webhookUrl"`
	}
	if err := httpx.DecodeJSON(w, r, &request, 16<<10); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	url := strings.TrimSpace(request.WebhookURL)
	if url == "" {
		if _, err := s.DB.Exec(`DELETE FROM app_settings WHERE key = 'discord_webhook'`); err != nil {
			httpx.WriteError(w, http.StatusInternalServerError, "Einstellung konnte nicht gespeichert werden")
			return
		}
		s.audit(actor.ID, "discord.update", "settings", "discord_webhook", "Webhook entfernt")
		httpx.WriteJSON(w, http.StatusOK, s.discordStatus())
		return
	}
	if len(url) > 500 || !notify.ValidWebhookURL(url) {
		httpx.WriteError(w, http.StatusBadRequest, "Bitte gib eine gültige Discord-Webhook-URL an")
		return
	}
	if _, err := s.DB.Exec(
		`INSERT INTO app_settings (key, value) VALUES ('discord_webhook', ?)
		 ON CONFLICT(key) DO UPDATE SET value = excluded.value`, url,
	); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Einstellung konnte nicht gespeichert werden")
		return
	}
	s.audit(actor.ID, "discord.update", "settings", "discord_webhook", "Webhook aktualisiert")
	httpx.WriteJSON(w, http.StatusOK, s.discordStatus())
}

// handleTestDiscord sendet eine echte Testnachricht.
func (s *Server) handleTestDiscord(w http.ResponseWriter, r *http.Request, actor *model.User) {
	if s.Notify.WebhookURL() == "" {
		httpx.WriteError(w, http.StatusBadRequest, "Es ist noch kein Discord-Webhook konfiguriert")
		return
	}
	if err := s.Notify.SendTest(); err != nil {
		httpx.WriteError(w, http.StatusBadGateway, "Discord-Test fehlgeschlagen: "+err.Error())
		return
	}
	s.audit(actor.ID, "discord.test", "settings", "discord_webhook", "Testnachricht gesendet")
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
