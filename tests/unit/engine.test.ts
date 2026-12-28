import { describe, expect, it } from 'vitest';
import { ALLOWED, applyAction, isValidSession, lastDelta, liveScores, safeResume, validateAction, type Action, type Phase, type Session } from '../../src/game/engine';
import { isQuestion } from '../../src/questions/validate';
import { checkChallenger, nextRound, playRound, run, start, toLocked, POOL } from './helpers';

const begun = (coins = 3) => run(start(null, 'test', coins), { type: 'BEGIN' });
const both = { p1: true, p2: true };
/** p1 = Showmaster Mara, p2 = Herausforderer Jonte. */
const play = (s: Session, ...rounds: [boolean, 'trust' | boolean][]) => rounds.reduce((x, r, i) => playRound(i ? nextRound(x) : x, ...r), s);

describe('Rundenablauf', () => {
  it('T05/T06: Auswertung erst, wenn beide bestätigt haben', () => {
    let s = run(begun(), { type: 'ROUND_READY' }, { type: 'QUESTION_READ' }, { type: 'MARK_READY', player: 'p1' });
    expect(s.phase).toBe('THINKING');
    expect(validateAction(s, { type: 'CHOOSE_MODE', mode: 'quick' })).not.toBeNull();
    s = run(s, { type: 'MARK_READY', player: 'p2' });
    expect(s.phase).toBe('ANSWERS_LOCKED');
  });
  it('Herausforderer wird zuerst geprüft, der Showmaster nur nach einem Zweifel', () => {
    let s = run(toLocked(begun()), { type: 'CHOOSE_MODE', mode: 'capture' });
    expect(s).toMatchObject({ phase: 'CAPTURE', round: { turn: 'challenger' } });
    s = run(s, { type: 'SUBMIT_ANSWER', answer: null }, { type: 'EVALUATION_SHOWN' }, { type: 'ACCEPT_RESULT' });
    expect(s).toMatchObject({ phase: 'DOUBT', round: { results: { p1: null, p2: false } } });
    expect(run(s, { type: 'DECIDE', doubt: true })).toMatchObject({ phase: 'CAPTURE', round: { turn: 'champion' } });
    expect(run(s, { type: 'DECIDE', doubt: false }).committed[0]).toMatchObject({ challenger: false, doubt: false, champion: null });
  });
  it('T07: alle sechs Ausgänge einer Runde', () => {
    const cases: [boolean, 'trust' | boolean, number, number, number][] = [
      [true, 'trust', 1, 1, 3], [false, 'trust', 1, 0, 3], [true, true, 1, 1, 2], [false, true, 1, 0, 2], [true, false, 0, 1, 3], [false, false, 0, 0, 3]];
    for (const [c, h, p1, p2, coins] of cases) {
      const s = playRound(begun(), c, h);
      expect(s, `${c}/${h}`).toMatchObject({ phase: 'ROUND_SUMMARY', scores: { p1, p2 }, coins });
      expect(lastDelta(s)).toEqual({ p1, p2 });
    }
  });
  it('der Punkt des Herausforderers ist schon vor seiner Entscheidung sichtbar', () => {
    const s = checkChallenger(begun(), true);
    expect(s.scores.p2).toBe(0);
    expect(liveScores(s).p2).toBe(1);
    expect(liveScores(run(s, { type: 'DECIDE', doubt: false }))).toEqual({ p1: 1, p2: 1 });
  });
  it('T11: doppelte Aktionen buchen nicht zweimal', () => {
    const s = playRound(begun(), true, true);
    for (const a of [{ type: 'ACCEPT_RESULT' }, { type: 'DECIDE', doubt: true }] as const) expect(applyAction(s, a, 9)).toBe(s);
    expect(s.committed).toHaveLength(1);
  });
  it('unbekannte Übergänge werden in jedem Zustand abgewiesen', () => {
    const all: Action[] = [{ type: 'BEGIN' }, { type: 'ROUND_READY' }, { type: 'QUESTION_READ' }, { type: 'CHOOSE_MODE', mode: 'capture' }, { type: 'EVALUATION_SHOWN' }, { type: 'ACCEPT_RESULT' }, { type: 'DECIDE', doubt: false }, { type: 'CONTINUE' }, { type: 'ACCEPT_DRAW' }, { type: 'DISPUTE' }];
    for (const phase of Object.keys(ALLOWED) as Phase[]) {
      const s = { ...begun(), phase };
      for (const a of all) if (!ALLOWED[phase].includes(a.type)) expect(applyAction(s, a, 5)).toBe(s);
    }
  });
});

