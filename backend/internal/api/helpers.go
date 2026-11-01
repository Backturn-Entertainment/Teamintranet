package api

import (
	"fmt"

	"teamintranet/backend/internal/database"
	"teamintranet/backend/internal/model"
)

// meResponse kombiniert Benutzerdaten mit der Anzahl ungelesener Meldungen.
func (s *Server) meResponse(user *model.User) model.MeResponse {
	return model.MeResponse{
		User:                user,
		UnreadNotifications: database.UnreadCount(s.DB, user.ID),
	}
}

// isAdministrator erkennt die Wildcard-Rolle.
func isAdministrator(user *model.User) bool {
	return model.HasPermission(user.Permissions, "*")
}

// canManageUser schützt höhere und gleichrangige Accounts vor Eingriffen.
func canManageUser(actor, target *model.User) bool {
	return actor.ID != target.ID && actor.RoleLevel > target.RoleLevel
}

// audit ist eine kurze Hülle, damit Handler nicht ständig database importieren.
func (s *Server) audit(actorID int64, action, targetType, targetID, details string) {
	database.LogAudit(s.DB, actorID, action, targetType, targetID, details)
}

// describeUser liefert einen lesbaren Namen für Audit- und Discord-Texte.
func describeUser(user *model.User) string {
	if user.DisplayName != "" {
		return user.DisplayName
	}
	return user.Username
}

// banDescription baut eine verständliche Sperrmeldung.
func banDescription(reason, until string) string {
	message := reason
	if message == "" {
		message = "Kein Grund angegeben"
	}
	if until == "" {
		return message + " · unbegrenzt"
	}
	return fmt.Sprintf("%s · bis %s", message, until)
}
