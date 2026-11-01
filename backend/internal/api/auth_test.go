package api_test

import (
	"net/http"
	"testing"
	"time"

	"github.com/pquerna/otp/totp"
	"teamintranet/backend/internal/model"
)

func TestAuthenticationCSRFAndPermissions(t *testing.T) {
	server := newTestServer(t)
	anonymous := newClient(t)

	status, body := server.request(anonymous, http.MethodPost, "/api/auth/login", jsonBody(t, map[string]string{
		"username": "admin",
		"password": adminPassword,
	}), false)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(anonymous, http.MethodPost, "/api/auth/login", jsonBody(t, map[string]string{
		"username": "admin",
		"password": "wrong-password",
	}), true)
	expectStatus(t, status, http.StatusUnauthorized, body)

	admin := newClient(t)
	adminSession := server.loginAs(admin, "admin", adminPassword)
	if adminSession.User.Username != "admin" {
		t.Fatalf("unexpected admin username: %s", adminSession.User.Username)
	}
	if !model.HasPermission(adminSession.User.Permissions, "*") {
		t.Fatal("admin is missing wildcard permission")
	}

	status, body = server.request(admin, http.MethodGet, "/api/auth/me", nil, false)
	expectStatus(t, status, http.StatusOK, body)

	status, body = server.request(anonymous, http.MethodGet, "/protected-test", nil, false)
	expectStatus(t, status, http.StatusUnauthorized, body)
	status, body = server.request(admin, http.MethodGet, "/protected-test", nil, false)
	expectStatus(t, status, http.StatusOK, body)

	server.createUser("member", "Member123!", "Mitglied")
	member := newClient(t)
	server.loginAs(member, "member", "Member123!")

	status, body = server.request(member, http.MethodGet, "/api/roles", nil, false)
	expectStatus(t, status, http.StatusOK, body)

	status, body = server.request(member, http.MethodPost, "/api/roles", jsonBody(t, map[string]any{
		"name":        "Hacker",
		"color":       "#22c55e",
		"level":       20,
		"permissions": []string{"news.view"},
	}), true)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(member, http.MethodGet, "/api/users", nil, false)
	expectStatus(t, status, http.StatusOK, body)
	var directory struct {
		Items     []model.User `json:"items"`
		CanManage bool         `json:"canManage"`
	}
	if err := unmarshal(body, &directory); err != nil {
		t.Fatalf("decode directory: %v", err)
	}
	if directory.CanManage {
		t.Fatal("member must not manage accounts")
	}
	for _, entry := range directory.Items {
		if entry.Username == "member" {
			continue
		}
		if entry.Email != "" || len(entry.Permissions) != 0 || entry.TotpEnabled || entry.CreatedAt != "" {
			t.Fatalf("sensitive profile fields of %s leaked to member", entry.Username)
		}
	}

	status, body = server.request(member, http.MethodPost, "/api/auth/logout", nil, true)
	expectStatus(t, status, http.StatusOK, body)
	status, body = server.request(member, http.MethodGet, "/api/auth/me", nil, false)
	expectStatus(t, status, http.StatusUnauthorized, body)
}

func TestTwoFactorLoginFlow(t *testing.T) {
	server := newTestServer(t)
	client := newClient(t)
	server.loginAs(client, "admin", adminPassword)

	status, body := server.request(client, http.MethodPost, "/api/me/2fa/setup", nil, true)
	expectStatus(t, status, http.StatusOK, body)
	setup := decode[struct {
		Secret     string `json:"secret"`
		OtpauthURL string `json:"otpauthUrl"`
	}](t, body)
	if setup.Secret == "" || setup.OtpauthURL == "" {
		t.Fatal("2FA setup returned empty values")
	}

	code, err := totp.GenerateCode(setup.Secret, time.Now())
	if err != nil {
		t.Fatalf("generate totp: %v", err)
	}
	status, body = server.request(client, http.MethodPost, "/api/me/2fa/enable", jsonBody(t, map[string]string{"code": code}), true)
	expectStatus(t, status, http.StatusOK, body)
	if !decode[model.MeResponse](t, body).User.TotpEnabled {
		t.Fatal("2FA was not enabled")
	}

	status, body = server.request(client, http.MethodPost, "/api/auth/logout", nil, true)
	expectStatus(t, status, http.StatusOK, body)

	status, body = server.request(client, http.MethodPost, "/api/auth/login", jsonBody(t, map[string]string{
		"username": "admin",
		"password": adminPassword,
	}), true)
	expectStatus(t, status, http.StatusOK, body)
	challenge := decode[struct {
		TwoFactorRequired bool   `json:"twoFactorRequired"`
		Challenge         string `json:"challenge"`
	}](t, body)
	if !challenge.TwoFactorRequired || challenge.Challenge == "" {
		t.Fatal("login did not request a 2FA challenge")
	}

	status, body = server.request(client, http.MethodGet, "/api/auth/me", nil, false)
	expectStatus(t, status, http.StatusUnauthorized, body)

	code, err = totp.GenerateCode(setup.Secret, time.Now())
	if err != nil {
		t.Fatalf("generate totp: %v", err)
	}
	status, body = server.request(client, http.MethodPost, "/api/auth/2fa", jsonBody(t, map[string]string{
		"challenge": challenge.Challenge,
		"code":      code,
	}), true)
	expectStatus(t, status, http.StatusOK, body)
	if !decode[model.MeResponse](t, body).User.TotpEnabled {
		t.Fatal("2FA session missing")
	}
}

