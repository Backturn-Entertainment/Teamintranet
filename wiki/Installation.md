# Installation

Diese Seite beschreibt das einmalige Aufsetzen der Entwicklungsumgebung.

## Voraussetzungen

| Werkzeug | Version | Wofür |
| --- | --- | --- |
| Go | **1.27 oder neuer** (siehe `backend/go.mod`) | Backend |
| Node.js | **20.19+ oder 22.12+** (Vite 7) | Frontend |
| npm | wird mit Node.js installiert | Frontend-Abhängigkeiten |
| Git | beliebig aktuell | Repository klonen |

SQLite muss **nicht** separat installiert werden. Das Backend nutzt
`modernc.org/sqlite`, einen reinen Go-Treiber ohne CGO.

## 1. Go installieren

### Windows

**Variante A – winget (empfohlen):**

```powershell
winget install --id GoLang.Go -e
```

**Variante B – Installer:**

1. <https://go.dev/dl/> öffnen
2. Windows-Installer (`.msi`) für deine Architektur herunterladen
3. Installer ausführen (installiert standardmäßig nach `C:\Program Files\Go`)

Danach **Terminal neu öffnen** und prüfen:

```powershell
go version
```

Erwartet: `go version go1.27... windows/amd64` (oder neuer).

Meldet PowerShell `go` nicht als Befehl, obwohl Go installiert ist, den Pfad
ergänzen:

```powershell
$env:Path += ";C:\Program Files\Go\bin"
```

Dauerhaft: *Systemeigenschaften → Umgebungsvariablen → Path → Bearbeiten* und
`C:\Program Files\Go\bin` hinzufügen.

### macOS

```bash
brew install go
go version
```

Alternativ den Installer von <https://go.dev/dl/> verwenden.

### Linux

Die Paketquellen der Distributionen sind oft zu alt. Offizielles Tarball nutzen:

```bash
# Version ggf. anpassen
curl -LO https://go.dev/dl/go1.27.0.linux-amd64.tar.gz
sudo rm -rf /usr/local/go
sudo tar -C /usr/local -xzf go1.27.0.linux-amd64.tar.gz

# In ~/.profile oder ~/.bashrc ergänzen
export PATH="$PATH:/usr/local/go/bin"
```

Terminal neu öffnen und prüfen:

```bash
go version
```

## 2. Node.js installieren

### Windows

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

Terminal neu öffnen und prüfen:

```powershell
node --version
npm --version
```

### macOS

```bash
brew install node
```

### Linux

Empfohlen: NodeSource oder <https://nodejs.org/en/download>. Wichtig ist eine
Version, die zu Vite 7 passt (Node 20.19+ oder 22.12+).

## 3. Repository klonen

```bash
git clone https://github.com/Backturn-Entertainment/Teamintranet.git
cd Teamintranet
```

## 4. Backend-Abhängigkeiten laden

```bash
cd backend
go mod download
```

Optional einmal kompilieren, um die Installation zu prüfen:

```bash
go build ./...
```

## 5. Frontend-Abhängigkeiten laden

```bash
cd ../frontend
npm install
```

## Installation prüfen

```bash
# im Ordner backend
go version
go build ./...

# im Ordner frontend
node --version
npm run typecheck
```

Wenn alle Befehle ohne Fehler durchlaufen, geht es weiter mit
[Entwicklung](Entwicklung.md).
