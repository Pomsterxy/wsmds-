export interface Settings {
  speechOn: boolean;
  voiceURI: string | null;
  rate: number;
  speechVolume: number;
  soundOn: boolean;
  master: number;
  effects: number;
  music: number;
  readOptions: boolean;
  pace: 'manual' | 'semi' | 'swift';
  persona: 'adaptive' | 'professional' | 'humorous' | 'dramatic';
  humor: 'low' | 'medium' | 'high';
  motion: 'adaptive' | 'subtle' | 'dynamic' | 'spectacular';
  reduceMotion: boolean;
  thinkingSeconds: number | null;
  /** Münzen des Herausforderers im nächsten Finale. */
  coins: 1 | 2 | 3;
  dictation: boolean;
  textScale: 1 | 1.15 | 1.3;
  highContrast: boolean;
  /** „auto“ folgt der Einstellung des Geräts. */
  theme: 'auto' | 'light' | 'dark';
  haptics: boolean;
}
export const DEFAULT_SETTINGS: Settings = {
  speechOn: true, voiceURI: null, rate: 1, speechVolume: 1, soundOn: true, master: 0.7, effects: 0.8, music: 0.5, readOptions: true, pace: 'semi',
  persona: 'adaptive', humor: 'medium', motion: 'adaptive', reduceMotion: false, thinkingSeconds: null, coins: 3, dictation: false, textScale: 1, highContrast: false, theme: 'auto', haptics: true,
};
const ONE_OF: Partial<Record<keyof Settings, readonly unknown[]>> = {
  pace: ['manual', 'semi', 'swift'], persona: ['adaptive', 'professional', 'humorous', 'dramatic'], humor: ['low', 'medium', 'high'],
  motion: ['adaptive', 'subtle', 'dynamic', 'spectacular'], thinkingSeconds: [null, 30, 45, 60, 90], textScale: [1, 1.15, 1.3], coins: [1, 2, 3], theme: ['auto', 'light', 'dark'],
};
const RANGE: Partial<Record<keyof Settings, [number, number]>> = { rate: [0.6, 1.5], speechVolume: [0, 1], master: [0, 1], effects: [0, 1], music: [0, 1] };

/** Übernimmt nur bekannte Felder mit gültigen Werten, der Rest fällt auf den Standard zurück. */
export function cleanSettings(x: unknown): Settings {
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  if (typeof x !== 'object' || x === null) return out as unknown as Settings;
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const v = (x as Record<string, unknown>)[k];
    if (v === undefined) continue;
    const range = RANGE[k];
    if (ONE_OF[k] ? ONE_OF[k]!.includes(v) : range ? typeof v === 'number' && v >= range[0] && v <= range[1] : k === 'voiceURI' ? v === null || typeof v === 'string' : typeof v === 'boolean') out[k] = v;
  }
  return out as unknown as Settings;
}
const KEY = 'finale.settings.v1';
export function loadSettings(): Settings {
  try { return cleanSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return { ...DEFAULT_SETTINGS }; }
}
export function storeSettings(s: Settings): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
