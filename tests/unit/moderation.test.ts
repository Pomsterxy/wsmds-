import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../../src/audio/audioManager';
import { Dialogue, SCRIPT, type ModEvent } from '../../src/moderator/dialogue';
import { remarkChallenger, remarkChampion, remarkDoubt, remarkFinish, remarkRound, remarkSummary } from '../../src/moderator/remarks';
import { defaultVoice, SpeechController, type SpeechProvider } from '../../src/moderator/speech';
import { checkChallenger, nextRound, playRound, run, start, toLocked } from './helpers';

const vars = Object.fromEntries(['champion', 'challenger', 'coins', 'target', 'who', 'n', 'category', 'solution', 'high', 'low', 'leader', 'trailer', 'gap'].map((k) => [k, k]));
describe('Moderationstexte', () => {
  it('mindestens 12 Ereignisse mit Varianten, nie zweimal derselbe Satz hintereinander', () => {
    expect(Object.values(SCRIPT).filter((l) => l.plain.length > 1).length).toBeGreaterThanOrEqual(12);
    for (const persona of ['adaptive', 'professional', 'humorous', 'dramatic'] as const) for (const e of Object.keys(SCRIPT) as ModEvent[]) {
      const d = new Dialogue(); let prev = '';
      for (let i = 0; i < 30; i++) { const l = d.line(e, vars, { persona, humor: 'high', tense: i % 2 === 0 }); expect(l).not.toBe(prev); expect(l).not.toMatch(/[{}]/); prev = l; }
    }
  });
  it('fehlende Werte fallen auf, statt etwas zu erfinden', () => expect(() => new Dialogue().line('winnerChampion', {}, { persona: 'professional', humor: 'low', tense: false })).toThrow());
});

const opts = { enabled: true, rate: 1, volume: 1, voiceURI: null };
const instant: SpeechProvider = { id: 't', available: () => true, speak: async () => undefined };
describe('Sprachsteuerung', () => {
  it('neue Sequenz bricht die alte ab', async () => {
    const hang: SpeechProvider = { id: 'h', available: () => true, speak: (_t, _o, s) => new Promise((r) => s.addEventListener('abort', () => r())) };
    const c = new SpeechController(hang, instant);
    const first = c.run([{ text: 'eins' }], opts);
    const second = c.run([{ text: 'zwei' }], opts);
    expect(await first).toBe('aborted');
    expect(c.state.line?.text).toBe('zwei');
    c.cancel();
    expect(await second).toBe('aborted');
    expect(c.state).toMatchObject({ speaking: false, line: null });
  });
  it('T19: Fehler und fehlendes Ende führen in den Textmodus', async () => {
    const speak = vi.fn(async () => { throw new Error('kaputt'); });
    const c = new SpeechController({ id: 'f', available: () => true, speak }, instant);
    expect(await c.run([{ text: 'a' }, { text: 'b' }], opts)).toBe('done');
    expect(speak).toHaveBeenCalledTimes(1);
    expect(c.state.failed).toBe(true);
    const stuck: SpeechProvider = { id: 's', available: () => true, speak: (_t, _o, s) => new Promise((r) => s.addEventListener('abort', () => r())) };
    const d = new SpeechController(stuck, instant, undefined, () => 20);
    expect(await d.run([{ text: 'a' }], opts)).toBe('done');
    expect(d.state.failed).toBe(true);
  });
  it('senkt Musik nur bei hörbarer Sprache', async () => {
    const duck = vi.fn();
    const c = new SpeechController(instant, instant, duck);
    await c.run([{ text: 'a' }], { ...opts, enabled: false });
    expect(duck).not.toHaveBeenCalledWith(true);
    await c.run([{ text: 'a' }], opts);
    expect(duck.mock.calls.map((x) => x[0])).toContain(true);
    expect(duck).toHaveBeenLastCalledWith(false);
  });
});
it('T22: defekter Audio-Kontext wirft nie', () => {
  vi.stubGlobal('AudioContext', class { constructor() { throw new Error('kaputt'); } });
  const a = new AudioManager();
  expect(() => { a.unlock(); a.play('win'); a.setBed('calm'); a.duck(true); a.silence(); a.setLevels({ on: false, master: 1, effects: 1, music: 1 }); }).not.toThrow();
  vi.unstubAllGlobals();
});
describe('Spracheingabe', () => {
  it('T21: stumme Erkennung endet von selbst, späte Ergebnisse zählen nicht', async () => {
    vi.useFakeTimers();
    let made: { onresult?: (e: unknown) => void } = {};
    vi.stubGlobal('window', { SpeechRecognition: class { constructor() { made = this as never; } start() {} stop() {} abort() {} } });
    const { dictate } = await import('../../src/moderator/dictation');
    const on = { text: vi.fn(), error: vi.fn(), end: vi.fn() };
    dictate(on);
    vi.advanceTimersByTime(12_000);
    expect(on.error).toHaveBeenCalledTimes(1);
    expect(on.end).toHaveBeenCalledTimes(1);
    made.onresult?.({ results: [[{ transcript: 'zu spät' }]] });
    expect(on.text).not.toHaveBeenCalled();
    vi.useRealTimers(); vi.unstubAllGlobals();
  });
});

