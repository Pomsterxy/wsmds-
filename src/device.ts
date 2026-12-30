import { useEffect } from 'react';
import type { Action, Session } from './game/engine';
import type { Settings } from './storage/settings';

/** Kurze Vibration als Tastgefühl. Geräte ohne diese Funktion (zum Beispiel iPhones) ignorieren sie. */
export function buzz(on: boolean, pattern: number | number[]) {
  if (!on || !navigator.userActivation?.hasBeenActive) return;
  try { navigator.vibrate?.(pattern); } catch { /* ohne Tastgefühl weiter */ }
}
/** Tastgefühl nach einem gültigen Spielschritt. */
export function feel(action: Action, next: Session): number | number[] | null {
  if (next.phase === 'FINISH') return [40, 60, 40, 60, 140];
  switch (action.type) {
    case 'MARK_READY': return 22;
    case 'DECIDE': return action.doubt ? [30, 50, 30] : 22;
    case 'CONFIRM_RESULT': return action.correct ? [18, 40, 28] : 45;
    case 'BEGIN': case 'ROUND_READY': case 'CONTINUE': return 12;
    default: return null;
  }
}

/** Hält den Bildschirm an, solange gespielt wird. Beim Schreiben auf Papier tippt sonst niemand, und das Gerät ginge aus. */
export function useAwake(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null, gone = false;
    const get = () => {
      if (document.hidden || (lock && !lock.released)) return;
      navigator.wakeLock.request('screen').then((l) => { if (gone) void l.release(); else lock = l; }, () => { /* zum Beispiel im Energiesparmodus */ });
    };
    get();
    document.addEventListener('visibilitychange', get);
    return () => { gone = true; document.removeEventListener('visibilitychange', get); void lock?.release(); };
  }, [active]);
}

export const isDark = (theme: Settings['theme']) => theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
/** Stellt Helligkeit, Kontrast, Schriftgröße und Bewegung am Dokument ein und folgt dabei dem Gerät. */
export function useAppearance(s: Settings) {
  useEffect(() => {
    const root = document.documentElement;
    const still = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = isDark(s.theme);
      root.dataset.motion = s.reduceMotion || still.matches ? 'none' : s.motion;
      root.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#54303a' : '#f3c4bc');
    };
    apply();
    root.dataset.contrast = s.highContrast ? 'high' : 'normal';
    root.style.setProperty('--text-scale', String(s.textScale));
    still.addEventListener('change', apply); night.addEventListener('change', apply);
    return () => { still.removeEventListener('change', apply); night.removeEventListener('change', apply); };
  }, [s]);
}
/** Seitenwechsel mit weichem Übergang, wo der Browser ihn beherrscht. */
export function transition(update: () => void) {
  if (!document.startViewTransition || document.hidden || document.documentElement.dataset.motion === 'none') { update(); return; }
  const t = document.startViewTransition(update);
  t.ready.catch(() => { /* übersprungen, die Seite ist trotzdem gewechselt */ });
  t.finished.catch(() => {});
}
