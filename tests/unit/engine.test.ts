import { describe, expect, it } from 'vitest';
import { ALLOWED, applyAction, isValidSession, lastDelta, riskLeft, safeResume, validateAction, type Action, type Phase } from '../../src/game/engine';
import { isQuestion } from '../../src/questions/validate';
import { estimate, playRound, run, start, toLocked, toTiebreak, POOL } from './helpers';

const begun = () => run(start(), { type: 'BEGIN' });

describe('Rundenablauf', () => {
  it('T05/T06: Auswertung erst, wenn beide bestätigt haben', () => {
    let s = run(begun(), { type: 'ROUND_READY' }, { type: 'STRATEGY', risk: false }, { type: 'QUESTION_READ' }, { type: 'MARK_READY', player: 'p1', value: 'noted' });
    expect(s.phase).toBe('THINKING');
    expect(validateAction(s, { type: 'CHOOSE_MODE', mode: 'quick' })).not.toBeNull();
    s = run(s, { type: 'MARK_READY', player: 'p2', value: 'none' });
    expect(s.phase).toBe('ANSWERS_LOCKED');
  });
  it('T07: Punkte für richtig, falsch und leer', () => {
    let s = playRound(begun(), true, false);
    expect(s.scores).toEqual({ p1: 4, p2: 0 });
    s = playRound(run(s, { type: 'CONTINUE' }), false, true);
    expect(s.scores).toEqual({ p1: 4, p2: 2 });
    s = run(s, { type: 'CONTINUE' }, { type: 'ROUND_READY' }, { type: 'STRATEGY', risk: false }, { type: 'QUESTION_READ' }, { type: 'MARK_READY', player: 'p1', value: 'none' }, { type: 'MARK_READY', player: 'p2', value: 'none' },
      { type: 'CHOOSE_MODE', mode: 'capture' }, { type: 'EVALUATION_SHOWN' }, { type: 'COMMIT_ROUND' });
    expect(s.scores).toEqual({ p1: 4, p2: 2 });
  });
  it('T10: Risiko gibt +3 oder −1, nie unter null, höchstens zweimal', () => {
    let s = playRound(begun(), false, false, true);
    expect(s.scores.p2).toBe(0);
    expect(lastDelta(s).p2).toBe(0);
    s = playRound(run(s, { type: 'CONTINUE' }), false, true, true);
    expect(s.scores.p2).toBe(3);
    expect(riskLeft(s)).toBe(0);
    s = run(s, { type: 'CONTINUE' }, { type: 'ROUND_READY' });
    expect(s.phase).toBe('QUESTION_PRESENT');
    expect(validateAction(s, { type: 'STRATEGY', risk: true })).not.toBeNull();
  });
  it('Risiko zieht einen Punkt ab, wenn Punkte da sind', () => {
    let s = playRound(begun(), false, true);
    s = playRound(run(s, { type: 'CONTINUE' }), false, false, true);
    expect(s.scores.p2).toBe(1);
  });
  it('T11: doppelte Aktionen buchen nicht zweimal', () => {
    const s = playRound(begun(), true, true);
    expect(applyAction(s, { type: 'COMMIT_ROUND' }, 9)).toBe(s);
    expect(s.committed).toHaveLength(1);
  });
  it('T12: Sieger erst nach der achten Buchung', () => {
    let s = begun();
    for (let i = 0; i < 7; i++) s = run(playRound(s, true, false), { type: 'CONTINUE' });
    expect(s.outcome).toBeNull();
    s = playRound(s, true, false);
    expect(s.outcome).toBeNull();
    s = run(s, { type: 'CONTINUE' });
    expect(s).toMatchObject({ phase: 'FINISH', outcome: { winner: 'p1', reason: 'points' }, scores: { p1: 18, p2: 0 } });
    expect(new Set(s.committed.map((r) => r.question.id)).size).toBe(8);
  });
  it('unbekannte Übergänge werden in jedem Zustand abgewiesen', () => {
    const all: Action[] = [{ type: 'BEGIN' }, { type: 'ROUND_READY' }, { type: 'STRATEGY', risk: false }, { type: 'QUESTION_READ' }, { type: 'CHOOSE_MODE', mode: 'capture' }, { type: 'EVALUATION_SHOWN' }, { type: 'COMMIT_ROUND' }, { type: 'CONTINUE' }, { type: 'ACCEPT_DRAW' }, { type: 'DISPUTE' }];
    for (const phase of Object.keys(ALLOWED) as Phase[]) {
      const s = { ...begun(), phase };
      for (const a of all) if (!ALLOWED[phase].includes(a.type)) expect(applyAction(s, a, 5)).toBe(s);
    }
  });
});

