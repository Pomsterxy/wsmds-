# Regelwerk „Finale mit Münzen“, Version 2

Kennung `finale-muenzen`, hinterlegt in `src/game/rules.ts`. Der Ablauf folgt dem Finale der Fernsehsendung „Wer stiehlt mir die Show?“, so wie es der [Wikipedia-Artikel](https://de.wikipedia.org/wiki/Wer_stiehlt_mir_die_Show%3F) im Abschnitt „Finale“ beschreibt (gelesen am 27.12.2026). Diese App ist ein privates Projekt ohne Verbindung zur Sendung. Name, Figuren, Texte, Fragen, Gestaltung und Musik sind eigenständig.

## Aus der Beschreibung übernommen

| Regel | Umsetzung |
|---|---|
| Rollen | Ein Showmaster verteidigt die Show, ein Herausforderer will sie übernehmen |
| Münzen | Der Herausforderer hat 1 bis 3 |
| Antworten | Beide schreiben verdeckt auf |
| Erste Prüfung | Zuerst der Herausforderer: richtig 1 Punkt, falsch 0 |
| Entscheidung | Danach entscheidet er, ob der Showmaster richtig liegen könnte |
| Glauben | Showmaster bekommt 1 Punkt, der Zettel bleibt verdeckt |
| Anzweifeln, Showmaster lag richtig | Showmaster bekommt 1 Punkt, die Münze ist verloren |
| Anzweifeln, Showmaster lag falsch | kein Punkt, die Münze bleibt |
| Ende | 5 Punkte, oder der Herausforderer hat keine Münze mehr: Dann gewinnt der Showmaster |

Ein Gleichstand am Ende ist nicht möglich. Bei 4 : 4 gewinnt der Herausforderer mit einer richtigen Antwort sofort, weil er zuerst geprüft wird.

## Eigene Ergänzungen

- In der Sendung werden die Münzen in Vorrunden erspielt. Hier gibt es nur das Finale, deshalb wählt ihr die Zahl in der Vorbereitung. Voreingestellt sind 3.
- Wer nichts weiß, lässt den Zettel leer und bestätigt trotzdem. Die App zeigt nicht an, dass eine Antwort fehlt.
- Unklare Antworten klärt ihr gemeinsam. Einigt ihr euch nicht, wird die Frage ersetzt: keine Punkte, die Münze bleibt.
- Die letzte Runde lässt sich bis zur nächsten Frage gemeinsam korrigieren. Punkte und Münzen werden neu berechnet, die Korrektur wird protokolliert.
- Gehen die 30 vorbereiteten Fragen aus, wählt ihr zwischen einer weiteren und einem Unentschieden.
- Bei einer Revanche ist der letzte Sieger als Showmaster vorgewählt.
- Schätzfragen kommen nicht vor, weil es im Finale nur richtig oder falsch gibt.

Das Regelwerk wird beim Start in die Partie kopiert. Partien nach dem früheren Regelwerk (Version 1) lassen sich nicht fortsetzen, ihre Einträge im Verlauf bleiben lesbar.

## Siegchancen des Herausforderers

Exakt berechnet mit `npm run balance`. Angenommen sind feste Trefferquoten und ein Herausforderer, der nach diesen Quoten bestmöglich entscheidet. Mimik und Bluff kommen darin nicht vor.

| Trefferquote Showmaster | Trefferquote Herausforderer | 1 Münze | 2 Münzen | 3 Münzen |
|---|---|---|---|---|
| 40 % | 40 % | 10 % | 20 % | 32 % |
| 50 % | 50 % | 13 % | 24 % | 35 % |
| 60 % | 60 % | 19 % | 29 % | 39 % |
| 70 % | 70 % | 27 % | 36 % | 45 % |
| 50 % | 60 % | 24 % | 39 % | 52 % |
| 60 % | 50 % | 10 % | 17 % | 24 % |

**Befund:** Bei gleicher Stärke ist der Showmaster im Vorteil, jede zusätzliche Münze verringert ihn. Deshalb sind 3 Münzen voreingestellt.