describe('Margots Kommentare zum Spielverlauf', () => {
  /** Mara (p1) verteidigt, Jonte (p2) fordert heraus. */
  const play = (...rounds: [boolean, 'trust' | boolean][]) => { let s = run(start(), { type: 'BEGIN' }); rounds.forEach(([c, h], i) => { if (i) s = nextRound(s); s = playRound(s, c, h); }); return s; };
  const reveal = (s: ReturnType<typeof start>, correct: boolean) => run(toLocked(nextRound(s)), { type: 'CHOOSE_MODE', mode: 'quick' }, { type: 'EVALUATION_SHOWN' }, { type: 'CONFIRM_RESULT', correct });
  const doubted = (s: ReturnType<typeof start>, host: boolean) => run(checkChallenger(nextRound(s), false), { type: 'DECIDE', doubt: true }, { type: 'EVALUATION_SHOWN' }, { type: 'CONFIRM_RESULT', correct: host });

  it('zählt Serien des Herausforderers und erkennt das Ende einer Durststrecke', () => {
    expect(remarkChallenger(reveal(play([true, 'trust']), true)).event).toBe('chalRight');
    expect(remarkChallenger(reveal(play([true, 'trust'], [true, 'trust']), true))).toEqual({ event: 'chalStreak', vars: { n: 3 } });
    expect(remarkChallenger(reveal(play([false, 'trust'], [false, 'trust']), true)).event).toBe('chalBack');
    expect(remarkChallenger(reveal(play([true, 'trust']), false)).event).toBe('chalWrong');
  });
  it('kündigt bei der Entscheidung an, was auf dem Spiel steht', () => {
    const at = (...r: [boolean, 'trust' | boolean][]) => remarkDoubt(checkChallenger(nextRound(play(...r)), false));
    expect(at([false, true]).event).toBe('doubt');
    expect(at([false, true], [false, true]).event).toBe('doubtLastCoin');
    expect(at([false, false]).event).toBe('doubtAfterBluff');
    expect(at([false, 'trust'], [false, 'trust'])).toEqual({ event: 'doubtAfterTrust', vars: { n: 2 } });
    expect(at([false, 'trust'], [false, 'trust'], [false, 'trust'], [false, 'trust']).event).toBe('doubtMatch');
  });
  it('„Glauben heißt verlieren“ stimmt mit der Engine überein', () => {
    const s = checkChallenger(nextRound(play([false, 'trust'], [false, 'trust'], [false, 'trust'], [false, 'trust'])), true);
    expect(remarkDoubt(s).event).toBe('doubtMatch');
    expect(run(s, { type: 'DECIDE', doubt: false }, { type: 'CONTINUE' }).outcome).toEqual({ winner: 'p1', reason: 'points' });
  });
  it('nennt nach einem Zweifel die Münzen, die danach übrig sind', () => {
    expect(remarkChampion(doubted(play([true, 'trust']), true)).event).toBe('hostRight');
    expect(remarkChampion(doubted(play([true, true]), true)).event).toBe('hostRightOne');
    expect(remarkChampion(doubted(play([true, true], [true, true]), true)).event).toBe('hostRightLast');
    expect(remarkChampion(doubted(play([true, 'trust']), false)).event).toBe('hostWrong');
    expect(remarkChampion(doubted(play([true, false]), false))).toEqual({ event: 'bluffAgain', vars: { n: 2 } });
  });
  it('fasst den Spielstand passend zusammen', () => {
    const last = (...r: [boolean, 'trust' | boolean][]) => remarkSummary(play(...r)).at(-1)!.event;
    expect(last([false, false])).toBe('scoreNone');
    expect(last([true, 'trust'])).toBe('scoreTied');
    expect(last([true, false])).toBe('score');
    expect(last([true, false], [false, 'trust'], [false, 'trust'])).toBe('scoreLead');
    expect(last([true, false], [true, false], [true, false])).toBe('scoreFar');
    expect(last([true, false], [true, false], [true, false], [true, false])).toBe('matchPoint');
    expect(last([true, 'trust'], [true, 'trust'], [true, 'trust'], [true, 'trust'])).toBe('matchBoth');
    expect(remarkRound(nextRound(play([true, false], [true, false], [true, false], [true, false]))).event).toBe('roundMatch');
  });
  it('erkennt am Ende Aufholjagd, knappen Sieg und leere Münzen', () => {
    const end = (...r: [boolean, 'trust' | boolean][]) => remarkFinish(nextRound(play(...r))).map((x) => x.event);
    expect(end([false, 'trust'], [false, 'trust'], [true, false], [true, false], [true, false], [true, false], [true, false])).toEqual(['finalComeback', 'winnerChallenger']);
    expect(end([true, 'trust'], [true, 'trust'], [true, 'trust'], [true, 'trust'], [true, 'trust'])).toEqual(['finalClose', 'winnerChallenger']);
    expect(end([false, true], [false, true], [false, true])).toEqual(['noCoins', 'winnerChampion']);
  });
  it('bevorzugt lokale, passende Stimmen', () => {
    const v = (name: string, localService: boolean) => ({ name, localService }) as SpeechSynthesisVoice;
    expect(defaultVoice([v('Google Deutsch', false), v('Markus', true), v('Anna', true)])?.name).toBe('Anna');
    expect(defaultVoice([v('Google Deutsch', false), v('Markus', true)])?.name).toBe('Markus');
    expect(defaultVoice([])).toBeUndefined();
  });
});
