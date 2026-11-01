package api_test

import (
	"net/http"
	"testing"
	"time"
)

func TestVacationSelfApprovalIsBlocked(t *testing.T) {
	server := newTestServer(t)
	server.createUser("lead", "Leader123!", "Leitung")

	admin := newClient(t)
	server.loginAs(admin, "admin", adminPassword)
	lead := newClient(t)
	server.loginAs(lead, "lead", "Leader123!")

	start := time.Now().AddDate(0, 0, 1).Format("2006-01-02")
	end := time.Now().AddDate(0, 0, 3).Format("2006-01-02")
	status, body := server.request(admin, http.MethodPost, "/api/vacations", jsonBody(t, map[string]string{
		"startDate": start,
		"endDate":   end,
		"reason":    "Testurlaub",
	}), true)
	expectStatus(t, status, http.StatusCreated, body)
	vacation := decode[struct {
		ID int64 `json:"id"`
	}](t, body)

	status, body = server.request(admin, http.MethodPost, "/api/vacations/"+itoa(vacation.ID)+"/decide", jsonBody(t, map[string]string{
		"status": "approved",
	}), true)
	expectStatus(t, status, http.StatusForbidden, body)

	status, body = server.request(lead, http.MethodPost, "/api/vacations/"+itoa(vacation.ID)+"/decide", jsonBody(t, map[string]string{
		"status": "approved",
	}), true)
	expectStatus(t, status, http.StatusOK, body)
}
