// Package storage kÃ¼mmert sich um Profilbilder, HintergrÃ¼nde und Cloud-Dateien.
package storage

import (
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"teamintranet/backend/internal/httpx"
)

// Service kennt die Ablageorte fÃ¼r Uploads und Cloud-Dateien.
type Service struct {
	UploadsDir string
	CloudDir   string
}

// New erstellt den Storage-Service.
func New(uploadsDir, cloudDir string) *Service {
	return &Service{UploadsDir: uploadsDir, CloudDir: cloudDir}
}

var imageExtensions = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
	"image/gif":  ".gif",
}

// SaveImage validiert den echten Dateiinhalt und speichert das Bild unter
// einem zufÃ¤lligen Dateinamen. Der RÃ¼ckgabewert ist die Ã¶ffentliche URL.
func (s *Service) SaveImage(w http.ResponseWriter, r *http.Request, field, subdir string, maxBytes int64) (string, error) {
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes+(1<<20))
	if err := r.ParseMultipartForm(8 << 20); err != nil {
		return "", newUserError("Bild konnte nicht gelesen werden")
	}
	defer r.MultipartForm.RemoveAll()
	file, header, err := r.FormFile(field)
	if err != nil {
		return "", newUserError("Keine Datei ausgewÃ¤hlt")
	}
	defer file.Close()
	if header.Size > maxBytes {
		return "", newUserError("Die Datei ist zu groÃŸ")
	}

	headerBytes := make([]byte, 512)
	n, err := file.Read(headerBytes)
	if err != nil && err != io.EOF {
		return "", newUserError("Bild konnte nicht gelesen werden")
	}
	extension, ok := imageExtensions[http.DetectContentType(headerBytes[:n])]
	if !ok {
		return "", newUserError("Nur JPG, PNG, WEBP oder GIF sind erlaubt")
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return "", newUserError("Bild konnte nicht gelesen werden")
	}

	token, err := httpx.RandomToken(18)
	if err != nil {
		return "", newUserError("Bild konnte nicht gespeichert werden")
	}
	storedName := token + extension
	directory := filepath.Join(s.UploadsDir, subdir)
	if err := os.MkdirAll(directory, 0o755); err != nil {
		return "", newUserError("Bild konnte nicht gespeichert werden")
	}
	destinationPath := filepath.Join(directory, storedName)
	destination, err := os.Create(destinationPath)
	if err != nil {
		return "", newUserError("Bild konnte nicht gespeichert werden")
	}
	if _, err := io.Copy(destination, io.LimitReader(file, maxBytes)); err != nil {
		destination.Close()
		os.Remove(destinationPath)
		return "", newUserError("Bild konnte nicht gespeichert werden")
	}
	destination.Close()
	return "/uploads/" + subdir + "/" + storedName, nil
}

// RemoveUpload lÃ¶scht eine zuvor gespeicherte Datei, ohne aus dem Upload-Ordner auszubrechen.
func (s *Service) RemoveUpload(urlPath string) {
	if !strings.HasPrefix(urlPath, "/uploads/") {
		return
	}
	relative := filepath.Clean(strings.TrimPrefix(urlPath, "/uploads/"))
	if strings.HasPrefix(relative, "..") {
		return
	}
	fullPath := filepath.Join(s.UploadsDir, relative)
	base := filepath.Clean(s.UploadsDir)
	if !strings.HasPrefix(fullPath, base+string(os.PathSeparator)) {
		return
	}
	if err := os.Remove(fullPath); err != nil && !os.IsNotExist(err) {
		log.Printf("remove upload %s: %v", fullPath, err)
	}
}

// SanitizeFilename entfernt Pfadanteile und Steuerzeichen aus Dateinamen.
func SanitizeFilename(name string) string {
	name = filepath.Base(strings.TrimSpace(name))
	name = strings.Map(func(r rune) rune {
		if r < 32 || r == 127 || r == '/' || r == '\\' {
			return -1
		}
		return r
	}, name)
	if name == "" || name == "." {
		name = "datei"
	}
	runes := []rune(name)
	if len(runes) > 180 {
		name = string(runes[:180])
	}
	return name
}

// FileExtension liefert eine kurze, sichere Endung.
func FileExtension(name string) string {
	extension := strings.ToLower(filepath.Ext(name))
	if len(extension) > 12 {
		return ""
	}
	return extension
}

// CloudPath erzeugt den absoluten Pfad einer Cloud-Datei.
func (s *Service) CloudPath(storedName string) string {
	return filepath.Join(s.CloudDir, filepath.Base(storedName))
}
