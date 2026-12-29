import { stretch } from '../audio/stretch';
import index from './clips.json';
import type { SpeechOptions, SpeechProvider } from './speech';

/*
 * Margots aufgenommene Stimme. Die Aufnahmen entstehen vorab mit einem Sprachmodell (tools/voice) und
 * liegen als MP3-Pakete in public/stimme. Das Verzeichnis clips.json nennt Paket, Anfang und Länge je Satz.
 * Fehlt ein Satz, etwa bei eigenen Fragen, übernimmt die Gerätestimme.
 */
type Entry = [pack: number, offset: number, length: number];
const packs: string[] = index.packs;
const clips = index.clips as unknown as Record<string, Entry>;
export const VOICE_BYTES: number = index.bytes;

/** Kurzer Schlüssel für einen Satz (cyrb53). Muss zu tools/voice passen, das diese Funktion mitbenutzt. */
export function clipKey(text: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const find = (parts: string[]) => parts.map((p) => clips[clipKey(p)]);
export const hasClips = (parts: string[]) => parts.length > 0 && find(parts).every(Boolean);

const GAP = 0.16;
const LOAD_LIMIT = 4000;
const loading = new Map<number, Promise<ArrayBuffer>>();
function load(pack: number): Promise<ArrayBuffer> {
  let p = loading.get(pack);
  if (!p) {
    p = fetch(`./stimme/${packs[pack]}`).then((r) => { if (!r.ok) throw new Error('Aufnahme fehlt.'); return r.arrayBuffer(); });
    loading.set(pack, p);
    p.catch(() => loading.delete(pack));
  }
  return p;
}
const within = <T>(p: Promise<T>, ms: number, signal: AbortSignal) => new Promise<T>((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('Die Aufnahme lädt zu langsam.')), ms);
  signal.addEventListener('abort', () => { clearTimeout(t); reject(new Error('abgebrochen')); }, { once: true });
  p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e as Error); });
});

export const recordedProvider: SpeechProvider & { output: () => { ctx: AudioContext; out: AudioNode } | null; preload(parts: string[]): void } = {
  id: 'recorded',
  output: () => null,
  available: (o: SpeechOptions, parts = []) => o.voiceURI === null && typeof AudioContext !== 'undefined' && hasClips(parts),
  preload(parts) { for (const e of find(parts)) if (e) void load(e[0]).catch(() => undefined); },
  async speak(_text, o, signal, parts = []) {
    const target = this.output();
    if (!target) throw new Error('Kein Tonausgang.');
    const { ctx, out } = target;
    const decode = Promise.all(find(parts).map(async (e) => {
      const [pack, offset, length] = e!;
      return ctx.decodeAudioData((await load(pack)).slice(offset, offset + length));
    }));
    // Ohne vorherige Berührung hält der Browser den Ton an. Dann soll niemand auf Stille warten.
    const buffers = await within(Promise.all([decode, ctx.state === 'running' ? null : ctx.resume()]).then(([b]) => b), LOAD_LIMIT, signal);
    if (signal.aborted) return;
    const gain = ctx.createGain();
    gain.gain.value = o.volume;
    gain.connect(out);
    let at = ctx.currentTime + 0.04;
    const sources = buffers.map((b) => {
      const s = ctx.createBufferSource();
      s.buffer = o.rate === 1 ? b : stretch(ctx, b, o.rate);
      s.connect(gain); s.start(at);
      at += s.buffer.duration + GAP / o.rate;
      return s;
    });
    await new Promise<void>((resolve) => {
      sources.at(-1)!.onended = () => resolve();
      signal.addEventListener('abort', () => {
        // Kurz ausblenden, sonst knackt es beim Überspringen.
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
        for (const s of sources) s.stop(ctx.currentTime + 0.08);
        resolve();
      }, { once: true });
    });
    setTimeout(() => gain.disconnect(), 200);
  },
};
