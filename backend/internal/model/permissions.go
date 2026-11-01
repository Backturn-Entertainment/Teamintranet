package model

// PermissionCatalog ist die einzige Quelle für gültige Berechtigungen.
// Das Frontend nutzt denselben Katalog über GET /api/permissions.
var PermissionCatalog = []PermissionInfo{
	{Key: "news.view", Label: "Neuigkeiten ansehen", Group: "Neuigkeiten"},
	{Key: "news.manage", Label: "Neuigkeiten verwalten", Group: "Neuigkeiten"},
	{Key: "moderation.view", Label: "Moderation ansehen", Group: "Moderation"},
	{Key: "moderation.warn", Label: "Verwarnungen erstellen", Group: "Moderation"},
	{Key: "moderation.ban", Label: "Bans verhängen und aufheben", Group: "Moderation"},
	{Key: "moderation.manage", Label: "Verwarnungen widerrufen", Group: "Moderation"},
	{Key: "admin.roles", Label: "Rollen verwalten", Group: "Administration"},
	{Key: "admin.projects", Label: "Projekte verwalten", Group: "Administration"},
	{Key: "admin.users", Label: "Accounts verwalten", Group: "Administration"},
	{Key: "team.ranks", Label: "Rangwechsel durchführen", Group: "Teamintern"},
	{Key: "team.vacations", Label: "Urlaub beantragen", Group: "Teamintern"},
	{Key: "team.vacations.manage", Label: "Urlaubsanträge entscheiden", Group: "Teamintern"},
	{Key: "team.cloud", Label: "Team-Cloud nutzen", Group: "Teamintern"},
	{Key: "team.discord", Label: "Discord-Integration verwalten", Group: "Teamintern"},
	{Key: "audit.view", Label: "Protokoll einsehen", Group: "Administration"},
}

// ValidPermissions erlaubt eine schnelle Prüfung eingehender Rollen-Daten.
var ValidPermissions = func() map[string]bool {
	result := make(map[string]bool, len(PermissionCatalog))
	for _, entry := range PermissionCatalog {
		result[entry.Key] = true
	}
	return result
}()

// HasPermission prüft eine einzelne Berechtigung inklusive Wildcard.
func HasPermission(permissions []string, permission string) bool {
	for _, entry := range permissions {
		if entry == "*" || entry == permission {
			return true
		}
	}
	return false
}

// AnyPermission ist praktisch für Seiten, die mehrere Berechtigungen akzeptieren.
func AnyPermission(permissions []string, candidates ...string) bool {
	for _, candidate := range candidates {
		if HasPermission(permissions, candidate) {
			return true
		}
	}
	return false
}
