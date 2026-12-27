import type { CSSProperties } from 'react';
import { Avatar } from '../components/Avatar';
import { Page } from '../components/ui';
import { STANDARD_RULES as R } from '../game/rules';
import { useApp } from '../store';
import { formatDate } from '../utils/format';

export function RulesScreen({ onBack }: { onBack: () => void }) {
  return (
    <Page title="Spielregeln" onBack={onBack}>
      <article className="prose">
        <p>„{R.name}“, Version {R.version}. Ein eigenes Regelwerk für diese App. Beim Start einer Partie wird es festgeschrieben.</p>
        <h2>Rollen</h2>
        <p>Eine Person verteidigt den Titel und startet mit {R.championStart} Punkten. Die andere fordert heraus, startet mit {R.challengerStart} Punkten und hat {R.riskUses} Risiko-Aktionen.</p>
        <h2>Eine Runde</h2>
        <ol><li>Kegel nennt Thema und Schwierigkeit.</li><li>Wer herausfordert, entscheidet über das Risiko, bevor die Frage erscheint.</li><li>Kegel liest die Frage vor.</li><li>Beide schreiben ihre Antwort verdeckt auf und bestätigen am Bildschirm.</li><li>Ihr deckt die Zettel auf und tragt die Antworten ein. Oder ihr nutzt die Schnellwertung und vergleicht selbst mit der Lösung.</li><li>Ist eine Antwort nicht eindeutig, entscheidet ihr gemeinsam.</li></ol>
        <h2>Punkte</h2>
        <table><thead><tr><th>Antwort</th><th>Normal</th><th>Mit Risiko</th></tr></thead><tbody><tr><td>richtig</td><td>+{R.pointsCorrect}</td><td>+{R.riskPointsCorrect}</td></tr><tr><td>falsch oder leer</td><td>0</td><td>−{-R.riskPointsWrong}</td></tr></tbody></table>
        <p>Niemand fällt unter {R.minimumScore} Punkte.</p>
        <h2>Sieg</h2>
        <p>Nach {R.regularRounds} Fragen gewinnt, wer mehr Punkte hat. Bei Gleichstand folgt eine Schätzfrage: Die kleinere Abweichung gewinnt. Liegen beide gleich weit daneben, folgt die nächste.</p>
        <h2>Streitfälle</h2>
        <p>Vor dem Übernehmen könnt ihr jede Wertung ändern. Danach lässt sich die letzte Wertung korrigieren, wenn beide zustimmen. Werdet ihr euch nicht einig, stellt Kegel eine Ersatzfrage, ebenfalls nur mit Zustimmung von beiden.</p>
      </article>
    </Page>
  );
}
const REASON = { points: 'nach Punkten', tiebreak: 'per Schätzfrage', draw: 'unentschieden', aborted: 'abgebrochen' };
export function HistoryScreen({ onBack }: { onBack: () => void }) {
  const { history } = useApp();
  return (
    <Page title="Verlauf" onBack={onBack}>
      {!history.length ? <p>Hier erscheinen eure beendeten Partien. <a href="#/vorbereitung">Finale starten</a></p> : (
        <ul className="history">{history.map((h) => (
          <li key={h.id}>
            <div className="history-score">{(['p1', 'p2'] as const).map((id) => <span key={id} data-won={h.winner === id} style={{ '--c': h.players[id].color } as CSSProperties}><Avatar id={h.players[id].avatar} color={h.players[id].color} size={44} mood={h.winner === id ? 'happy' : 'neutral'} /><b>{h.players[id].name}</b><strong>{h.scores[id]}</strong></span>)}</div>
            <p className="muted">{h.winner ? `${h.players[h.winner].name} gewinnt ${REASON[h.reason]}` : h.reason === 'draw' ? 'Unentschieden' : 'Abgebrochen, kein Sieger'}, {formatDate(h.finishedAt)}</p>
          </li>))}</ul>)}
    </Page>
  );
}
