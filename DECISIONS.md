# Entscheidungen

Die Vorgaben F-01 bis F-36 stammen aus dem Master-Prompt. Hier stehen die Festlegungen, die bei der Umsetzung nötig waren.

| Thema | Entscheidung | Grund |
|---|---|---|
| Moderationsfigur | „Margot“, eine trockene Quizmasterin mit rostrotem Bob, runder Brille und Karten | Ersetzt das Maskottchen „Kegel“, das zu kindlich wirkte. Blick und offene Hand zeigen auf die Person, die dran ist |
| Moderationstexte | Jeder Satz sagt, was passiert ist oder wer handelt. Serien, Bluffs, letzte Münze und Führungswechsel kommen aus dem verbuchten Rundenverlauf (`src/moderator/remarks.ts`) | Keine Füllsätze, keine erfundenen Tatsachen, kein Spott über falsche Antworten |
| Formensprache | Papier hat Ecken, rund sind nur Münzen, Figuren, Schalter und runde Symboltasten. Keine Schatten unter Flächen, keine Farbverläufe | Die Gestaltung kommt aus Zettel, Karteikarte und Strichliste statt aus gleichförmigen runden Karten |
| Gestaltung | Die Fläche gehört farblich der Person, die dran ist. Gelb nur für Münzen und Licht, Hauptknöpfe dunkelblau und unten | Aus der Entfernung erkennbar, wer handeln muss. Pastellfarben wie im Master-Prompt verlangt |
| Moderationskarte | Thema und Frage sind zwei Seiten derselben linierten Karteikarte, dazu elf eigene Themenbilder | Füllt die Fläche mit Inhalt statt Leere und trennt Thema, Frage und Auflösung (Zettel) klar |
| Aufbau der Bühne | Ein Studio als Hintergrund, davor ein Blatt mit Inhalt und Tasten | Ersetzt gestapelte Farbbalken, hält Handlungen in Daumennähe |
| Dunkles Design | Folgt dem Gerät, Nachtblau und dunkles Rosa statt Schwarz. Zettel, Münzen und Spielerfarben bleiben hell | Blendet abends nicht. Hell bleibt die pastellfarbene Grundgestaltung aus dem Master-Prompt |
| Bildschirm und Vibration | Wake Lock und Vibration API, beide ohne Meldung übergangen, wenn sie fehlen | Beim Schreiben auf Papier berührt niemand das Gerät, der Bildschirm ginge sonst aus |
| Stimme | Vorab mit Supertonic 3 erzeugt (Stimme F4), als MP3 beigelegt. Gerätestimme nur für eigene Fragen und als Ersatz | Gerätestimmen klingen je nach Gerät blechern oder fehlen. Ein Online-Dienst bräuchte einen Schlüssel und Internet, das Modell im Browser über 100 MB |
| Namen in der Sprache | Gesprochen „Showmaster“ und „Herausforderer“, sichtbar der Name | Zwei verschiedene Stimmen in einem Satz klängen schlechter als eine Rolle |
| Aufnahmen offline | Eigener Cache, lädt nach der App und übersteht Updates | Die App ist schnell startbereit, ein Update lädt die Stimme nicht neu |
| Wertung mit einem Tipp | „Richtig“ oder „Falsch“ gilt sofort, Ändern bleibt in der Auflösung und im Zwischenstand möglich | Zwei Bestätigungen hintereinander hielten nur auf |
| Schriften | Gabarito und Atkinson Hyperlegible Next, lokal gebündelt | Gut lesbar auf Distanz, freie Lizenz, keine Fremdanfragen |
| Ton | Alles mit WebAudio erzeugt | Keine Lizenzfragen, keine Dateien, offline |
| Spielprinzip | Ab Version 2 das Finale mit Münzen statt des Punkteduells aus dem Master-Prompt | Ausdrücklicher Wunsch, siehe [RULES.md](RULES.md) |
| Münzen | In der Vorbereitung wählbar, 3 voreingestellt | Die Vorrunden, in denen man sie erspielt, gibt es hier nicht |
| Leerer Zettel | Kein Knopf „Keine Antwort“ | Er würde verraten, dass der Showmaster blufft |
| Interne Rollennamen | `champion` ist der Showmaster | Ältere Verlaufseinträge und Sicherungen bleiben lesbar |
| Alte laufende Partien | Werden mit Hinweis abgelehnt, nicht umgerechnet | Punkte und Risiko haben im neuen Spiel keine Entsprechung |
| Ersetzte Frage | Eine gesetzte Münze bleibt erhalten | Eine fehlerhafte Frage soll niemanden kosten |
| Unsichere Antworten | Nie automatisch richtig oder falsch, gemeinsame Klärung | Ähnliche Namen können falsch sein |
| Fragenbestand | Je Frage ein Wikipedia-Artikel und ein Textbeleg | Nachprüfbar statt aus dem Gedächtnis. Der Beleg zeigt, dass die Aussage dort steht, nicht dass Wikipedia irrtumsfrei ist |
| Buchung | Ein unteilbarer Übergang von REVEAL nach ROUND_SUMMARY statt eines eigenen Zustands SCORE_COMMIT | Kein Zwischenzustand, in dem ein Neuladen Punkte verlieren könnte |
| HOME, SETUP, PAUSED | Startseite und Vorbereitung sind App-Seiten, Pause ist ein Feld | Pause muss den aktuellen Schritt behalten |
| Spracheingabe | Standardmäßig aus | Manche Browser senden Ton an ihren Anbieter |

## Abweichungen vom Master-Prompt

| Punkt | Stand |
|---|---|
| Online-KI-Stimme, KI-Fragengenerator | Nicht enthalten. Es war kein Anbieter vorgegeben, und es wird keine Anbindung vorgetäuscht. Ein sicherer Schlüssel bräuchte zudem einen eigenen Server |
| Eigene Sprachaufnahmen | Vorab mit einer KI-Stimme erzeugt, keine Aufnahmen echter Menschen |
| XLSX-Import | Nicht enthalten. CSV UTF-8 aus Excel funktioniert |
| Sprachpause | Pause bricht den Satz ab, beim Fortsetzen folgt eine neue Ansage |
| Mundbewegung | Ungefähr im Sprechrhythmus, keine echte Lippensynchronität |
| Parallaxe im Bühnenlicht | Nicht umgesetzt |
| Regelwerk | Startpunkte, Risiko-Aktionen, acht Fragen und Schätzfragen-Stechen sind entfallen. Dafür gelten die Regeln aus [RULES.md](RULES.md) |

Aussagen zum Verhalten von iOS, Android und Safari beruhen auf allgemeinem Kenntnisstand und wurden nicht auf Geräten geprüft.
