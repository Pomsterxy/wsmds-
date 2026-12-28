import type { CSSProperties } from 'react';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { Page } from '../components/ui';
import { STANDARD_RULES as R } from '../game/rules';
import { useApp } from '../store';
import { formatDate } from '../utils/format';

/** Der Ablauf einer Runde in Bildern. */
export function RoundSteps() {
  return (
    <ol className="steps">
      <li><div className="step-art" aria-hidden="true"><i className="mini-slip" /><i className="mini-slip" /></div><div><b>Beide schreiben verdeckt auf</b><p>Jede Person hat einen Stift und einen eigenen Zettel.</p></div></li>
      <li><div className="step-art" aria-hidden="true"><i className="mini-slip open"><Icon name="check" size={26} /></i></div><div><b>Der Herausforderer zeigt zuerst</b><p>Richtig bringt 1 Punkt. Der Showmaster hält seinen Zettel verdeckt.</p></div></li>
      <li><div className="step-art" aria-hidden="true"><i className="mini-slip">?</i></div><div><b>Glauben?</b><p>Dann bekommt der Showmaster 1 Punkt, auch wenn alles geblufft war.</p></div></li>
      <li><div className="step-art" aria-hidden="true"><i className="coin" /></div><div><b>Oder anzweifeln?</b><p>Der Herausforderer setzt eine Münze, der Showmaster zeigt den Zettel. Lag er richtig: 1 Punkt für ihn, Münze weg. Lag er falsch: kein Punkt, Münze bleibt.</p></div></li>
    </ol>
  );
}
export function RulesScreen({ onBack }: { onBack: () => void }) {
  return (
    <Page title="Spielregeln" onBack={onBack}>
      <article className="prose">
        <p>Eine Person ist Showmaster und verteidigt die Show. Die andere fordert heraus und bekommt 1 bis 3 Münzen. Wer zuerst {R.targetPoints} Punkte hat, gewinnt. Ohne Münzen gewinnt der Showmaster.</p>
        <RoundSteps />
        <h2>Matchpunkt</h2>
        <p>Der Herausforderer wird immer zuerst geprüft. Mit seinem {R.targetPoints}. Punkt gewinnt er deshalb sofort, auch bei {R.targetPoints - 1} : {R.targetPoints - 1}.</p>
        <h2>Bluffen erlaubt</h2>
        <p>Als Showmaster darfst du dir nichts anmerken lassen, auch mit leerem Zettel. Antworten nachträglich ändern ist nicht erlaubt.</p>
        <h2>Streitfälle</h2>
        <p>Nach der Auflösung könnt ihr jede Wertung sofort ändern. Später lässt sich die letzte Wertung korrigieren, wenn beide zustimmen. Werdet ihr euch nicht einig, stellt Margot eine Ersatzfrage, ebenfalls nur mit Zustimmung von beiden.</p>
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
