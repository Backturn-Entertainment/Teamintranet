// Package httpx enthält gemeinsame HTTP-Helfer, Validierung und Middleware.
package httpx

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
)

// WriteJSON serialisiert Daten mit No-Store-Cache als JSON.
func WriteJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if data != nil {
		_ = json.NewEncoder(w).Encode(data)
	}
}

// WriteError liefert einen einheitlichen Fehlertext an das Frontend.
func WriteError(w http.ResponseWriter, status int, message string) {
	WriteJSON(w, status, map[string]string{"error": message})
}

// DecodeJSON begrenzt die Request-Größe und weist mehrere JSON-Objekte ab.
func DecodeJSON(w http.ResponseWriter, r *http.Request, destination any, maxBytes int64) error {
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes)
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(destination); err != nil {
		return errors.New("Ungültige Anfrage")
	}
	if err := decoder.Decode(&struct{}{}); err != io.EOF {
		return errors.New("Ungültige Anfrage")
	}
	return nil
}
