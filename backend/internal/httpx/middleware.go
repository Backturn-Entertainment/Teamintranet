package httpx

import (
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"
)

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(status int) {
	w.status = status
	w.ResponseWriter.WriteHeader(status)
}

func (w *statusWriter) Write(body []byte) (int, error) {
	if w.status == 0 {
		w.status = http.StatusOK
	}
	return w.ResponseWriter.Write(body)
}

// RequestLogger schreibt kompakte Zugriffslogs und blendet statische Uploads aus.
func RequestLogger(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		writer := &statusWriter{ResponseWriter: w}
		next.ServeHTTP(writer, r)
		if writer.status == 0 {
			writer.status = http.StatusOK
		}
		if !strings.HasPrefix(r.URL.Path, "/uploads/") || writer.status >= 400 {
			log.Printf("%s %s → %d (%s)", r.Method, r.URL.Path, writer.status, time.Since(start).Round(time.Millisecond))
		}
	})
}

// RecoverPanics verhindert, dass ein Handler den kompletten Server abstürzen lässt.
func RecoverPanics(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if recovered := recover(); recovered != nil {
				log.Printf("panic on %s %s: %v", r.Method, r.URL.Path, recovered)
				WriteError(w, http.StatusInternalServerError, "Interner Serverfehler")
			}
		}()
		next.ServeHTTP(w, r)
	})
}

// SecurityHeaders setzt eine restriktive CSP und weitere Browser-Schutzheader.
func SecurityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "same-origin")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		w.Header().Set("Content-Security-Policy",
			"default-src 'self'; img-src 'self' data: blob:; media-src 'self'; "+
				"style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; "+
				"font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
		next.ServeHTTP(w, r)
	})
}

// CSRFGuard verlangt bei schreibenden Anfragen einen Custom-Header.
// Da keine CORS-Freigabe existiert, können fremde Seiten diesen Header
// nicht ohne Preflight setzen.
func CSRFGuard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
			next.ServeHTTP(w, r)
			return
		}
		if r.Header.Get("X-Intranet") != "1" {
			WriteError(w, http.StatusForbidden, "Ungültige Anfrage")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// SPAHandler liefert gebaute React-Dateien aus und fällt für Routen auf index.html zurück.
func SPAHandler(webDir string) http.HandlerFunc {
	fileSystem := http.Dir(webDir)
	fileServer := http.FileServer(fileSystem)

	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			return
		}
		relative := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
		if relative != "" && relative != "." {
			if file, err := fileSystem.Open(relative); err == nil {
				info, statErr := file.Stat()
				file.Close()
				if statErr == nil && !info.IsDir() {
					if strings.HasPrefix(relative, "assets/") {
						w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
					}
					fileServer.ServeHTTP(w, r)
					return
				}
			}
		}
		w.Header().Set("Cache-Control", "no-cache")
		http.ServeFile(w, r, filepath.Join(webDir, "index.html"))
	}
}

// EnsureWebDirExists hilft beim Logging, ob ein Production-Build vorliegt.
func EnsureWebDirExists(webDir string) bool {
	_, err := os.Stat(filepath.Join(webDir, "index.html"))
	return err == nil
}
