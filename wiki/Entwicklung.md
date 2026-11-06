# Entwicklung

Diese Seite beschreibt den Start der Entwicklungsumgebung. Voraussetzung ist
eine abgeschlossene [Installation](Installation.md).

## Schnellstart

Es werden **zwei Terminals** benötigt.

**Terminal 1 – Backend:**

```powershell
cd backend
go run ./cmd/server
```

Der Server läuft danach auf <http://localhost:8080>.

**Terminal 2 – Frontend:**

```powershell
cd frontend
npm run dev
```

Im Browser <http://localhost:5173> öffnen. Vite leitet `/api` und `/uploads`
automatisch an das Backend auf Port `8080` weiter.

> Im Dev-Modus immer Port **5173** verwenden. Port 8080 liefert nur dann das
> Frontend aus, wenn vorher `npm run build` gelaufen ist.

## Erster Start und Admin-Konto

Beim ersten Start legt das Backend die Datenbank an und erstellt einen
Administrator, sofern noch keine Benutzer existieren:

- Benutzername: `admin`
- Passwort: aus `ADMIN_PASSWORD`, sonst wird ein zufälliges Passwort erzeugt
  und **einmalig im Backend-Log ausgegeben**

Passwort vor dem ersten Start setzen (mindestens 8 Zeichen):

```powershell
$env:ADMIN_PASSWORD = "mein-sicheres-passwort"
go run ./cmd/server
```

Das Passwort wird nur beim Anlegen des Kontos verwendet. Spätere Änderungen von
`ADMIN_PASSWORD` haben keinen Einfluss mehr auf den bestehenden Benutzer.
Passwort nach dem ersten Login in den Einstellungen ändern.

## Umgebungsvariablen (Backend)

Alle Variablen sind optional. Relative Pfade beziehen sich auf das
Arbeitsverzeichnis, also auf `backend/`.

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `PORT` | `8080` | HTTP-Port des Go-Servers |
| `DB_PATH` | `data/teamintranet.db` | Pfad zur SQLite-Datenbank |
| `DATA_DIR` | `data` | Basisverzeichnis für Laufzeitdaten |
| `UPLOADS_DIR` | `data/uploads` | Avatare und Hintergründe |
| `CLOUD_DIR` | `data/cloud` | Dateien der Team-Cloud |
| `WEB_DIR` | `../frontend/dist` | Gebautes Frontend |
| `APP_NAME` | `BACKTURN Intranet` | Anzeigename |
| `ADMIN_PASSWORD` | *(leer)* | Startpasswort des Admin-Kontos (min. 8 Zeichen) |
| `COOKIE_SECURE` | `false` | `true` hinter HTTPS setzen |
| `TRUST_PROXY` | `false` | `true`, wenn ein Reverse-Proxy davor läuft |
| `SESSION_HOURS` | `168` | Gültigkeit einer Session in Stunden |
| `DISCORD_WEBHOOK_URL` | *(leer)* | Webhook für Discord-Benachrichtigungen |

Beispiel für einen abweichenden Port:

```powershell
$env:PORT = "8081"
go run ./cmd/server
```

Das Frontend muss dann ebenfalls angepasst werden:

```powershell
$env:VITE_API_TARGET = "http://localhost:8081"
npm run dev
```

Unter Linux/macOS funktioniert die Kurzform:

```bash
PORT=8081 go run ./cmd/server
VITE_API_TARGET=http://localhost:8081 npm run dev
```

## Produktions-Build

```powershell
cd frontend
npm run build
```

Das erzeugt `frontend/dist`. Danach das Backend starten – es liefert das
gebaute Frontend selbst aus:

```powershell
cd ../backend
go run ./cmd/server
```

Aufruf: <http://localhost:8080>.

## Tests und Prüfungen

```powershell
# Backend
cd backend
go test ./...
go vet ./...

# Frontend
cd frontend
npm run typecheck
npm run build
```

## Laufzeitdaten zurücksetzen

Datenbank, Uploads und Cloud-Dateien liegen unter `backend/data/` und sind per
`.gitignore` vom Repository ausgeschlossen.

Um mit einer leeren Datenbank neu zu beginnen:

1. Backend stoppen.
2. `backend/data/teamintranet.db`, `teamintranet.db-wal` und
   `teamintranet.db-shm` löschen.
3. Backend neu starten.

> Dabei gehen alle Benutzer, Beiträge, Uploads und Einstellungen verloren.

## Fehlerbehebung

| Problem | Lösung |
| --- | --- |
| `go` wird nicht als Befehl erkannt | `C:\Program Files\Go\bin` zum `Path` hinzufügen und Terminal neu öffnen |
| `go.mod requires go >= 1.27` | Go auf 1.27 oder neuer aktualisieren |
| `npm install` scheitert mit Engine-Fehler | Node.js auf 20.19+ bzw. 22.12+ aktualisieren |
| Port 8080 bereits belegt | `PORT` ändern und `VITE_API_TARGET` im Frontend anpassen |
| Frontend zeigt API-Fehler | Läuft das Backend auf dem erwarteten Port? |
| Meldung „frontend build not found“ | Im Dev-Modus normal – Vite auf Port 5173 nutzen |
| `ADMIN_PASSWORD must contain at least 8 characters` | Passwort mit mindestens 8 Zeichen setzen |
| Admin-Passwort unbekannt | Nur über eine neue Datenbank zurücksetzen (siehe oben) oder als eingeloggter Admin ändern |

## Projektstruktur

```text
Teamintranet/
├── backend/
│   ├── cmd/server/          Einstiegspunkt (main.go)
│   ├── internal/api/        HTTP-Handler und Routen
│   ├── internal/auth/       Sessions, Passwörter, TOTP
│   ├── internal/database/   SQLite, Schema, Seed
│   ├── internal/httpx/      Middleware und Response-Helfer
│   ├── internal/config/     Umgebungsvariablen
│   └── data/                Laufzeitdaten (nicht im Git)
├── frontend/
│   ├── src/                 React-Anwendung
│   └── dist/                Build-Ergebnis (nicht im Git)
└── wiki/                    Diese Dokumentation
```
