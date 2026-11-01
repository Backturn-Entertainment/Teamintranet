// Package model enthält die zentralen Datentypen des Intranets.
// Die Typen sind bewusst frei von HTTP und Datenbanklogik, damit sie
// überall wiederverwendet werden können.
package model

// User ist die Sicht auf einen Account, die an das Frontend ausgeliefert wird.
type User struct {
	ID           int64    `json:"id"`
	Username     string   `json:"username"`
	Email        string   `json:"email,omitempty"`
	DisplayName  string   `json:"displayName"`
	PasswordHash string   `json:"-"`
	RoleID       int64    `json:"roleId"`
	RoleName     string   `json:"roleName"`
	RoleColor    string   `json:"roleColor"`
	RoleLevel    int      `json:"roleLevel"`
	Permissions  []string `json:"permissions"`
	Avatar       string   `json:"avatar"`
	Background   string   `json:"background"`
	TotpEnabled  bool     `json:"totpEnabled"`
	TotpSecret   string   `json:"-"`
	IsActive     bool     `json:"isActive"`
	IsBanned     bool     `json:"isBanned"`
	BanReason    string   `json:"banReason,omitempty"`
	BanUntil     string   `json:"banUntil,omitempty"`
	CreatedAt    string   `json:"createdAt"`
	LastSeenAt   string   `json:"lastSeenAt,omitempty"`
}

// Role bündelt Berechtigungen und eine Rangstufe.
// Höhere Level dürfen niedrigere Level moderieren bzw. verwalten.
type Role struct {
	ID          int64    `json:"id"`
	Name        string   `json:"name"`
	Color       string   `json:"color"`
	Level       int      `json:"level"`
	Permissions []string `json:"permissions"`
	IsSystem    bool     `json:"isSystem"`
	UserCount   int      `json:"userCount"`
	CreatedAt   string   `json:"createdAt"`
}

// PermissionInfo beschreibt einen Eintrag im Berechtigungskatalog.
type PermissionInfo struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	Group string `json:"group"`
}

// MeResponse ist die Standardantwort für alles rund um den eigenen Account.
type MeResponse struct {
	User                *User `json:"user"`
	UnreadNotifications int   `json:"unreadNotifications"`
}
