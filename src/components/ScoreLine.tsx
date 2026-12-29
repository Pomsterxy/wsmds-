import type { CSSProperties } from 'react';
import type { PlayerId, Session } from '../game/engine';
import { Avatar } from './Avatar';

/** Spielstand auf einen Blick. Für Screenreader steht derselbe Inhalt als Satz daneben. */
export function ScoreLine({ s, scores, note }: { s: Session; scores: Record<PlayerId, number>; note: string }) {
  const side = (id: PlayerId) => <span style={{ '--c': s.players[id].color } as CSSProperties}><Avatar id={s.players[id].avatar} color={s.players[id].color} /><small>{s.players[id].name}</small></span>;
  return (
    <>
      <div className="score-line" aria-hidden="true">{side('p1')}<div><b>{scores.p1} : {scores.p2}</b><small>{note}</small></div>{side('p2')}</div>
      <p className="sr">{s.players.p1.name} {scores.p1} : {scores.p2} {s.players.p2.name}, {note}</p>
    </>
  );
}
