# Entscheidungen

Die Vorgaben F-01 bis F-36 stammen aus dem Master-Prompt. Hier stehen die Festlegungen, die bei der Umsetzung nötig waren.

| Thema | Entscheidung | Grund |
|---|---|---|
| Moderationsfigur | „Kegel“, ein Bühnenscheinwerfer im Jackett | Eigenständige Figur. Sein Lichtkegel lenkt den Blick auf das Geschehen |
| Schriften | Gabarito und Atkinson Hyperlegible Next, lokal gebündelt | Gut lesbar auf Distanz, freie Lizenz, keine Fremdanfragen |
| Ton | Alles mit WebAudio erzeugt | Keine Lizenzfragen, keine Dateien, offline |
| Risiko-Zeitpunkt | Vor dem Fragetext, nur Thema und Schwierigkeit sichtbar | Sonst wäre das Risiko kein Risiko |
| Ersetzte Frage | Gibt das eingesetzte Risiko frei | Eine fehlerhafte Frage soll niemanden kosten |
| Unsichere Antworten | Nie automatisch richtig oder falsch, gemeinsame Klärung | Ähnliche Namen können falsch sein |
| Fragenbestand | Je Frage ein Wikipedia-Artikel und ein Textbeleg | Nachprüfbar statt aus dem Gedächtnis. Der Beleg zeigt, dass die Aussage dort steht, nicht dass Wikipedia irrtumsfrei ist |
| Buchung | Ein unteilbarer Übergang von REVEAL nach ROUND_SUMMARY statt eines eigenen Zustands SCORE_COMMIT | Kein Zwischenzustand, in dem ein Neuladen Punkte verlieren könnte |
| HOME, SETUP, PAUSED | Startseite und Vorbereitung sind App-Seiten, Pause ist ein Feld | Pause muss den aktuellen Schritt behalten |
| Spracheingabe | Standardmäßig aus | Manche Browser senden Ton an ihren Anbieter |

## Abweichungen vom Master-Prompt

| Punkt | Stand |
|---|---|
| Online-KI-Stimme, KI-Fragengenerator | Nicht enthalten. Es war kein Anbieter vorgegeben, und es wird keine Anbindung vorgetäuscht. Ein sicherer Schlüssel bräuchte zudem einen eigenen Server |
| Eigene Sprachaufnahmen | Nicht enthalten, nur erzeugte Effekte |
| XLSX-Import | Nicht enthalten. CSV UTF-8 aus Excel funktioniert |
| Sprachpause | Pause bricht den Satz ab, beim Fortsetzen folgt eine neue Ansage |
| Mundbewegung | Ungefähr im Sprechrhythmus, keine echte Lippensynchronität |
| Parallaxe im Bühnenlicht | Nicht umgesetzt |
| Regelwerk | Wie vorgegeben, obwohl der Titelverteidiger rechnerisch im Vorteil ist, siehe [RULES.md](RULES.md) |

Aussagen zum Verhalten von iOS, Android und Safari beruhen auf allgemeinem Kenntnisstand und wurden nicht auf Geräten geprüft.
