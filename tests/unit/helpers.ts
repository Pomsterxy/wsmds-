import base from '../../src/questions/base-questions.json';
import { applyAction, initSession, validateAction, type Action, type Player, type PlayerId, type Session } from '../../src/game/engine';
import { STANDARD_RULES } from '../../src/game/rules';
import { buildPlan } from '../../src/game/selection';
import type { Question } from '../../src/questions/types';

export const POOL = base as unknown as Question[];
export const player = (id: PlayerId, role: Player['role']): Player => ({ id, name: id === 'p1' ? 'Mara' : 'Jonte', avatar: 'wolke', color: '#4b7bd1', role });
export const start = (thinkingSeconds: number | null = null, seed = 'test'): Session =>
  initSession({ id: 's1', seed, now: 1, rules: STANDARD_RULES, players: { p1: player('p1', 'champion'), p2: player('p2', 'challenger') }, plan: buildPlan(POOL, seed, {}, STANDARD_RULES), thinkingSeconds });
export function run(s: Session, ...actions: Action[]): Session {
  for (const a of actions) {
    const e = validateAction(s, a);
    if (e) throw new Error(`${a.type} in ${s.phase}: ${e}`);
    s = applyAction(s, a, s.updatedAt + 1);
  }
  return s;
}
export function toLocked(s: Session, risk = false): Session {
  s = run(s, { type: 'ROUND_READY' });
  if (s.phase === 'STRATEGY_WINDOW') s = run(s, { type: 'STRATEGY', risk });
  return run(s, { type: 'QUESTION_READ' }, { type: 'MARK_READY', player: 'p1', value: 'noted' }, { type: 'MARK_READY', player: 'p2', value: 'noted' });
}
/** Spielt eine reguläre Runde in Schnellwertung bis zur Zusammenfassung. */
export const playRound = (s: Session, p1: boolean, p2: boolean, risk = false): Session =>
  run(toLocked(s, risk), { type: 'CHOOSE_MODE', mode: 'quick' }, { type: 'EVALUATION_SHOWN' }, { type: 'CONFIRM_RESULTS', results: { p1, p2 } }, { type: 'COMMIT_ROUND' });
export function toTiebreak(s = run(start(), { type: 'BEGIN' })): Session {
  for (let i = 0; i < 8; i++) s = run(playRound(s, false, i === 0), { type: 'CONTINUE' });
  return s;
}
export const estimate = (s: Session, a: string, b: string): Session =>
  run(toLocked(s), { type: 'CHOOSE_MODE', mode: 'capture' }, { type: 'SUBMIT_ANSWERS', answers: { p1: a, p2: b } }, { type: 'EVALUATION_SHOWN' }, { type: 'COMMIT_ROUND' });
