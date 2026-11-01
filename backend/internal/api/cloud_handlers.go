package api

import (
	"fmt"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
	"teamintranet/backend/internal/model"
	"teamintranet/backend/internal/storage"
)

// CloudFile beschreibt eine Datei in der Team-Cloud.
type CloudFile struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Size        int64  `json:"size"`
	Mime        string `json:"mime"`
	OwnerID     int64  `json:"ownerId"`
	OwnerName   string `json:"ownerName"`
	OwnerAvatar string `json:"ownerAvatar"`
	Visibility  string `json:"visibility"`
	Folder      string `json:"folder"`
	CreatedAt   string `json:"createdAt"`
}

const cloudSelect = `SELECT c.id, c.name, c.size, c.mime, c.owner_id, u.display_name, u.avatar,
	c.visibility, c.folder, c.created_at
	FROM cloud_files c JOIN users u ON u.id = c.owner_id`

func scanCloudFile(row interface{ Scan(dest ...any) error }) (*CloudFile, error) {
	var file CloudFile
	err := row.Scan(
		&file.ID, &file.Name, &file.Size, &file.Mime, &file.OwnerID,
		&file.OwnerName, &file.OwnerAvatar, &file.Visibility, &file.Folder, &file.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &file, nil
}

func (s *Server) getCloudFile(id int64) (*CloudFile, error) {
	return scanCloudFile(s.DB.QueryRow(cloudSelect+` WHERE c.id = ?`, id))
}

// handleListCloud zeigt Team-Dateien und eigene private Dateien.
func (s *Server) handleListCloud(w http.ResponseWriter, r *http.Request, user *model.User) {
	query := cloudSelect
	arguments := []any{}
	if !isAdministrator(user) {
		query += ` WHERE c.visibility = 'team' OR c.owner_id = ?`
		arguments = append(arguments, user.ID)
	}
	query += ` ORDER BY c.created_at DESC LIMIT 500`
	rows, err := s.DB.Query(query, arguments...)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Cloud-Dateien konnten nicht geladen werden")
		return
	}
	defer rows.Close()

	items := []*CloudFile{}
	var totalSize int64
	for rows.Next() {
		file, err := scanCloudFile(rows)
		if err == nil {
			items = append(items, file)
			totalSize += file.Size
		}
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"items": items, "totalSize": totalSize})
}