describe('Sieg', () => {
  it('T12: Showmaster gewinnt mit fünf Punkten, aber erst nach dem Weiter', () => {
    let s = play(begun(), [false, 'trust'], [false, 'trust'], [false, 'trust'], [false, 'trust'], [false, 'trust']);
    expect(s.outcome).toBeNull();
    s = nextRound(s);
    expect(s).toMatchObject({ phase: 'FINISH', outcome: { winner: 'p1', reason: 'points' }, scores: { p1: 5, p2: 0 } });
  });
  it('bei 4:4 gewinnt der Herausforderer mit richtiger Antwort sofort, ohne Entscheidung', () => {
    let s = play(begun(), [true, 'trust'], [true, 'trust'], [true, 'trust'], [true, 'trust']);
    expect(s.scores).toEqual({ p1: 4, p2: 4 });
    s = checkChallenger(nextRound(s), true);
    expect(s).toMatchObject({ phase: 'ROUND_SUMMARY', scores: { p1: 4, p2: 5 } });
    expect(s.committed.at(-1)).toMatchObject({ doubt: null, champion: null });
    expect(nextRound(s).outcome).toEqual({ winner: 'p2', reason: 'points' });
  });
  it.each([1, 2, 3])('ohne Münzen gewinnt der Showmaster, auch im Rückstand (%i)', (n) => {
    let s = play(begun(n), [true, false], ...Array.from({ length: n }, () => [true, true] as [boolean, boolean]));
    expect(s.coins).toBe(0);
    expect(s.scores.p2).toBeGreaterThan(s.scores.p1);
    s = nextRound(s);
    expect(s.outcome).toEqual({ winner: 'p1', reason: 'coins' });
  });
  it('T40: Abbruch ohne Sieger, danach keine Aktion mehr', () => {
    const s = run(begun(), { type: 'ABORT' });
    expect(s.outcome).toEqual({ winner: null, reason: 'aborted' });
    expect(applyAction(s, { type: 'ROUND_READY' }, 3)).toBe(s);
  });
  it('aufgebrauchte Fragen: weitere Frage oder unentschieden', () => {
    let s = start(); s.plan.questions = s.plan.questions.slice(0, 1);
    s = nextRound(playRound(run(s, { type: 'BEGIN' }), false, false));
    expect(s.phase).toBe('QUESTIONS_EXHAUSTED');
    const more = POOL.find((q) => q.type === 'text' && q.id !== s.committed[0]!.question.id)!;
    expect(validateAction(s, { type: 'SUPPLY_QUESTION', question: s.committed[0]!.question })).not.toBeNull();
    expect(validateAction(s, { type: 'SUPPLY_QUESTION', question: POOL.find((q) => q.type === 'estimate')! })).not.toBeNull();
    expect(run(s, { type: 'SUPPLY_QUESTION', question: more }).round).toMatchObject({ number: 2, question: { id: more.id } });
    expect(run(s, { type: 'ACCEPT_DRAW' }).outcome).toEqual({ winner: null, reason: 'draw' });
  });
});

describe('Bewertung und Korrektur', () => {
  it('unsichere Antworten führen zur gemeinsamen Klärung', () => {
    let s = toLocked(begun());
    s.round!.question = POOL.find((q) => q.prompt.includes('Portugal'))!;
    s = run(s, { type: 'CHOOSE_MODE', mode: 'capture' }, { type: 'SUBMIT_ANSWER', answer: 'Lisabon' }, { type: 'EVALUATION_SHOWN' });
    expect(s).toMatchObject({ phase: 'CONFIRM', round: { results: { p2: null } } });
    s = run(s, { type: 'CONFIRM_RESULT', correct: true }, { type: 'DISPUTE' }, { type: 'EDIT_ANSWER' });
    expect(s.phase).toBe('CAPTURE');
    s = run(s, { type: 'SUBMIT_ANSWER', answer: 'Lissabon' }, { type: 'EVALUATION_SHOWN' }, { type: 'ACCEPT_RESULT' }, { type: 'DECIDE', doubt: true }, { type: 'SUBMIT_ANSWER', answer: 'Madrid' }, { type: 'EVALUATION_SHOWN' }, { type: 'ACCEPT_RESULT' });
    expect(s).toMatchObject({ scores: { p1: 0, p2: 1 }, coins: 3 });
  });
  it('Ersatzfrage nur gemeinsam; eine gesetzte Münze bleibt erhalten', () => {
    let s = run(checkChallenger(begun(), true), { type: 'DECIDE', doubt: true }, { type: 'EVALUATION_SHOWN' }, { type: 'REQUEST_REPLACEMENT' });
    const before = s.round!.question.id;
    expect(validateAction(s, { type: 'REPLACE_QUESTION', agreed: { p1: true, p2: false } })).not.toBeNull();
    s = run(s, { type: 'REPLACE_QUESTION', agreed: both });
    expect(s).toMatchObject({ phase: 'ROUND_PREPARE', coins: 3, scores: { p1: 0, p2: 0 }, round: { number: 1, turn: 'challenger', doubt: null } });
    expect(s.round!.question.id).not.toBe(before);
    expect(liveScores(s)).toEqual({ p1: 0, p2: 0 });
  });
  it('T41: Korrektur rechnet Punkte und Münzen neu und steht im Protokoll', () => {
    let s = playRound(begun(), true, true);
    const result = { challenger: false, doubt: true, champion: false };
    expect(validateAction(s, { type: 'CORRECT_LAST', agreed: { p1: true, p2: false }, result })).not.toBeNull();
    expect(validateAction(s, { type: 'CORRECT_LAST', agreed: both, result: { challenger: false, doubt: null, champion: null } })).not.toBeNull();
    s = run(s, { type: 'CORRECT_LAST', agreed: both, result });
    expect(s).toMatchObject({ scores: { p1: 0, p2: 0 }, coins: 3 });
    expect(s.events.at(-1)).toMatchObject({ type: 'correction', data: { challengerBefore: true, challenger: false, coins: 3 } });
    expect(isValidSession(s, isQuestion)).toBe(true);
  });
  it('Korrektur am Matchpunkt: ein Sieg kann entstehen oder zurückgenommen werden', () => {
    const four = play(begun(), [true, false], [true, false], [true, false], [true, false]);
    const missed = playRound(nextRound(four), false, 'trust');
    const won = run(missed, { type: 'CORRECT_LAST', agreed: both, result: { challenger: true, doubt: false, champion: null } });
    expect(won).toMatchObject({ scores: { p1: 0, p2: 5 } });
    expect(won.committed.at(-1)).toMatchObject({ doubt: null });
    const back = run(won, { type: 'CORRECT_LAST', agreed: both, result: { challenger: false, doubt: true, champion: true } });
    expect(back).toMatchObject({ scores: { p1: 1, p2: 4 }, coins: 2 });
    expect(nextRound(back).phase).toBe('ROUND_PREPARE');
  });
});

