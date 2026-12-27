import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../../src/audio/audioManager';
import { Dialogue, SCRIPT, type ModEvent } from '../../src/moderator/dialogue';
import { SpeechController, type SpeechProvider } from '../../src/moderator/speech';

const vars = Object.fromEntries(['champion', 'challenger', 'start', 'risks', 'rounds', 'n', 'category', 'riskWin', 'solution', 'right', 'high', 'low', 'leader', 'winner', 'loser'].map((k) => [k, k]));
describe('Moderationstexte', () => {
  it('mindestens 12 Ereignisse mit Varianten, nie zweimal derselbe Satz hintereinander', () => {
    expect(Object.values(SCRIPT).filter((l) => l.plain.length > 1).length).toBeGreaterThanOrEqual(12);
    for (const persona of ['adaptive', 'professional', 'humorous', 'dramatic'] as const) for (const e of Object.keys(SCRIPT) as ModEvent[]) {
      const d = new Dialogue(); let prev = '';
      for (let i = 0; i < 30; i++) { const l = d.line(e, vars, { persona, humor: 'high', tense: i % 2 === 0 }); expect(l).not.toBe(prev); expect(l).not.toMatch(/[{}]/); prev = l; }
    }
  });
  it('fehlende Werte fallen auf, statt etwas zu erfinden', () => expect(() => new Dialogue().line('winner', {}, { persona: 'professional', humor: 'low', tense: false })).toThrow());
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
