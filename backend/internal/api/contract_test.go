package api_test

import (
	"encoding/json"
	"net/http"
	"testing"
)

// TestEmptyCollectionsAreArrays verhindert, dass leere Listen als JSON-null
// ausgeliefert werden und im Frontend bei .length abstürzen.
func TestEmptyCollectionsAreArrays(t *testing.T) {
	server := newTestServer(t)
	client := newClient(t)
	server.loginAs(client, "admin", adminPassword)

	paths := []string{
		"/api/news",
		"/api/projects",
		"/api/users",
		"/api/roles",
		"/api/warnings",
		"/api/bans",
		"/api/rank-changes",
		"/api/vacations",
		"/api/cloud",
		"/api/notifications",
		"/api/audit",
	}
	for _, path := range paths {
		status, body := server.request(client, http.MethodGet, path, nil, false)
		expectStatus(t, status, http.StatusOK, body)
		var payload struct {
			Items json.RawMessage `json:"items"`
		}
		if err := json.Unmarshal(body, &payload); err != nil {
			t.Fatalf("%s: decode: %v", path, err)
		}
		if string(payload.Items) == "null" {
			t.Fatalf("%s returned null items", path)
		}
	}

	status, body := server.request(client, http.MethodGet, "/api/dashboard", nil, false)
	expectStatus(t, status, http.StatusOK, body)
	var dashboard map[string]json.RawMessage
	if err := json.Unmarshal(body, &dashboard); err != nil {
		t.Fatalf("dashboard: %v", err)
	}
	for _, key := range []string{"recentNews", "projects", "upcomingAbsences", "onlineMembers", "warningsByMonth"} {
		if string(dashboard[key]) == "null" {
			t.Fatalf("dashboard.%s is null", key)
		}
	}
}