describe('Bewertung und Korrektur', () => {
  it('unsichere Antworten führen zur gemeinsamen Klärung', () => {
    let s = toLocked(begun());
    s.round!.question = POOL.find((q) => q.prompt.includes('Portugal'))!;
    s = run(s, { type: 'CHOOSE_MODE', mode: 'capture' }, { type: 'SUBMIT_ANSWERS', answers: { p1: 'Lisabon', p2: 'Madrid' } }, { type: 'EVALUATION_SHOWN' });
    expect(s.phase).toBe('CONFIRM');
    expect(s.round!.results).toEqual({ p1: null, p2: false });
    expect(validateAction(s, { type: 'COMMIT_ROUND' })).not.toBeNull();
    s = run(s, { type: 'CONFIRM_RESULTS', results: { p1: true, p2: false } }, { type: 'DISPUTE' }, { type: 'EDIT_ANSWERS' });
    expect(s.phase).toBe('CAPTURE');
  });
  it('Ersatzfrage nur gemeinsam; Risiko wird frei', () => {
    let s = run(toLocked(begun(), true), { type: 'CHOOSE_MODE', mode: 'quick' }, { type: 'EVALUATION_SHOWN' }, { type: 'REQUEST_REPLACEMENT' });
    const before = s.round!.question.id;
    expect(validateAction(s, { type: 'REPLACE_QUESTION', agreed: { p1: true, p2: false } })).not.toBeNull();
    s = run(s, { type: 'REPLACE_QUESTION', agreed: { p1: true, p2: true } });
    expect(s.phase).toBe('ROUND_PREPARE');
    expect(s.round!.number).toBe(1);
    expect(s.round!.question.id).not.toBe(before);
    expect(riskLeft(s)).toBe(2);
  });
  it('T41: Korrektur rechnet neu und steht im Protokoll', () => {
    let s = playRound(begun(), true, false, true);
    expect(validateAction(s, { type: 'CORRECT_LAST', agreed: { p1: true, p2: false }, results: { p1: false, p2: true } })).not.toBeNull();
    s = run(s, { type: 'CORRECT_LAST', agreed: { p1: true, p2: true }, results: { p1: false, p2: true } });
    expect(s.scores).toEqual({ p1: 2, p2: 3 });
    expect(s.events.at(-1)).toMatchObject({ type: 'correction', data: { p1Before: true, p1: false, scoreP2: 3 } });
    expect(isValidSession(s, isQuestion)).toBe(true);
  });
});

describe('Entscheidung', () => {
  it('T13: Gleichstand startet eine Schätzfrage', () => {
    let s = toTiebreak();
    expect(s.phase).toBe('TIEBREAK');
    expect(s.scores).toEqual({ p1: 2, p2: 2 });
    s = run(s, { type: 'CONTINUE' });
    expect(s.round).toMatchObject({ kind: 'tiebreak', question: { type: 'estimate' } });
    const a = Number(s.round!.question.correctAnswer);
    s = run(estimate(s, String(a + 5).replace('.', ','), String(a - 4).replace('.', ',')), { type: 'CONTINUE' });
    expect(s.outcome).toEqual({ winner: 'p2', reason: 'tiebreak' });
  });
  it('T14: gleiche Abweichung und ungültige Schätzungen führen weiter bis zum Ausweichweg', () => {
    let s = run(toTiebreak(), { type: 'CONTINUE' });
    for (let i = 0; i < 5; i++) {
      const a = Number(s.round!.question.correctAnswer);
      s = i % 2 ? estimate(s, 'viele', 'keine Ahnung') : estimate(s, String(a + 1).replace('.', ','), String(a - 1).replace('.', ','));
      s = run(s, { type: 'CONTINUE' });
    }
    expect(s.phase).toBe('TIEBREAK_EXHAUSTED');
    const used = new Set(s.committed.map((r) => r.question.id));
    const more = POOL.find((q) => q.type === 'estimate' && !used.has(q.id))!;
    expect(validateAction(s, { type: 'SUPPLY_ESTIMATE', question: s.committed.at(-1)!.question })).not.toBeNull();
    expect(run(s, { type: 'SUPPLY_ESTIMATE', question: more }).round!.question.id).toBe(more.id);
    expect(run(s, { type: 'ACCEPT_DRAW' }).outcome).toEqual({ winner: null, reason: 'draw' });
  });
  it('nur eine gültige Schätzung gewinnt', () => {
    const s = run(estimate(run(toTiebreak(), { type: 'CONTINUE' }), 'weiß nicht', '5'), { type: 'CONTINUE' });
    expect(s.outcome?.winner).toBe('p2');
  });
  it('T40: Abbruch ohne Sieger, danach keine Aktion mehr', () => {
    const s = run(begun(), { type: 'ABORT' });
    expect(s.outcome).toEqual({ winner: null, reason: 'aborted' });
    expect(applyAction(s, { type: 'ROUND_READY' }, 3)).toBe(s);
  });
});

