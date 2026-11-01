package httpx

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"
)

// PathID liest eine positive numerische ID aus dem URL-Pfad.
func PathID(r *http.Request) (int64, error) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		return 0, errors.New("Ungültige ID")
	}
	return id, nil
}

// ClientIP liefert die aufrufende Adresse. X-Forwarded-For wird nur hinter
// einem vertrauenswürdigen Reverse Proxy akzeptiert, damit das Rate-Limit
// nicht durch gefälschte Header umgangen werden kann.
func ClientIP(r *http.Request, trustProxy bool) string {
	if trustProxy {
		if forwarded := r.Header.Get("X-Forwarded-For"); forwarded != "" {
			return strings.TrimSpace(strings.Split(forwarded, ",")[0])
		}
	}
	host := r.RemoteAddr
	if index := strings.LastIndex(host, ":"); index > 0 {
		host = host[:index]
	}
	return host
}

// RandomToken erzeugt ein URL-sicheres Zufallstoken für Sessions und Dateinamen.
func RandomToken(byteLength int) (string, error) {
	buffer := make([]byte, byteLength)
	if _, err := rand.Read(buffer); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(buffer), nil
}

var emailPattern = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

// ValidEmail prüft E-Mail-Adressen ohne übertriebene RFC-Validierung.
func ValidEmail(email string) bool {
	return len(email) <= 190 && emailPattern.MatchString(email)
}

var usernamePattern = regexp.MustCompile(`^[a-zA-Z0-9._-]{3,32}$`)

// ValidUsername begrenzt Benutzernamen auf sichere Zeichen.
func ValidUsername(username string) bool {
	return usernamePattern.MatchString(username)
}

var colorPattern = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)

// ValidColor stellt sicher, dass Rollenfarben als Hex-Farbe gespeichert werden.
func ValidColor(color string) bool {
	return colorPattern.MatchString(color)
}

// ClampText trimmt Eingaben und begrenzt sie auf eine Zeichenanzahl.
func ClampText(value string, max int) (string, error) {
	value = strings.TrimSpace(value)
	if len([]rune(value)) > max {
		return "", fmt.Errorf("Text darf maximal %d Zeichen lang sein", max)
	}
	return value, nil
}
