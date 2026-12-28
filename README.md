# Finale – Das Duell

Ein eigenständiges Quiz-Finale für zwei Personen an einem Gerät. Beide schreiben ihre Antworten verdeckt auf Papier, dann entscheidet der Herausforderer: dem Showmaster glauben oder eine Münze setzen und anzweifeln. Die animierte Figur „Margot“ moderiert. Die App ist eine deutschsprachige PWA, braucht kein Konto und keinen API-Key und läuft nach dem ersten Laden offline.

![Die Entscheidung: glauben oder anzweifeln](docs/screenshots/desktop-07b-entscheidung.jpg)

## Voraussetzungen

- Node.js 22 oder neuer (getestet mit 22.24) und npm
- ein aktueller Browser

## Installation und lokaler Start

```bash
npm ci
npm run dev        # Entwicklung, ohne Service Worker
```

## Produktions-Build

```bash
npm run build      # Typprüfung und Build nach dist/
npm run preview    # http://localhost:4173, mit Service Worker
```

`dist/` ist eine rein statische Website mit relativen Pfaden und läuft auch in einem Unterordner. Für Installation und Offline-Betrieb muss sie über **HTTPS** (oder `localhost`) ausgeliefert werden. Das Öffnen von `index.html` per Doppelklick funktioniert nicht.

## Veröffentlichen mit GitHub Pages

`.github/workflows/pages.yml` prüft, baut und veröffentlicht bei jedem Push auf `main`. Einmalig nötig: unter „Settings“, „Pages“ als Quelle „GitHub Actions“ wählen. Für private Repositories setzt GitHub Pages einen bezahlten Tarif voraus.

## Offline-Erststart

1. Die App einmal mit Internetverbindung öffnen.
2. Warten, bis auf der Startseite „Offline bereit“ steht.
3. Ab dann startet und spielt sie ohne Netz.

## Als App installieren

| Plattform | Weg |
|---|---|
| Android, Chrome | Menü, dann „App installieren“ oder „Zum Startbildschirm hinzufügen“ |
| iPhone und iPad, Safari | Teilen, dann „Zum Home-Bildschirm“ |
| Windows, macOS, Linux mit Chrome oder Edge | Installationssymbol in der Adresszeile |
| macOS, Safari | Ablage, dann „Zum Dock hinzufügen“ |

Die Menütexte unterscheiden sich je nach Browserversion. Die Installation wurde auf echten Geräten noch nicht geprüft, siehe [TEST_REPORT.md](TEST_REPORT.md).

## Befehle

| Befehl | Zweck |
|---|---|
| `npm test` | Unit-Tests |
| `npm run e2e` | Browsertests, benötigt vorher `npm run build` und einmalig `npx playwright install chromium` |
| `npm run balance` | Siegchancen des Regelwerks berechnen |
| `npm run questions:verify` | Grundfragen gegen Wikipedia prüfen und neu erzeugen (Internet nötig) |
| `npm run screenshots` | Bilder für die visuelle Abnahme, benötigt laufendes `npm run preview` |
| `npm run icons` | App-Symbole neu erzeugen |

## Dokumente

[Bedienungsanleitung](docs/ANLEITUNG.md) · [Regeln](RULES.md) · [Architektur](ARCHITECTURE.md) · [Entscheidungen](DECISIONS.md) · [Testbericht](TEST_REPORT.md) · [Lizenzen](ASSET_LICENSES.md) · [Versionshinweise](RELEASE_NOTES.md) · [Fragenbelege](docs/QUESTION_EVIDENCE.md)
