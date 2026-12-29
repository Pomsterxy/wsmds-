# Testbericht, Version 2.4.0

Ausgeführt am 29.12.2026 in einem Linux-Container mit Node.js 22.24 und dem Chromium von Playwright 1.63 (ohne sichtbares Fenster).

| Prüfung | Ergebnis |
|---|---|
| Typprüfung und Produktions-Build | bestanden |
| Unit-Tests (`npm test`) | 93 von 93 bestanden |
| Browsertests (`npm run e2e`) | 43 von 43 bestanden, gegen den Produktions-Build |
| axe, Regeln WCAG 2 A/AA, geprüfte Ansichten | keine Verstöße |
| `npm audit --omit=dev` | keine bekannten Schwachstellen |
| Update von 1.0.0 auf 2.0.0 mit laufender Partie und Verlauf | bestanden: Hinweis auf frühere Regeln, Verlauf und Einstellungen bleiben, neues Finale startet |
| Fragenbelege (`npm run questions:verify`), zuletzt für 1.0.0 ausgeführt, Fragen seither unverändert | 177 von 179 belegt. 2 Artikel ließen sich nicht laden, diese Fragen sind nicht enthalten |

## Abnahmetests

U = Unit-Test, B = Browsertest, S = Sichtprüfung. T07 bis T14 prüfen seit Version 2 die neuen Spielregeln statt der früheren. „Teilweise“ heißt: Ein Teil der Erwartung ist nicht nachgewiesen.

| ID | Nachweis | Ergebnis |
|---|---|---|
| T01 | B | bestanden |
| T02 | B legt Personen an, wählt Figur und Farbe | bestanden |
| T03 | B | bestanden |
| T04 | B mit nachgebildeter Sprachausgabe | teilweise, keine echte Stimme gehört |
| T05, T06 | U, B | bestanden |
| T07, T08 | U, B | bestanden |
| T09 | Untergrenze 0 Punkte: entfallen, Minuspunkte gibt es nicht mehr | nicht anwendbar |
| T10 | U, B: Münze setzen, verlieren, behalten, zurückbekommen | bestanden |
| T11 | U | bestanden |
| T12 | U, B: Sieg mit 5 Punkten, sofort bei 4 : 4 | bestanden |
| T13 | U, B: Sieg des Showmasters nach der letzten Münze | bestanden |
| T14 | Gleiche Abweichung im Stechen: entfallen | nicht anwendbar |
| T15, T16 | U, B | bestanden |
| T17 | B mit nachgebildeter Sprachausgabe | teilweise, keine echte Stimme gehört |
| T18 | U, B | bestanden |
| T19 | U, B | bestanden |
| T20 | Funktion nicht enthalten, Spiel zeigt keine Meldung dazu | nicht anwendbar |
| T21 | U, B mit verweigertem Mikrofon | bestanden, echte Erkennung nicht geprüft |
| T22 | U mit defektem Audio-Kontext, es gibt keine Audio-Dateien | bestanden |
| T23 | U | bestanden |
| T24 | U, B | bestanden |
| T25 bis T28 | U, B | bestanden |
| T29 | U, B | bestanden |
| T30, T43 | B, Netz abgeschaltet, neu geladen und gespielt | bestanden |
| T31 | B | bestanden |
| T32 | B | bestanden |
| T33 | U, B | bestanden |
| T34 | B bei 320×568, 390×844, 768×1024, 844×390, 667×375, 1280×720, 1920×1080, dazu S | bestanden |
| T35 | B | bestanden |
| T36 | B Tastatur und axe | teilweise, kein echter Screenreader |
| T37 | B | bestanden |
| T38 | B prüft Stummschaltung und keine doppelte Sprachausgabe | teilweise, Lautstärke nicht gehört |
| T39 | B | bestanden |
| T40, T41, T42 | U, B | bestanden |
| T44 | B ganze Partie, U 300 Zufallspartien | bestanden |

## Sichtprüfung

Bilder aus fünf Größen liegen in [docs/screenshots](docs/screenshots), neu erzeugbar mit `npm run screenshots`. Danach wurde geändert:

- `node tools/fit-questions.mjs` misst alle 177 Fragen auf neun Größen: Frage und Antwortmöglichkeiten sind ohne Scrollen ganz zu sehen (Textgröße „Normal“).
- Neu in 2.4.0: Eine Spracherkennung hat alle 1.053 Aufnahmen der Moderation gegengehört. Auffällige Sätze wurden neu aufgenommen, darunter „1.440 Minuten“, das falsch gelesen wurde. Einzelne kurze Wörter und fremdsprachige Namen versteht sie weiterhin nicht sicher, zum Beispiel „Uhu“, „Birke“ und „Bizet“. Ob die Stimme gefällt, hat kein Mensch beurteilt.
- Unit-Tests stellen sicher, dass jeder Satz in jeder Antwortreihenfolge eine Aufnahme hat. Browsertests prüfen Wiedergabe, Abbruch, Betrieb ohne Netz und den Rückfall auf die Gerätestimme.
- Neu in 2.3.0: axe in Hell und Dunkel sowie Browsertests für Helligkeit, Wegwischen von Dialogen und den wachen Bildschirm. Letzterer ist nur mit nachgebildeter Schnittstelle geprüft. Die Vibration ist nicht automatisch geprüft und auf keinem echten Gerät ausprobiert.
- Moderationskarte in 2.2.0: Antwortflächen zu schmal, Margot im Querformat verdeckt, Punktleiste über den Rollen. Behoben, der Browsertest prüft jetzt auch Breite und Sichtbarkeit.
- Beim Austausch der Moderationsfigur gingen Regeln für die Spielfiguren verloren, die Punktestrecke zeigte falsche Positionen. Behoben, ein Browsertest prüft die Position.
- Neue Oberfläche in 2.1.0: Figuren verschwanden auf ihrer eigenen Farbe, Punktzahl und Rolle überlappten am Smartphone, ein Zettel wurde abgeschnitten, im Querformat war der Pause-Knopf verdeckt. Alles behoben. Der Test für verdeckte Knöpfe prüft jetzt auch Kopfzeile und Moderation.
- Bei vier Antwortoptionen stand eine allein in der letzten Zeile. Jetzt gibt es 1, 2 oder 4 Spalten.
- Auf kleinen und niedrigen Bildschirmen verdeckten Schaltflächen das Ergebnis. Sie stehen dort nun unter dem Inhalt.
- Zweistellige Punktstände überlappten auf Smartphones die Rollenbezeichnung.
- Die Siegerfigur erschien am Desktop doppelt.
- Knöpfe zitterten, wenn der Mauszeiger genau auf ihrer Unterkante stand (gefunden für 2.0.0). Die Verschiebung beim Überfahren ist entfernt.
- „Hat notiert“ und „Antwort notiert“ waren kaum unterscheidbar. Bestätigte Personen heißen jetzt „ist fertig“.

Mit größerer Textgröße kann auf kleinen Bildschirmen Scrollen nötig sein, das ist nicht für alle Fragen gemessen. Bilder im dunklen Design entstehen mit `node tools/screenshots.mjs <Ordner> dunkel`, vier davon liegen als `dunkel-*.jpg` bei.

## Nicht geprüft

- Safari, Firefox und Edge, echte iPhones, iPads und Android-Geräte
- tatsächliche Installation auf einem Gerät
- Klang von Musik, Effekten und Stimmen mit menschlichem Ohr
- echte Spracherkennung und echte Screenreader
- eine Partie mit zwei Menschen am selben Gerät

## Offene Fehler

Aus den ausgeführten Tests sind keine offenen Fehler bekannt.
