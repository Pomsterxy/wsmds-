# Architektur

React und TypeScript, gebaut mit Vite. Es gibt keinen Server. Die Spiellogik ist von Oberfläche, Ton und Speicher getrennt.

## Module

| Ordner | Aufgabe |
|---|---|
| `src/game` | Regelwerk, Zustandsmaschine (`engine.ts`), Antwortprüfung, Fragenauswahl. Reine Funktionen ohne Browserzugriff |
| `src/questions` | Grundfragen, Prüfung, Import und Export |
| `src/moderator` | Textvarianten, Sprachausgabe, optionale Spracheingabe |
| `src/audio` | Musik und Effekte, live mit WebAudio erzeugt |
| `src/storage` | IndexedDB, Einstellungen, Sicherung, Tab-Sperre |
| `src/pwa` | Service Worker und Update-Ablauf |
| `src/store.ts` | Verbindet Logik, Speicher und Ausgabe |
| `src/screens`, `src/components`, `src/styles` | Oberfläche |
| `tools` | Fragenprüfung, Balance-Rechnung, Symbole, Bilder |

## Datenfluss

1. Eine Schaltfläche schickt eine Aktion mit dem `stepToken` des sichtbaren Schritts an den Store.
2. Der Store verwirft veraltete Token. So buchen doppelte oder überholte Klicks nicht zweimal.
3. `applyAction(session, action, now)` prüft den Übergang und liefert eine neue Session oder lehnt ab.
4. Der Store sichert Session, Fragenverbrauch und gegebenenfalls Verlauf in **einer** IndexedDB-Transaktion.
5. Oberfläche und `useDirector` reagieren auf den neuen Zustand. Sprache und Ton lösen nie Punkte aus.

Punktestände werden immer aus den gebuchten Runden berechnet, nie einzeln hochgezählt.

## Zustandsmaschine

```mermaid
stateDiagram-v2
  [*] --> INTRO
  INTRO --> ROUND_PREPARE
  ROUND_PREPARE --> STRATEGY_WINDOW: Risiko übrig
  ROUND_PREPARE --> QUESTION_PRESENT: kein Risiko übrig oder Schätzfrage
  STRATEGY_WINDOW --> QUESTION_PRESENT
  QUESTION_PRESENT --> THINKING
  THINKING --> ANSWERS_LOCKED: beide bestätigt
  ANSWERS_LOCKED --> CAPTURE: Antworten eintragen
  ANSWERS_LOCKED --> EVALUATE: Schnellwertung oder beide leer
  CAPTURE --> EVALUATE
  EVALUATE --> CONFIRM: unklar
  EVALUATE --> REVEAL: eindeutig
  CONFIRM --> CAPTURE: Eingabe ändern
  CONFIRM --> REVEAL: gemeinsam bestätigt
  CONFIRM --> QUESTION_REPLACEMENT
  QUESTION_REPLACEMENT --> CONFIRM: zurück
  QUESTION_REPLACEMENT --> ROUND_PREPARE
  REVEAL --> CONFIRM: Wertung ändern
  REVEAL --> ROUND_SUMMARY: buchen
  ROUND_SUMMARY --> ROUND_PREPARE: nächste Frage
  ROUND_SUMMARY --> TIEBREAK: Gleichstand nach Frage 8
  TIEBREAK --> ROUND_PREPARE: Schätzfrage
  ROUND_SUMMARY --> TIEBREAK_EXHAUSTED: keine Schätzfrage übrig
  TIEBREAK_EXHAUSTED --> ROUND_PREPARE: weitere aus dem Pool
  TIEBREAK_EXHAUSTED --> FINISH: Unentschieden
  ROUND_SUMMARY --> FINISH
```

Maßgeblich ist `src/game/engine.ts`. Abbruch (`ABORTED`) ist aus jedem laufenden Zustand möglich, Pause ist ein eigenes Feld der Session.

## Speicher

IndexedDB `finale-das-duell`, Schema 1:

| Bereich | Inhalt |
|---|---|
| `session` | laufende Partie mit eingefrorenem Regelwerk, Fragenplan und Protokoll |
| `questions` | eigene Fragen |
| `overrides` | deaktivierte Grundfragen |
| `usage` | wann welche Frage zuletzt gespielt wurde |
| `history` | beendete Partien |

Einstellungen liegen im LocalStorage (`finale.settings.v1`). Eine Revisionsnummer verhindert, dass ein älterer Stand einen neueren überschreibt. Die Web Locks API lässt nur einen Tab spielen. Ohne nutzbaren Speicher läuft die App mit Warnung im Arbeitsspeicher weiter. Schemaänderungen werden in `openPersistence` schrittweise über `oldVersion` ergänzt.

## Offline und Updates

Der Build schreibt die Dateiliste samt Inhalts-Hash in `sw.js`. Beim ersten Besuch werden alle Dateien gespeichert. Ein Update wartet und wird nie während einer Partie aktiviert.

## Sicherheit

Die Content Security Policy in `index.html` erlaubt nur eigene Quellen. Importierte Texte werden ausschließlich als Text dargestellt, Links nur mit `http` oder `https`. CSV-Exporte entschärfen Formeln.
