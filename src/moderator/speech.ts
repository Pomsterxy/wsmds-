/** Sprachausgabe über austauschbare Provider. Ein Provider darf scheitern, das Spiel läuft weiter. */
export interface SpeechOptions { rate: number; volume: number; voiceURI: string | null }
export interface SpeechProvider {
  readonly id: string;
  available(o: SpeechOptions, parts?: string[]): boolean;
  /** Löst nach dem Sprechen auf, wirft bei Fehlern, endet sofort bei Abbruch. */
  speak(text: string, o: SpeechOptions, signal: AbortSignal, parts?: string[]): Promise<void>;
}

const wait = (ms: number, signal: AbortSignal) => new Promise<void>((resolve) => {
  if (signal.aborted) return resolve();
  const t = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(t); resolve(); }, { once: true });
});

/** Textmodus: hält jede Zeile so lange, wie man zum Lesen braucht. */
export const textProvider: SpeechProvider = {
  id: 'text',
  available: () => true,
  speak: (text, _o, signal) => wait(Math.min(6500, 700 + text.length * 42), signal),
};

export function germanVoices(): SpeechSynthesisVoice[] {
  try { return window.speechSynthesis?.getVoices().filter((v) => /^de\b/i.test(v.lang.replace('_', '-'))) ?? []; } catch { return []; }
}
/** Margot klingt am besten mit einer Frauenstimme. Die Schnittstelle nennt kein Geschlecht, deshalb zählen bekannte Stimmnamen. */
const FITTING = /anna|petra|helena|katja|hedda|marlene|vicki|amala|seraphina|google deutsch|female/i;
export function defaultVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const local = voices.filter((v) => v.localService);
  return local.find((v) => FITTING.test(v.name)) ?? local[0] ?? voices.find((v) => FITTING.test(v.name)) ?? voices[0];
}
export const deviceProvider: SpeechProvider = {
  id: 'device',
  available: () => typeof SpeechSynthesisUtterance !== 'undefined' && germanVoices().length > 0,
  speak(text, o, signal) {
    return new Promise<void>((resolve, reject) => {
      if (signal.aborted) return resolve();
      const synth = window.speechSynthesis;
      const u = new SpeechSynthesisUtterance(text);
      const voices = germanVoices();
      const voice = voices.find((v) => v.voiceURI === o.voiceURI) ?? defaultVoice(voices);
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? 'de-DE';
      u.rate = o.rate;
      u.volume = o.volume;
      let started = false;
      let settled = false;
      const end = (error?: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(startGuard);
        if (error) reject(new Error(error)); else resolve();
      };
      const startGuard = setTimeout(() => { if (!started) { synth.cancel(); end('Die Sprachausgabe startet nicht.'); } }, 3500);
      u.onstart = () => { started = true; };
      u.onend = () => end();
      u.onerror = (e) => (signal.aborted || e.error === 'interrupted' || e.error === 'canceled' ? end() : end(e.error));
      signal.addEventListener('abort', () => { synth.cancel(); end(); }, { once: true });
      synth.speak(u);
    });
  },
};

/** Nimmt den zweiten Provider, wenn der erste diesen Satz nicht hat oder scheitert. */
export const chain = (first: SpeechProvider, second: SpeechProvider): SpeechProvider => ({
  id: `${first.id}+${second.id}`,
  available: (o, parts) => first.available(o, parts) || second.available(o, parts),
  async speak(text, o, signal, parts) {
    if (first.available(o, parts)) {
      try { return await first.speak(text, o, signal, parts); } catch (e) { if (signal.aborted) return; if (!second.available(o, parts)) throw e; }
    }
    return second.speak(text, o, signal, parts);
  },
});

/** `spoken` sind die Sätze ohne Namen, für die es Aufnahmen gibt. Fehlt es, gilt der Text selbst. */
export interface Line { text: string; spoken?: string[]; kind?: 'say' | 'question' }
export interface SpeechState { speaking: boolean; line: Line | null; failed: boolean }

/** Höchstens eine Sequenz gleichzeitig. Eine neue Sequenz bricht die alte ab, späte Rückrufe laufen ins Leere. */
export class SpeechController {
  state: SpeechState = { speaking: false, line: null, failed: false };
  private listeners = new Set<() => void>();
  private abort: AbortController | null = null;
  constructor(private provider: SpeechProvider, private fallback: SpeechProvider, private onDuck: (active: boolean) => void = () => undefined, private timeout = (t: string, rate: number) => 5000 + (t.length * 130) / rate) {}

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = () => this.state;
  private set(p: Partial<SpeechState>) { this.state = { ...this.state, ...p }; this.listeners.forEach((f) => f()); }

  async run(lines: Line[], o: SpeechOptions & { enabled: boolean }): Promise<'done' | 'aborted'> {
    this.cancel(false);
    const ctrl = new AbortController();
    this.abort = ctrl;
    const { signal } = ctrl;
    for (const line of lines) {
      const parts = line.spoken ?? [line.text];
      const audible = o.enabled && !this.state.failed && this.provider.available(o, parts);
      this.set({ line, speaking: true });
      if (audible) this.onDuck(true);
      const limit = new AbortController();
      const stop = () => limit.abort();
      signal.addEventListener('abort', stop, { once: true });
      let timedOut = false;
      const timer = setTimeout(() => { timedOut = true; stop(); }, this.timeout(line.text, o.rate));
      try {
        await (audible ? this.provider : this.fallback).speak(line.text, o, limit.signal, parts);
        if (timedOut && audible) throw new Error('Zeitüberschreitung');
      } catch {
        if (!signal.aborted) {
          this.set({ failed: true });
          this.onDuck(false);
          await this.fallback.speak(line.text, o, signal);
        }
      } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', stop);
      }
      if (signal.aborted) return 'aborted';
    }
    this.onDuck(false);
    this.set({ speaking: false });
    this.abort = null;
    return 'done';
  }
  cancel(clear = true) {
    this.abort?.abort();
    this.abort = null;
    this.onDuck(false);
    this.set({ speaking: false, ...(clear ? { line: null } : {}) });
  }
  /** Nach einem Fehler erneut versuchen, etwa beim Stimmtest. */
  retry() { this.set({ failed: false }); }
}
