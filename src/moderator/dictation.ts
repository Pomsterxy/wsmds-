/** Optionale Spracheingabe. Läuft nur, solange die Taste gedrückt bzw. aktiviert ist. */
interface RecognitionLike {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type Ctor = new () => RecognitionLike;
const ctor = (): Ctor | undefined => {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const LIMIT = 12_000;
export const dictationSupported = () => ctor() !== undefined;

export function dictate(on: { text: (t: string) => void; error: (message: string) => void; end: () => void }): { stop: () => void; abort: () => void } {
  const C = ctor();
  if (!C) { on.error('Dieser Browser unterstützt keine Spracheingabe. Tippe die Antwort ein.'); on.end(); return { stop() {}, abort() {} }; }
  const r = new C();
  // Manche Browser melden sich nie zurück. Die Eingabe darf dadurch nicht blockieren.
  let over = false;
  const finish = () => { if (over) return; over = true; clearTimeout(guard); on.end(); };
  const guard = setTimeout(() => { if (over) return; on.error('Die Spracheingabe antwortet nicht. Tippe die Antwort ein.'); finish(); try { r.abort(); } catch { /* bereits beendet */ } }, LIMIT);
  r.lang = 'de-DE'; r.interimResults = false; r.continuous = false; r.maxAlternatives = 1;
  r.onresult = (e) => { if (over) return; const t = e.results[0]?.[0]?.transcript; if (t) on.text(t.trim()); };
  r.onerror = (e) => {
    if (over || e.error === 'aborted') return;
    on.error(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Das Mikrofon ist nicht freigegeben. Tippe die Antwort ein.' : e.error === 'network' ? 'Die Spracherkennung braucht hier Internet. Tippe die Antwort ein.' : 'Ich habe nichts verstanden. Versuche es noch einmal oder tippe die Antwort ein.');
  };
  r.onend = finish;
  try { r.start(); } catch { on.error('Die Spracheingabe startet nicht. Tippe die Antwort ein.'); finish(); }
  return {
    // Nach dem Stopp bleibt kurz Zeit für das Ergebnis, dann endet die Aufnahme in jedem Fall.
    stop: () => { try { r.stop(); } catch { /* bereits beendet */ } setTimeout(finish, 2500); },
    abort: () => { over = true; clearTimeout(guard); try { r.abort(); } catch { /* bereits beendet */ } },
  };
}
