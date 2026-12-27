# Regelwerk „Final-Duell Standard“, Version 1

Kennung `final-duell-standard`, hinterlegt in `src/game/rules.ts`. Es handelt sich um eigenständig formulierte Regeln für diese App. Sie sind nicht die offiziellen Regeln einer Fernsehsendung oder eines Brettspiels.

| Regel | Wert |
|---|---|
| Reguläre Fragen | 8, beide beantworten dieselbe Frage |
| Startpunkte | Titelverteidiger 2, Herausforderer 0 |
| Richtig | +2 |
| Falsch oder keine Antwort | 0 |
| Risiko-Aktion | nur Herausforderer, höchstens 2-mal, höchstens einmal pro Frage |
| Risiko richtig / falsch oder leer | +3 / −1 |
| Untergrenze | 0 Punkte |
| Gleichstand nach Frage 8 | Schätzfrage, kleinere absolute Abweichung gewinnt |

- Das Risiko wird festgelegt, bevor der Fragetext zu sehen ist. Bekannt sind Thema und Schwierigkeit.
- Es gibt keine Risiko-Aktion in der Schätzfrage.
- Ist die Abweichung gleich oder keine Schätzung gültig, folgt die nächste Schätzfrage. Ist nur eine gültig, gewinnt diese. Sind alle vorbereiteten Schätzfragen verbraucht, wählt ihr zwischen einer weiteren aus dem Pool und einem Unentschieden.
- Eine ersetzte Frage zählt nicht, ein darauf gesetztes Risiko wird wieder frei.
- Nur die letzte Wertung ist korrigierbar, und nur bis zur nächsten Frage. Der Stand wird neu berechnet und die Korrektur protokolliert.
- Das Regelwerk wird beim Start in die Partie kopiert. Spätere Änderungen wirken nicht auf laufende Partien.

## Ausgewogenheit

Exakt berechnet mit `npm run balance` (keine Simulation). T steht für Titelverteidiger, H für Herausforderer. „Gleichstand“ heißt: Die Schätzfrage entscheidet.

| Trefferquote T | Trefferquote H | Risiko | Titelverteidiger | Herausforderer | Gleichstand |
|---|---|---|---|---|---|
| 40,0 % | 40,0 % | keins | 60,0 % | 22,2 % | 17,7 % |
| 40,0 % | 40,0 % | Runde 1 und 2 | 57,2 % | 30,3 % | 12,4 % |
| 40,0 % | 40,0 % | Runde 7 und 8 | 62,2 % | 23,1 % | 14,7 % |
| 50,0 % | 50,0 % | keins | 59,8 % | 22,7 % | 17,5 % |
| 50,0 % | 50,0 % | Runde 1 und 2 | 55,2 % | 32,5 % | 12,2 % |
| 50,0 % | 50,0 % | Runde 7 und 8 | 58,3 % | 26,4 % | 15,3 % |
| 60,0 % | 60,0 % | keins | 60,0 % | 22,2 % | 17,7 % |
| 60,0 % | 60,0 % | Runde 1 und 2 | 53,0 % | 34,1 % | 13,0 % |
| 60,0 % | 60,0 % | Runde 7 und 8 | 54,7 % | 29,1 % | 16,2 % |
| 70,0 % | 70,0 % | keins | 60,8 % | 20,5 % | 18,7 % |
| 70,0 % | 70,0 % | Runde 1 und 2 | 50,1 % | 35,0 % | 15,0 % |
| 70,0 % | 70,0 % | Runde 7 und 8 | 50,9 % | 31,2 % | 17,9 % |
| 50,0 % | 60,0 % | keins | 43,7 % | 36,5 % | 19,8 % |
| 50,0 % | 60,0 % | Runde 1 und 2 | 38,4 % | 48,7 % | 12,9 % |
| 50,0 % | 60,0 % | Runde 7 und 8 | 41,0 % | 42,2 % | 16,8 % |
| 60,0 % | 50,0 % | keins | 74,5 % | 12,3 % | 13,2 % |
| 60,0 % | 50,0 % | Runde 1 und 2 | 69,2 % | 20,4 % | 10,4 % |
| 60,0 % | 50,0 % | Runde 7 und 8 | 71,0 % | 16,4 % | 12,6 % |

**Befund:** Bei gleich starken Personen ist der Titelverteidiger klar im Vorteil. Selbst bei 70 % Trefferquote und früh gesetztem Risiko stehen 50,1 % gegen 35,0 %. Das Risiko lohnt sich erst ab über 50 % erwarteter Trefferquote: Der Erwartungswert ist 4p − 1 statt 2p. Bei niedrigem Punktestand verschiebt die Untergrenze das leicht zugunsten des Risikos. Die Werte wurden wie vorgegeben belassen. Wer es ausgeglichener möchte, setzt `championStart` auf 1 oder 0 und erhöht dabei `version`.
