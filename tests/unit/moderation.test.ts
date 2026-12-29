import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../../src/audio/audioManager';
import { existsSync, readFileSync } from 'node:fs';
import { stretchSamples } from '../../src/audio/stretch';
import { STANDARD_RULES } from '../../src/game/rules';
import { allClips } from '../../src/moderator/clips';
import index from '../../src/moderator/clips.json';
import { hasClips } from '../../src/moderator/recorded';
import base from '../../src/questions/base-questions.json';
import type { Question } from '../../src/questions/types';
import { formatAnswer, optionParts } from '../../src/utils/format';
import { Dialogue, SCRIPT, type ModEvent } from '../../src/moderator/dialogue';
import { remarkChallenger, remarkChampion, remarkDoubt, remarkFinish, remarkRound, remarkSummary } from '../../src/moderator/remarks';
import { chain, defaultVoice, SpeechController, type SpeechProvider } from '../../src/moderator/speech';
import { checkChallenger, nextRound, playRound, run, start, toLocked } from './helpers';

const vars = Object.fromEntries(['champion', 'challenger', 'coins', 'target', 'who', 'n', 'category', 'solution', 'high', 'low', 'leader', 'trailer', 'gap'].map((k) => [k, k]));
describe('Moderationstexte', () => {
  it('mindestens 12 Ereignisse mit Varianten, nie zweimal derselbe Satz hintereinander', () => {
    expect(Object.values(SCRIPT).filter((l) => l.plain.length > 1).length).toBeGreaterThanOrEqual(12);
    for (const persona of ['adaptive', 'professional', 'humorous', 'dramatic'] as const) for (const e of Object.keys(SCRIPT) as ModEvent[]) {
      const d = new Dialogue(); let prev = '';
      for (let i = 0; i < 30; i++) { const l = d.line(e, vars, { persona, humor: 'high', tense: i % 2 === 0 }).text; expect(l).not.toBe(prev); expect(l).not.toMatch(/[{}]/); prev = l; }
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
describe('Margots aufgenommene Stimme', () => {
  const questions = base as unknown as Question[];
  const mara = { name: 'Mara', role: 'champion' as const }, jonte = { name: 'Jonte', role: 'challenger' as const };
  it('für jeden gesprochenen Satz gibt es eine Aufnahme', () => {
    expect(allClips(questions, STANDARD_RULES.targetPoints).filter((c) => !hasClips([c.text])).map((c) => c.text)).toEqual([]);
  });
  it('jede Zeile, die Margot im Spiel sagen kann, ist aufgenommen, unabhängig von den Namen', () => {
    const d = new Dialogue(), missing = new Set<string>();
    for (const q of questions.filter((x) => x.type !== 'estimate')) {
      const v = { champion: mara, challenger: jonte, who: jonte, leader: jonte, trailer: mara, high: 4, low: 1, gap: 3, n: 3, target: 5, coins: 'drei Münzen', category: q.category, solution: formatAnswer(q) };
      for (const e of Object.keys(SCRIPT) as ModEvent[]) for (const persona of ['professional', 'humorous', 'dramatic'] as const) {
        const l = d.line(e, v, { persona, humor: 'high', tense: false });
        if (!hasClips(l.spoken)) missing.add(l.text);
        expect(l.spoken.join(' ')).not.toMatch(/Mara|Jonte|[{}]/);
      }
      // Antworten werden je Partie gemischt, jede Reihenfolge muss sprechbar sein.
      for (const part of [optionParts(q), optionParts({ ...q, options: [...(q.options ?? [])].reverse() })]) if (part.length && !hasClips(part)) missing.add(part.join(' '));
    }
    expect([...missing]).toEqual([]);
  });
  it('zeigt Namen, spricht Rollen mit richtigem Artikel', () => {
    const d = new Dialogue(() => 0);
    expect(d.line('trusted', { champion: mara, challenger: jonte }, { persona: 'professional', humor: 'low', tense: false })).toEqual({ text: 'Geglaubt. Punkt für Mara.', spoken: ['Geglaubt.', 'Punkt für den Showmaster.'] });
    expect(d.line('winnerChampion', { champion: mara, challenger: jonte }, { persona: 'professional', humor: 'low', tense: false }).spoken[0]).toBe('Die Show bleibt beim Showmaster.');
  });
  it('die Pakete passen zum Verzeichnis', () => {
    const files = index.packs.map((p) => { expect(existsSync(`public/stimme/${p}`)).toBe(true); return readFileSync(`public/stimme/${p}`); });
    expect(files.reduce((n, f) => n + f.length, 0)).toBe(index.bytes);
    for (const [pack, offset, length] of Object.values(index.clips) as [number, number, number][]) {
      expect(files[pack]!.readUInt16BE(offset) & 0xffe0).toBe(0xffe0);
      expect(offset + length).toBeLessThanOrEqual(files[pack]!.length);
    }
  });
  it('übergibt an die Gerätestimme, wenn eine Aufnahme fehlt oder scheitert', async () => {
    const said: string[] = [];
    const device: SpeechProvider = { id: 'd', available: () => true, speak: async (t) => { said.push(t); } };
    const broken: SpeechProvider = { id: 'r', available: (_o, parts) => parts![0] !== 'eigene Frage', speak: async () => { throw new Error('kaputt'); } };
    const c = new SpeechController(chain(broken, device), instant);
    await c.run([{ text: 'eigene Frage' }, { text: 'Hallo Mara.', spoken: ['Hallo.'] }], opts);
    expect(said).toEqual(['eigene Frage', 'Hallo Mara.']);
    expect(c.state.failed).toBe(false);
  });
  it('ändert das Tempo, aber nicht die Tonhöhe', () => {
    const rate = 32000, x = Float32Array.from({ length: rate }, (_, i) => Math.sin((2 * Math.PI * 200 * i) / rate));
    for (const speed of [0.7, 1.4]) {
      const y = stretchSamples(x, speed, rate);
      expect(y.length).toBeCloseTo(rate / speed, -1);
      const mid = y.slice(3200, y.length - 3200);
      let up = 0; for (let i = 1; i < mid.length; i++) if (mid[i - 1]! < 0 && mid[i]! >= 0) up += 1;
      expect(Math.abs((up * rate) / mid.length - 200)).toBeLessThan(6);
    }
  });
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
