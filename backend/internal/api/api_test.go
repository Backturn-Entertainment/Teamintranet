package api_test

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"testing"

	"teamintranet/backend/internal/api"
	"teamintranet/backend/internal/auth"
	"teamintranet/backend/internal/config"
	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
)

const adminPassword = "TestAdmin123!"

type testServer struct {
	t      *testing.T
	db     *sql.DB
	http   *httptest.Server
	config config.Config
}

func newTestServer(t *testing.T) *testServer {
	t.Helper()
	dir := t.TempDir()
	cfg := config.Config{
		Port:          "0",
		DBPath:        filepath.Join(dir, "test.db"),
		DataDir:       dir,
		UploadsDir:    filepath.Join(dir, "uploads"),
		CloudDir:      filepath.Join(dir, "cloud"),
		WebDir:        filepath.Join(dir, "web"),
		AppName:       "Test Intranet",
		AdminPassword: adminPassword,
		SessionHours:  1,
	}
	for _, directory := range []string{cfg.UploadsDir, filepath.Join(cfg.UploadsDir, "avatars"), filepath.Join(cfg.UploadsDir, "backgrounds"), cfg.CloudDir} {
		if err := os.MkdirAll(directory, 0o755); err != nil {
			t.Fatalf("mkdir: %v", err)
		}
	}
	db, err := database.Open(cfg.DBPath)
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	if err := database.Migrate(db); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	if err := database.Seed(db, cfg.AdminPassword); err != nil {
		t.Fatalf("seed: %v", err)
	}

	app := api.New(db, cfg)
	mux := http.NewServeMux()
	app.RegisterRoutes(mux)
	mux.Handle("GET /protected-test", app.ProtectFiles(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("protected"))
	})))
	server := httptest.NewServer(httpx.CSRFGuard(mux))
	t.Cleanup(func() {
		server.Close()
		db.Close()
	})
	return &testServer{t: t, db: db, http: server, config: cfg}
}

func newClient(t *testing.T) *http.Client {
	t.Helper()
	jar, err := cookiejar.New(nil)
	if err != nil {
		t.Fatalf("cookie jar: %v", err)
	}
	return &http.Client{Jar: jar}
}

func (s *testServer) createUser(username, password, roleName string) int64 {
	s.t.Helper()
	var roleID int64
	if err := s.db.QueryRow(`SELECT id FROM roles WHERE name = ?`, roleName).Scan(&roleID); err != nil {
		s.t.Fatalf("role %s: %v", roleName, err)
	}
	hash, err := auth.HashPassword(password)
	if err != nil {
		s.t.Fatalf("hash: %v", err)
	}
	result, err := s.db.Exec(
		`INSERT INTO users (username, email, display_name, password_hash, role_id) VALUES (?, ?, ?, ?, ?)`,
		username, username+"@test.local", "Test "+username, hash, roleID,
	)
	if err != nil {
		s.t.Fatalf("insert user: %v", err)
	}
	id, _ := result.LastInsertId()
	return id
}

func (s *testServer) request(client *http.Client, method, path string, body []byte, csrf bool) (int, []byte) {
	s.t.Helper()
	request, err := http.NewRequest(method, s.http.URL+path, bytes.NewReader(body))
	if err != nil {
		s.t.Fatalf("request: %v", err)
	}
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	if csrf {
		request.Header.Set("X-Intranet", "1")
	}
	response, err := client.Do(request)
	if err != nil {
		s.t.Fatalf("do %s %s: %v", method, path, err)
	}
	defer response.Body.Close()
	data, _ := io.ReadAll(response.Body)
	return response.StatusCode, data
}

func (s *testServer) upload(client *http.Client, path string, fields map[string]string, filename string, content []byte) (int, []byte) {
	s.t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	for key, value := range fields {
		if err := writer.WriteField(key, value); err != nil {
			s.t.Fatalf("write field: %v", err)
		}
	}
	part, err := writer.CreateFormFile("file", filename)
	if err != nil {
		s.t.Fatalf("create part: %v", err)
	}
	if _, err := part.Write(content); err != nil {
		s.t.Fatalf("write file: %v", err)
	}
	if err := writer.Close(); err != nil {
		s.t.Fatalf("close writer: %v", err)
	}

	request, err := http.NewRequest(http.MethodPost, s.http.URL+path, &body)
	if err != nil {
		s.t.Fatalf("request: %v", err)
	}
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.Header.Set("X-Intranet", "1")
	response, err := client.Do(request)
	if err != nil {
		s.t.Fatalf("upload: %v", err)
	}
	defer response.Body.Close()
	data, _ := io.ReadAll(response.Body)
	return response.StatusCode, data
}

func (s *testServer) loginAs(client *http.Client, username, password string) model.MeResponse {
	s.t.Helper()
	status, data := s.request(client, http.MethodPost, "/api/auth/login", jsonBody(s.t, map[string]string{
		"username": username,
		"password": password,
	}), true)
	if status != http.StatusOK {
		s.t.Fatalf("login %s: status %d body %s", username, status, data)
	}
	return decode[model.MeResponse](s.t, data)
}

func jsonBody(t *testing.T, value any) []byte {
	t.Helper()
	data, err := json.Marshal(value)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	return data
}

func decode[T any](t *testing.T, data []byte) T {
	t.Helper()
	var value T
	if err := json.Unmarshal(data, &value); err != nil {
		t.Fatalf("decode %T: %v (%s)", value, err, data)
	}
	return value
}

func expectStatus(t *testing.T, got, want int, body []byte) {
	t.Helper()
	if got != want {
		t.Fatalf("status = %d, want %d, body: %s", got, want, body)
	}
}

func unmarshal(data []byte, value any) error {
	return json.Unmarshal(data, value)
}

func itoa(value int64) string {
	return strconv.FormatInt(value, 10)
}