describe('Zeit, Pause, Wiederaufnahme', () => {
  const thinking = () => run(start(30), { type: 'BEGIN' }, { type: 'ROUND_READY' }, { type: 'STRATEGY', risk: false }, { type: 'QUESTION_READ' });
  it('T18: Pause hält die Restzeit, die Uhr läuft nie rückwärts', () => {
    let s = run(thinking(), { type: 'SYNC_TIMER', remainingMs: 12000 }, { type: 'PAUSE' });
    expect(validateAction(s, { type: 'MARK_READY', player: 'p1', value: 'noted' })).not.toBeNull();
    s = run(s, { type: 'RESUME' }, { type: 'SYNC_TIMER', remainingMs: 99000 });
    expect(s.round!.remainingMs).toBe(12000);
  });
  it('Zeitende sperrt erst nach Bestätigung', () => {
    let s = thinking();
    expect(validateAction(s, { type: 'TIME_UP_LOCK' })).not.toBeNull();
    s = run(s, { type: 'MARK_READY', player: 'p1', value: 'noted' }, { type: 'SYNC_TIMER', remainingMs: 0 });
    expect(s.phase).toBe('THINKING');
    s = run(s, { type: 'TIME_UP_LOCK' });
    expect(s.round!.ready).toEqual({ p1: 'noted', p2: 'none' });
  });
  it('T15: safeResume behält Frage und Zustand und startet angehalten', () => {
    const s = thinking();
    const r = safeResume(structuredClone(s));
    expect(r).toEqual({ ...s, paused: 'resume' });
  });
  it('manipulierte Punktestände werden erkannt', () => {
    const s = playRound(begun(), true, false);
    expect(isValidSession({ ...s, scores: { p1: 99, p2: 0 } }, isQuestion)).toBe(false);
    expect(isValidSession({ ...s, schema: 2 }, isQuestion)).toBe(false);
    expect(isValidSession(null, isQuestion)).toBe(false);
  });
  it('T44: 200 Zufallspartien enden immer eindeutig und gültig', () => {
    for (let i = 0; i < 200; i++) {
      let s = run(start(null, `z${i}`), { type: 'BEGIN' });
      let k = i * 7919 + 1;
      const bit = () => ((k = (k * 48271) % 2147483647) >> 7) % 2 === 0;
      for (let guard = 0; guard < 30 && s.phase !== 'FINISH'; guard++) {
        if (s.phase === 'TIEBREAK') s = run(s, { type: 'CONTINUE' });
        else if (s.phase === 'TIEBREAK_EXHAUSTED') s = run(s, { type: 'ACCEPT_DRAW' });
        else s = run(s.round!.kind === 'tiebreak' ? estimate(s, String(k % 3000), String((k * 3) % 3000)) : playRound(s, bit(), bit(), bit()), { type: 'CONTINUE' });
      }
      expect(s.phase).toBe('FINISH');
      expect(isValidSession(s, isQuestion)).toBe(true);
    }
  });
});
