package api_test

import (
	"encoding/base64"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"teamintranet/backend/internal/model"
)

func TestPrivateCloudFileAccess(t *testing.T) {
	server := newTestServer(t)
	server.createUser("cloud-a", "Member123!", "Mitglied")
	server.createUser("cloud-b", "Member123!", "Mitglied")

	owner := newClient(t)
	server.loginAs(owner, "cloud-a", "Member123!")
	other := newClient(t)
	server.loginAs(other, "cloud-b", "Member123!")

	status, body := server.upload(owner, "/api/cloud", map[string]string{
		"visibility": "private",
		"folder":     "Tests",
	}, "secret.txt", []byte("secret-content"))
	expectStatus(t, status, http.StatusCreated, body)
	privateFile := decode[struct {
		ID int64 `json:"id"`
	}](t, body)

	status, body = server.request(other, http.MethodGet, "/api/cloud/"+itoa(privateFile.ID)+"/download", nil, false)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(owner, http.MethodGet, "/api/cloud/"+itoa(privateFile.ID)+"/download", nil, false)
	expectStatus(t, status, http.StatusOK, body)
	if string(body) != "secret-content" {
		t.Fatalf("unexpected download content: %q", body)
	}

	status, body = server.request(other, http.MethodDelete, "/api/cloud/"+itoa(privateFile.ID), nil, true)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(owner, http.MethodDelete, "/api/cloud/"+itoa(privateFile.ID), nil, true)
	expectStatus(t, status, http.StatusOK, body)

	status, body = server.upload(owner, "/api/cloud", map[string]string{"visibility": "team"}, "team.txt", []byte("team-content"))
	expectStatus(t, status, http.StatusCreated, body)
	teamFile := decode[struct {
		ID int64 `json:"id"`
	}](t, body)
	status, body = server.request(other, http.MethodGet, "/api/cloud/"+itoa(teamFile.ID)+"/download", nil, false)
	expectStatus(t, status, http.StatusOK, body)
	if string(body) != "team-content" {
		t.Fatalf("unexpected team download content: %q", body)
	}
}

func TestAvatarUploadValidation(t *testing.T) {
	server := newTestServer(t)
	client := newClient(t)
	server.loginAs(client, "admin", adminPassword)

	status, body := server.upload(client, "/api/me/avatar", nil, "not-an-image.txt", []byte("hello"))
	expectStatus(t, status, http.StatusBadRequest, body)

	png, err := base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=")
	if err != nil {
		t.Fatalf("decode png: %v", err)
	}
	status, body = server.upload(client, "/api/me/avatar", nil, "avatar.png", png)
	expectStatus(t, status, http.StatusOK, body)
	response := decode[model.MeResponse](t, body)
	if !strings.HasPrefix(response.User.Avatar, "/uploads/avatars/") {
		t.Fatalf("unexpected avatar path: %s", response.User.Avatar)
	}
	stored := filepath.Join(server.config.UploadsDir, strings.TrimPrefix(response.User.Avatar, "/uploads/"))
	if _, err := os.Stat(stored); err != nil {
		t.Fatalf("uploaded avatar missing: %v", err)
	}
}