// handleUploadCloud speichert eine Datei (max. 50 MB) lokal im Datenverzeichnis.
func (s *Server) handleUploadCloud(w http.ResponseWriter, r *http.Request, user *model.User) {
	const maxSize = 50 << 20
	r.Body = http.MaxBytesReader(w, r.Body, maxSize+(5<<20))
	if err := r.ParseMultipartForm(16 << 20); err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Datei konnte nicht gelesen werden (max. 50 MB)")
		return
	}
	defer r.MultipartForm.RemoveAll()
	file, header, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, "Keine Datei ausgewÃ¤hlt")
		return
	}
	defer file.Close()
	if header.Size > maxSize {
		httpx.WriteError(w, http.StatusBadRequest, "Die Datei ist zu groÃŸ (maximal 50 MB)")
		return
	}
	visibility := strings.TrimSpace(r.FormValue("visibility"))
	if visibility == "" {
		visibility = "team"
	}
	if visibility != "team" && visibility != "private" {
		httpx.WriteError(w, http.StatusBadRequest, "UngÃ¼ltige Sichtbarkeit")
		return
	}
	folder, err := httpx.ClampText(r.FormValue("folder"), 48)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	originalName := storage.SanitizeFilename(header.Filename)
	token, err := httpx.RandomToken(18)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Datei konnte nicht gespeichert werden")
		return
	}
	storedName := token + storage.FileExtension(originalName)
	if err := os.MkdirAll(s.Cfg.CloudDir, 0o755); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Datei konnte nicht gespeichert werden")
		return
	}
	destinationPath := filepath.Join(s.Cfg.CloudDir, storedName)
	destination, err := os.Create(destinationPath)
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Datei konnte nicht gespeichert werden")
		return
	}

	headerBytes := make([]byte, 512)
	n, _ := file.Read(headerBytes)
	mimeType := http.DetectContentType(headerBytes[:n])
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		destination.Close()
		os.Remove(destinationPath)
		httpx.WriteError(w, http.StatusInternalServerError, "Datei konnte nicht gespeichert werden")
		return
	}
	if _, err := io.Copy(destination, io.LimitReader(file, maxSize)); err != nil {
		destination.Close()
		os.Remove(destinationPath)
		httpx.WriteError(w, http.StatusInternalServerError, "Datei konnte nicht gespeichert werden")
		return
	}
	destination.Close()

	result, err := s.DB.Exec(
		`INSERT INTO cloud_files (name, stored_name, size, mime, owner_id, visibility, folder, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		originalName, storedName, header.Size, mimeType, user.ID, visibility, folder, database.Now(),
	)
	if err != nil {
		os.Remove(destinationPath)
		httpx.WriteError(w, http.StatusInternalServerError, "Datei konnte nicht gespeichert werden")
		return
	}
	id, _ := result.LastInsertId()
	s.audit(user.ID, "cloud.upload", "cloud_file", fmt.Sprint(id), "Datei hochgeladen: "+originalName)
	created, _ := s.getCloudFile(id)
	httpx.WriteJSON(w, http.StatusCreated, created)
}

// handleDownloadCloud prÃ¼ft Zugriff und streamt die Datei.
func (s *Server) handleDownloadCloud(w http.ResponseWriter, r *http.Request, user *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	file, err := s.getCloudFile(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Datei nicht gefunden")
		return
	}
	if file.Visibility != "team" && file.OwnerID != user.ID && !isAdministrator(user) {
		httpx.WriteError(w, http.StatusForbidden, "Keine Berechtigung fÃ¼r diese Datei")
		return
	}
	var storedName string
	if err := s.DB.QueryRow(`SELECT stored_name FROM cloud_files WHERE id = ?`, id).Scan(&storedName); err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Datei nicht gefunden")
		return
	}
	fileHandle, err := os.Open(s.Storage.CloudPath(storedName))
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Datei ist nicht mehr verfÃ¼gbar")
		return
	}
	defer fileHandle.Close()
	info, err := fileHandle.Stat()
	if err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Datei konnte nicht gelesen werden")
		return
	}
	w.Header().Set("Content-Type", file.Mime)
	if disposition := mime.FormatMediaType("attachment", map[string]string{"filename": file.Name}); disposition != "" {
		w.Header().Set("Content-Disposition", disposition)
	}
	http.ServeContent(w, r, file.Name, info.ModTime(), fileHandle)
}

// handleDeleteCloud lÃ¶scht eigene Dateien; Administratoren dÃ¼rfen alle lÃ¶schen.
func (s *Server) handleDeleteCloud(w http.ResponseWriter, r *http.Request, user *model.User) {
	id, err := httpx.PathID(r)
	if err != nil {
		httpx.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}
	file, err := s.getCloudFile(id)
	if err != nil {
		httpx.WriteError(w, http.StatusNotFound, "Datei nicht gefunden")
		return
	}
	if file.OwnerID != user.ID && !isAdministrator(user) {
		httpx.WriteError(w, http.StatusForbidden, "Keine Berechtigung fÃ¼r diese Datei")
		return
	}
	var storedName string
	s.DB.QueryRow(`SELECT stored_name FROM cloud_files WHERE id = ?`, id).Scan(&storedName)
	if _, err := s.DB.Exec(`DELETE FROM cloud_files WHERE id = ?`, id); err != nil {
		httpx.WriteError(w, http.StatusInternalServerError, "Datei konnte nicht gelÃ¶scht werden")
		return
	}
	os.Remove(s.Storage.CloudPath(storedName))
	s.audit(user.ID, "cloud.delete", "cloud_file", fmt.Sprint(id), "Datei gelÃ¶scht: "+file.Name)
	httpx.WriteJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
