// Command server startet das BACKTURN Intranet als einzelne Go-Anwendung.
package main

import (
	"context"
	"database/sql"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"teamintranet/backend/internal/api"
	"teamintranet/backend/internal/config"
	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/httpx"
)

func main() {
	log.SetFlags(log.LstdFlags | log.Lmsgprefix)
	log.SetPrefix("[intranet] ")

	cfg := config.Load()
	createDirectories(cfg)

	db, err := database.Open(cfg.DBPath)
	if err != nil {
		log.Fatalf("open database: %v", err)
	}
	defer db.Close()

	if err := database.Migrate(db); err != nil {
		log.Fatalf("migrate database: %v", err)
	}
	if err := database.Seed(db, cfg.AdminPassword); err != nil {
		log.Fatalf("seed database: %v", err)
	}

	application := api.New(db, cfg)
	mux := http.NewServeMux()
	application.RegisterRoutes(mux)
	registerStatic(mux, cfg, application)

	handler := httpx.RecoverPanics(
		httpx.RequestLogger(
			httpx.SecurityHeaders(
				httpx.CSRFGuard(mux),
			),
		),
	)
	server := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       120 * time.Second,
		WriteTimeout:      120 * time.Second,
		IdleTimeout:       120 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	database.CleanupExpired(db)
	go startMaintenanceWorker(ctx, db)

	go func() {
		log.Printf("BACKTURN Intranet listening on http://localhost:%s", cfg.Port)
		if httpx.EnsureWebDirExists(cfg.WebDir) {
			log.Printf("serving frontend from %s", cfg.WebDir)
		} else {
			log.Printf("frontend build not found at %s (dev mode: run Vite in ./frontend)", cfg.WebDir)
		}
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("shutting down...")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = server.Shutdown(shutdownCtx)
}

// createDirectories stellt Datenbank-, Upload- und Cloud-Pfade sicher.
func createDirectories(cfg config.Config) {
	for _, directory := range []string{
		cfg.DataDir,
		cfg.UploadsDir,
		filepath.Join(cfg.UploadsDir, "avatars"),
		filepath.Join(cfg.UploadsDir, "backgrounds"),
		cfg.CloudDir,
	} {
		if err := os.MkdirAll(directory, 0o755); err != nil {
			log.Fatalf("create directory %s: %v", directory, err)
		}
	}
}

// registerStatic liefert geschützte Uploads und den gebauten React-Bundle aus.
func registerStatic(mux *http.ServeMux, cfg config.Config, application *api.Server) {
	uploads := http.StripPrefix("/uploads/", http.FileServer(http.Dir(cfg.UploadsDir)))
	protectedUploads := application.ProtectFiles(uploads)
	mux.Handle("GET /uploads/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "private, max-age=604800")
		protectedUploads.ServeHTTP(w, r)
	}))

	if httpx.EnsureWebDirExists(cfg.WebDir) {
		mux.HandleFunc("/", httpx.SPAHandler(cfg.WebDir))
		return
	}
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Write([]byte("BACKTURN Intranet API läuft. Frontend-Build fehlt – starte den Vite-Dev-Server im Ordner frontend.\n"))
	})
}

// startMaintenanceWorker hebt abgelaufene Bans auf und räumt regelmäßig
// abgelaufene Sessions sowie Login-Challenges auf.
func startMaintenanceWorker(ctx context.Context, db *sql.DB) {
	banTicker := time.NewTicker(time.Minute)
	cleanupTicker := time.NewTicker(10 * time.Minute)
	defer banTicker.Stop()
	defer cleanupTicker.Stop()
	for {
		select {
		case <-banTicker.C:
			if count := database.ExpireBans(db); count > 0 {
				log.Printf("expired %d ban(s)", count)
			}
		case <-cleanupTicker.C:
			database.CleanupExpired(db)
		case <-ctx.Done():
			return
		}
	}
}
