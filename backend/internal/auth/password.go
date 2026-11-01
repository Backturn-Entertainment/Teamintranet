package auth

import (
	"golang.org/x/crypto/bcrypt"
)

var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("not-a-real-password"), bcrypt.DefaultCost)

// HashPassword erzeugt einen bcrypt-Hash mit Standardkosten.
func HashPassword(password string) (string, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	return string(hash), err
}

// CheckPassword vergleicht ein Passwort mit dem gespeicherten Hash.
func CheckPassword(hash, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

// FakePasswordCheck hält die Antwortzeit bei unbekannten Benutzern konstant.
func FakePasswordCheck(password string) {
	bcrypt.CompareHashAndPassword(dummyHash, []byte(password))
}
