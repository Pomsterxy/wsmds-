import { loadSettings } from '../storage/settings';
import { useSyncExternalStore } from 'react';
interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<unknown> }
/** Stand der Aufnahmen auf diesem Gerät. */
export type VoiceState = 'idle' | 'loading' | 'ready' | 'failed';
interface PwaState { offlineReady: boolean; voice: VoiceState; update: boolean; canInstall: boolean; install: () => Promise<void> }

let waiting: ServiceWorker | null = null;
let installEvent: InstallEvent | null = null;
let reload = false;
const listeners = new Set<() => void>();
const install = async () => { const e = installEvent; if (!e) return; installEvent = null; set({ canInstall: false }); await e.prompt(); };
let state: PwaState = { offlineReady: false, voice: 'idle', update: false, canInstall: false, install };
function set(p: Partial<PwaState>) { state = { ...state, ...p }; listeners.forEach((f) => f()); }
export const usePwa = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => state);

/** Fragt den Service Worker, ob wirklich jede Datei im Cache liegt. */
function askReady(sw: ServiceWorker) {
  const ch = new MessageChannel();
  ch.port1.onmessage = (e) => { set({ offlineReady: e.data === true }); if (loadSettings().speechOn) fetchVoice(); };
  sw.postMessage('status', [ch.port2]);
}
/** Holt Margots Aufnahmen für den Betrieb ohne Netz. Im Datensparmodus nur auf Wunsch. */
export function fetchVoice(asked = false) {
  const sw = navigator.serviceWorker?.controller, saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!sw || state.voice === 'loading' || state.voice === 'ready' || (saving && !asked)) return;
  set({ voice: 'loading' });
  const ch = new MessageChannel();
  ch.port1.onmessage = (e) => set({ voice: e.data === true ? 'ready' : 'failed' });
  sw.postMessage('voice', [ch.port2]);
}
/** Neue Versionen warten, bis jemand auf dem Startbildschirm zustimmt. Eine laufende Partie wird nie neu geladen. */
export function registerPwa() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e as InstallEvent; set({ canInstall: true }); });
  addEventListener('appinstalled', () => set({ canInstall: false }));
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reload) location.reload(); else if (loadSettings().speechOn) fetchVoice(); });
  addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').then((reg) => {
    const found = (sw: ServiceWorker | null) => { if (sw && navigator.serviceWorker.controller && reg.active !== sw) { waiting = sw; set({ update: true }); } };
    found(reg.waiting);
    reg.addEventListener('updatefound', () => { const sw = reg.installing; sw?.addEventListener('statechange', () => { if (sw.state === 'installed') found(sw); }); });
    void navigator.serviceWorker.ready.then((r) => { if (r.active) askReady(r.active); });
    const check = () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => undefined); };
    document.addEventListener('visibilitychange', check);
  }).catch(() => undefined));
}
export function applyUpdate() { reload = true; waiting?.postMessage('activate'); }
