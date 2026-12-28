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
        <p>„{R.name}“, Version {R.version}. Beim Start einer Partie werden die Regeln festgeschrieben.</p>
        <h2>Rollen</h2>
        <p>Eine Person ist Showmaster und verteidigt die Show. Die andere fordert heraus und bekommt je nach Einstellung 1 bis 3 Münzen.</p>
        <h2>Eine Runde</h2>
        <ol><li>Kegel stellt eine Frage. Beide schreiben ihre Antwort verdeckt auf.</li><li>Zuerst wird der Zettel des Herausforderers geprüft und die Frage aufgelöst. Richtig bringt 1 Punkt.</li><li>Danach entscheidet der Herausforderer, ob der Showmaster richtig liegt. Dessen Zettel bleibt dabei verdeckt.</li><li><b>Glauben:</b> Der Showmaster bekommt 1 Punkt, auch wenn er nur geblufft hat.</li><li><b>Anzweifeln:</b> Der Herausforderer setzt eine Münze, und der Showmaster muss den Zettel zeigen.</li></ol>
        <table><thead><tr><th>Nach dem Zweifel</th><th>Showmaster</th><th>Münze</th></tr></thead><tbody><tr><td>Showmaster lag richtig</td><td>+1</td><td>verloren</td></tr><tr><td>Showmaster lag falsch</td><td>0</td><td>bleibt</td></tr></tbody></table>
        <h2>Sieg</h2>
        <p>Wer zuerst {R.targetPoints} Punkte hat, gewinnt. Weil der Herausforderer zuerst geprüft wird, gewinnt er mit seinem {R.targetPoints}. Punkt sofort. Verliert er seine letzte Münze, gewinnt der Showmaster.</p>
        <h2>Bluffen erlaubt</h2>
        <p>Als Showmaster darfst du dir nichts anmerken lassen, auch mit leerem Zettel. Antworten nachträglich ändern ist nicht erlaubt.</p>
        <h2>Streitfälle</h2>
        <p>Vor dem Übernehmen könnt ihr jede Wertung ändern. Danach lässt sich die letzte Wertung korrigieren, wenn beide zustimmen. Werdet ihr euch nicht einig, stellt Kegel eine Ersatzfrage, ebenfalls nur mit Zustimmung von beiden.</p>
      </article>
    </Page>
  );
}
const REASON = { points: 'nach Punkten', coins: 'durch verlorene Münzen', tiebreak: 'per Schätzfrage', draw: 'unentschieden', aborted: 'abgebrochen' };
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
