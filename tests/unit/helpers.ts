import base from '../../src/questions/base-questions.json';
import { applyAction, initSession, validateAction, type Action, type Player, type PlayerId, type Session } from '../../src/game/engine';
import { rulesWithCoins } from '../../src/game/rules';
import { buildPlan } from '../../src/game/selection';
import type { Question } from '../../src/questions/types';

export const POOL = base as unknown as Question[];
export const player = (id: PlayerId, role: Player['role']): Player => ({ id, name: id === 'p1' ? 'Mara' : 'Jonte', avatar: 'wolke', color: '#4b7bd1', role });
/** p1 (Mara) ist Showmaster, p2 (Jonte) Herausforderer. */
export const start = (thinkingSeconds: number | null = null, seed = 'test', coins = 3): Session =>
  initSession({ id: 's1', seed, now: 1, rules: rulesWithCoins(coins), players: { p1: player('p1', 'champion'), p2: player('p2', 'challenger') }, plan: buildPlan(POOL, seed, {}), thinkingSeconds });
export function run(s: Session, ...actions: Action[]): Session {
  for (const a of actions) {
    const e = validateAction(s, a);
    if (e) throw new Error(`${a.type} in ${s.phase}: ${e}`);
    s = applyAction(s, a, s.updatedAt + 1);
  }
  return s;
}
export const toLocked = (s: Session): Session =>
  run(s, { type: 'ROUND_READY' }, { type: 'QUESTION_READ' }, { type: 'MARK_READY', player: 'p1' }, { type: 'MARK_READY', player: 'p2' });
/** Prüft den Herausforderer in Schnellwertung. Danach steht die Entscheidung an, oder er hat gewonnen. */
export const checkChallenger = (s: Session, correct: boolean): Session =>
  run(toLocked(s), { type: 'CHOOSE_MODE', mode: 'quick' }, { type: 'EVALUATION_SHOWN' }, { type: 'CONFIRM_RESULT', correct }, { type: 'ACCEPT_RESULT' });
/** host: 'trust' = geglaubt, sonst angezweifelt mit Ergebnis des Showmasters. */
export function playRound(s: Session, challenger: boolean, host: 'trust' | boolean): Session {
  s = checkChallenger(s, challenger);
  if (s.phase !== 'DOUBT') return s;
  if (host === 'trust') return run(s, { type: 'DECIDE', doubt: false });
  return run(s, { type: 'DECIDE', doubt: true }, { type: 'EVALUATION_SHOWN' }, { type: 'CONFIRM_RESULT', correct: host }, { type: 'ACCEPT_RESULT' });
}
export const nextRound = (s: Session) => run(s, { type: 'CONTINUE' });