func TestLoginRateLimit(t *testing.T) {
	server := newTestServer(t)
	client := newClient(t)
	for attempt := 0; attempt < 10; attempt++ {
		status, body := server.request(client, http.MethodPost, "/api/auth/login", jsonBody(t, map[string]string{
			"username": "admin",
			"password": "definitely-wrong",
		}), true)
		expectStatus(t, status, http.StatusUnauthorized, body)
	}
	status, body := server.request(client, http.MethodPost, "/api/auth/login", jsonBody(t, map[string]string{
		"username": "admin",
		"password": "definitely-wrong",
	}), true)
	expectStatus(t, status, http.StatusTooManyRequests, body)
}

func TestBanBlocksAndUnblocksLogin(t *testing.T) {
	server := newTestServer(t)
	memberID := server.createUser("banned", "Member123!", "Mitglied")
	admin := newClient(t)
	server.loginAs(admin, "admin", adminPassword)

	status, body := server.request(admin, http.MethodPost, "/api/bans", jsonBody(t, map[string]any{
		"userId":        memberID,
		"reason":        "Testweise Sperre",
		"durationHours": 24,
	}), true)
	expectStatus(t, status, http.StatusCreated, body)
	ban := decode[struct {
		ID int64 `json:"id"`
	}](t, body)

	member := newClient(t)
	status, body = server.request(member, http.MethodPost, "/api/auth/login", jsonBody(t, map[string]string{
		"username": "banned",
		"password": "Member123!",
	}), true)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(admin, http.MethodPost, "/api/bans/"+itoa(ban.ID)+"/lift", nil, true)
	expectStatus(t, status, http.StatusOK, body)

	status, body = server.request(member, http.MethodPost, "/api/auth/login", jsonBody(t, map[string]string{
		"username": "banned",
		"password": "Member123!",
	}), true)
	expectStatus(t, status, http.StatusOK, body)
}

func TestRoleEscalationIsRejected(t *testing.T) {
	server := newTestServer(t)
	admin := newClient(t)
	server.loginAs(admin, "admin", adminPassword)

	status, body := server.request(admin, http.MethodPost, "/api/roles", jsonBody(t, map[string]any{
		"name":        "Escalation",
		"color":       "#22c55e",
		"level":       20,
		"permissions": []string{"*"},
	}), true)
	expectStatus(t, status, http.StatusBadRequest, body)

	status, body = server.request(admin, http.MethodPost, "/api/roles", jsonBody(t, map[string]any{
		"name":        "Escalation",
		"color":       "#22c55e",
		"level":       20,
		"permissions": []string{"admin.roles"},
	}), true)
	expectStatus(t, status, http.StatusCreated, body)
	role := decode[struct {
		ID int64 `json:"id"`
	}](t, body)

	status, body = server.request(admin, http.MethodPatch, "/api/roles/"+itoa(role.ID), jsonBody(t, map[string]any{
		"name":        "Escalation",
		"color":       "#22c55e",
		"level":       20,
		"permissions": []string{"*"},
	}), true)
	expectStatus(t, status, http.StatusBadRequest, body)

	status, body = server.request(admin, http.MethodDelete, "/api/roles/"+itoa(role.ID), nil, true)
	expectStatus(t, status, http.StatusOK, body)
}
