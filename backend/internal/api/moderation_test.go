package api_test

import (
	"net/http"
	"testing"
)

func TestWarningAndBanHierarchy(t *testing.T) {
	server := newTestServer(t)
	memberID := server.createUser("warn-member", "Member123!", "Mitglied")
	moderatorID := server.createUser("moderator", "Moderator123!", "Moderator")

	admin := newClient(t)
	adminSession := server.loginAs(admin, "admin", adminPassword)
	adminID := adminSession.User.ID
	moderator := newClient(t)
	server.loginAs(moderator, "moderator", "Moderator123!")
	member := newClient(t)
	server.loginAs(member, "warn-member", "Member123!")

	status, body := server.request(member, http.MethodGet, "/api/warnings", nil, false)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(moderator, http.MethodPost, "/api/warnings", jsonBody(t, map[string]any{
		"userId":   adminID,
		"reason":   "Ungültiges Ziel",
		"severity": "medium",
		"points":   3,
	}), true)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(moderator, http.MethodPost, "/api/warnings", jsonBody(t, map[string]any{
		"userId":   memberID,
		"reason":   "Regelverstoß im Test",
		"severity": "medium",
		"points":   3,
	}), true)
	expectStatus(t, status, http.StatusCreated, body)
	memberWarning := decode[struct {
		ID int64 `json:"id"`
	}](t, body)

	status, body = server.request(admin, http.MethodPost, "/api/warnings", jsonBody(t, map[string]any{
		"userId":   moderatorID,
		"reason":   "Warnung an Moderator",
		"severity": "low",
		"points":   1,
	}), true)
	if status != http.StatusCreated {
		t.Fatalf("admin warning failed: %d %s", status, body)
	}
	moderatorWarning := decode[struct {
		ID int64 `json:"id"`
	}](t, body)

	status, body = server.request(moderator, http.MethodPost, "/api/warnings/"+itoa(moderatorWarning.ID)+"/revoke", nil, true)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(moderator, http.MethodPost, "/api/warnings/"+itoa(memberWarning.ID)+"/revoke", nil, true)
	expectStatus(t, status, http.StatusOK, body)

	status, body = server.request(moderator, http.MethodPost, "/api/bans", jsonBody(t, map[string]any{
		"userId":        adminID,
		"reason":        "Ungültiges Ziel",
		"durationHours": 1,
	}), true)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(moderator, http.MethodPost, "/api/bans", jsonBody(t, map[string]any{
		"userId":        memberID,
		"reason":        "Testweise Sperre",
		"durationHours": 1,
	}), true)
	expectStatus(t, status, http.StatusCreated, body)
	ban := decode[struct {
		ID int64 `json:"id"`
	}](t, body)

	status, body = server.request(moderator, http.MethodPost, "/api/bans/"+itoa(ban.ID)+"/lift", nil, true)
	expectStatus(t, status, http.StatusOK, body)
}
