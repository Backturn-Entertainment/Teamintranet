package notify

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"
)

// Farben für Discord-Embeds, damit Meldungen schnell einzuordnen sind.
const (
	ColorInfo    = 0x71717a
	ColorSuccess = 0x22c55e
	ColorWarning = 0xf59e0b
	ColorDanger  = 0xef4444
)

type discordEmbed struct {
	Title       string            `json:"title"`
	Description string            `json:"description,omitempty"`
	Color       int               `json:"color,omitempty"`
	Timestamp   string            `json:"timestamp,omitempty"`
	Footer      map[string]string `json:"footer,omitempty"`
}

// DiscordNotify sendet eine Meldung asynchron, damit die API nicht blockiert.
func (s *Service) DiscordNotify(title, description string, color int) {
	url := s.WebhookURL()
	if url == "" {
		return
	}
	embed := discordEmbed{
		Title:       title,
		Description: description,
		Color:       color,
		Timestamp:   time.Now().UTC().Format(time.RFC3339),
		Footer:      map[string]string{"text": "BACKTURN Intranet"},
	}
	go func() {
		payload := map[string]any{
			"username":         "BACKTURN Intranet",
			"embeds":           []discordEmbed{embed},
			"allowed_mentions": map[string]any{"parse": []string{}},
		}
		if err := SendDiscord(url, payload); err != nil {
			log.Printf("discord webhook: %v", err)
		}
	}()
}

// SendDiscord führt den eigentlichen Webhook-Request aus.
func SendDiscord(url string, payload any) error {
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	request, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")
	client := &http.Client{Timeout: 8 * time.Second}
	response, err := client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	io.Copy(io.Discard, response.Body)
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return fmt.Errorf("discord returned status %d", response.StatusCode)
	}
	return nil
}

// ValidWebhookURL erlaubt ausschließlich offizielle Discord-Webhooks.
func ValidWebhookURL(url string) bool {
	return strings.HasPrefix(url, "https://discord.com/api/webhooks/") ||
		strings.HasPrefix(url, "https://discordapp.com/api/webhooks/") ||
		strings.HasPrefix(url, "https://canary.discord.com/api/webhooks/")
}

// SendTest verschickt eine Testnachricht mit dem gespeicherten Webhook.
func (s *Service) SendTest() error {
	url := s.WebhookURL()
	if url == "" {
		return fmt.Errorf("kein Discord-Webhook konfiguriert")
	}
	payload := map[string]any{
		"username":         "BACKTURN Intranet",
		"allowed_mentions": map[string]any{"parse": []string{}},
		"embeds": []discordEmbed{{
			Title:       "Verbindung erfolgreich",
			Description: "Der Intranet-Webhook ist korrekt eingerichtet.",
			Color:       ColorSuccess,
			Timestamp:   time.Now().UTC().Format(time.RFC3339),
			Footer:      map[string]string{"text": "BACKTURN Intranet"},
		}},
	}
	return SendDiscord(url, payload)
}
