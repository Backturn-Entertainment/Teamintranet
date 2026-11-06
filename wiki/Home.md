# BACKTURN Intranet – Wiki

Willkommen im Wiki des BACKTURN Intranet. Hier steht alles, was du zum Aufsetzen
und Entwickeln des Projekts brauchst.

## Seiten

| Seite | Inhalt |
| --- | --- |
| [Installation](Installation.md) | Go und Node installieren, Repository klonen, Abhängigkeiten laden |
| [Entwicklung](Entwicklung.md) | Backend und Frontend im Dev-Modus starten, Build, Umgebungsvariablen, Fehlerbehebung |

## Kurzüberblick

Das Projekt besteht aus zwei Teilen:

- `backend/` – Go-Server (API, SQLite, Auth, Uploads)
- `frontend/` – React + TypeScript + Vite

Im Dev-Modus laufen beide getrennt: Vite auf Port `5173` und der Go-Server auf
Port `8080`. Vite leitet `/api` und `/uploads` automatisch an das Backend weiter.

> Die Dateien in diesem Ordner können 1:1 in das GitHub-Wiki des Repositories
> übernommen werden.
