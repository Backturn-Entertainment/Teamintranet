package storage

// UserError ist ein Fehler, dessen Text direkt im Frontend angezeigt werden darf.
type UserError struct {
	Message string
}

func (e *UserError) Error() string {
	return e.Message
}

func newUserError(message string) error {
	return &UserError{Message: message}
}

// AsUserError extrahiert eine benutzerfreundliche Fehlermeldung.
func AsUserError(err error) (string, bool) {
	if userError, ok := err.(*UserError); ok {
		return userError.Message, true
	}
	return "", false
}