describe('Zeit, Pause, Wiederaufnahme', () => {
  const thinking = () => run(start(30), { type: 'BEGIN' }, { type: 'ROUND_READY' }, { type: 'QUESTION_READ' });
  it('T18: Pause hält die Restzeit, die Uhr läuft nie rückwärts', () => {
    let s = run(thinking(), { type: 'SYNC_TIMER', remainingMs: 12000 }, { type: 'PAUSE' });
    expect(validateAction(s, { type: 'MARK_READY', player: 'p1' })).not.toBeNull();
    s = run(s, { type: 'RESUME' }, { type: 'SYNC_TIMER', remainingMs: 99000 });
    expect(s.round!.remainingMs).toBe(12000);
  });
  it('Zeitende sperrt erst nach Bestätigung und verrät nicht, wer nichts notiert hat', () => {
    let s = thinking();
    expect(validateAction(s, { type: 'TIME_UP_LOCK' })).not.toBeNull();
    s = run(s, { type: 'MARK_READY', player: 'p2' }, { type: 'SYNC_TIMER', remainingMs: 0 });
    expect(s.phase).toBe('THINKING');
    expect(run(s, { type: 'TIME_UP_LOCK' }).round!.ready).toEqual({ p1: true, p2: true });
  });
  it('T15: safeResume behält Frage und Zustand und startet angehalten', () => {
    const s = thinking();
    expect(safeResume(structuredClone(s))).toEqual({ ...s, paused: 'resume' });
  });
  it('manipulierte Stände werden erkannt', () => {
    const s = playRound(begun(), true, true);
    expect(isValidSession(s, isQuestion)).toBe(true);
    expect(isValidSession({ ...s, scores: { p1: 4, p2: 0 } }, isQuestion)).toBe(false);
    expect(isValidSession({ ...s, coins: 3 }, isQuestion)).toBe(false);
    expect(isValidSession({ ...s, schema: 1 }, isQuestion)).toBe(false);
    expect(isValidSession(null, isQuestion)).toBe(false);
  });
  it('T44: 300 Zufallspartien enden eindeutig, gültig und regelgerecht', () => {
    for (let i = 0; i < 300; i++) {
      let s = run(start(null, `z${i}`, 1 + (i % 3)), { type: 'BEGIN' });
      let k = i * 7919 + 1;
      const bit = () => ((k = (k * 48271) % 2147483647) >> 7) % 2 === 0;
      while (s.phase !== 'FINISH') s = nextRound(playRound(s, bit(), bit() ? 'trust' : bit()));
      expect(isValidSession(s, isQuestion)).toBe(true);
      const { p1, p2 } = s.scores;
      if (s.outcome!.reason === 'coins') { expect(s.coins).toBe(0); expect(s.outcome!.winner).toBe('p1'); }
      else { expect(s.outcome!.winner).toBe(p2 === 5 ? 'p2' : 'p1'); expect(Math.max(p1, p2)).toBe(5); expect(Math.min(p1, p2)).toBeLessThan(5); }
    }
  });
});
