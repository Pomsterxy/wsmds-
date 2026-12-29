# Architektur

React und TypeScript, gebaut mit Vite. Es gibt keinen Server. Die Spiellogik ist von Oberfläche, Ton und Speicher getrennt.

## Module

| Ordner | Aufgabe |
|---|---|
| `src/game` | Regelwerk, Zustandsmaschine (`engine.ts`), Antwortprüfung, Fragenauswahl. Reine Funktionen ohne Browserzugriff |
| `src/questions` | Grundfragen, Prüfung, Import und Export |
| `src/moderator` | Textvarianten, Sprachausgabe (`recorded.ts`: Aufnahmen, `speech.ts`: Ablauf und Gerätestimme), optionale Spracheingabe |
| `src/audio` | Musik und Effekte, live mit WebAudio erzeugt, Tempo der Aufnahmen |
| `src/storage` | IndexedDB, Einstellungen, Sicherung, Tab-Sperre |
| `src/pwa` | Service Worker und Update-Ablauf |
| `src/store.ts` | Verbindet Logik, Speicher und Ausgabe |
| `src/screens`, `src/components`, `src/styles` | Oberfläche |
| `tools` | Fragenprüfung, Balance-Rechnung, Symbole, Bilder, Stimmaufnahmen (`tools/voice/build.sh`) |

## Datenfluss

1. Eine Schaltfläche schickt eine Aktion mit dem `stepToken` des sichtbaren Schritts an den Store.
2. Der Store verwirft veraltete Token. So buchen doppelte oder überholte Klicks nicht zweimal.
3. `applyAction(session, action, now)` prüft den Übergang und liefert eine neue Session oder lehnt ab.
4. Der Store sichert Session, Fragenverbrauch und gegebenenfalls Verlauf in **einer** IndexedDB-Transaktion.
5. Oberfläche und `useDirector` reagieren auf den neuen Zustand. Sprache und Ton lösen nie Punkte aus.

Punktestände und Münzen werden immer aus den gebuchten Runden berechnet, nie einzeln hochgezählt.

## Zustandsmaschine

```mermaid
stateDiagram-v2
  [*] --> INTRO
  INTRO --> ROUND_PREPARE
  ROUND_PREPARE --> QUESTION_PRESENT
  QUESTION_PRESENT --> THINKING
  THINKING --> ANSWERS_LOCKED: beide bestätigt
  ANSWERS_LOCKED --> CAPTURE: Antwort eintragen
  ANSWERS_LOCKED --> EVALUATE: Auflösen
  CAPTURE --> EVALUATE
  EVALUATE --> CONFIRM: unklar oder Zettelvergleich
  EVALUATE --> REVEAL: eindeutig
  CONFIRM --> CAPTURE: Eingabe ändern
  CONFIRM --> REVEAL: gemeinsam bestätigt
  CONFIRM --> QUESTION_REPLACEMENT
  QUESTION_REPLACEMENT --> CONFIRM: zurück
  QUESTION_REPLACEMENT --> ROUND_PREPARE
  REVEAL --> CONFIRM: Wertung ändern
  REVEAL --> DOUBT: Herausforderer geprüft
  REVEAL --> ROUND_SUMMARY: Showmaster geprüft oder 5. Punkt
  DOUBT --> ROUND_SUMMARY: glauben
  DOUBT --> CAPTURE: anzweifeln, Antwort eintragen
  DOUBT --> EVALUATE: anzweifeln, Zettelvergleich
  ROUND_SUMMARY --> ROUND_PREPARE: nächste Frage
  ROUND_SUMMARY --> FINISH: 5 Punkte oder keine Münze
  ROUND_SUMMARY --> QUESTIONS_EXHAUSTED: Plan verbraucht
  QUESTIONS_EXHAUSTED --> ROUND_PREPARE: weitere aus dem Pool
  QUESTIONS_EXHAUSTED --> FINISH: Unentschieden
```

CAPTURE bis REVEAL laufen erst für den Herausforderer und nur nach einem Zweifel auch für den Showmaster. `round.turn` sagt, wer dran ist. Maßgeblich ist `src/game/engine.ts`. Abbruch (`ABORTED`) ist aus jedem laufenden Zustand möglich, Pause ist ein eigenes Feld der Session.

## Speicher

IndexedDB `finale-das-duell`, Schema 1:

| Bereich | Inhalt |
|---|---|
| `session` | laufende Partie mit eingefrorenem Regelwerk, Fragenplan und Protokoll |
| `questions` | eigene Fragen |
| `overrides` | deaktivierte Grundfragen |
| `usage` | wann welche Frage zuletzt gespielt wurde |
| `history` | beendete Partien |

Einstellungen liegen im LocalStorage (`finale.settings.v1`). Partien tragen eine eigene Schemanummer (`schema: 2`). Ältere werden erkannt und mit Hinweis abgelehnt. Eine Revisionsnummer verhindert, dass ein älterer Stand einen neueren überschreibt. Die Web Locks API lässt nur einen Tab spielen. Ohne nutzbaren Speicher läuft die App mit Warnung im Arbeitsspeicher weiter. Schemaänderungen werden in `openPersistence` schrittweise über `oldVersion` ergänzt.

## Offline und Updates

Der Build schreibt die Dateiliste samt Inhalts-Hash in `sw.js`. Beim ersten Besuch werden alle Dateien gespeichert. Ein Update wartet und wird nie während einer Partie aktiviert.

## Sicherheit

Die Content Security Policy in `index.html` erlaubt nur eigene Quellen. Importierte Texte werden ausschließlich als Text dargestellt, Links nur mit `http` oder `https`. CSV-Exporte entschärfen Formeln.
