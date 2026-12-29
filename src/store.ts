import { useSyncExternalStore } from 'react';
import { buzz, feel } from './device';
import { AudioManager } from './audio/audioManager';
import { applyAction, initSession, safeResume, validateAction, type Action, type Player, type PlayerId, type Session } from './game/engine';
import { rulesWithCoins } from './game/rules';
import { buildPlan, nextQuestion } from './game/selection';
import { Dialogue } from './moderator/dialogue';
import { recordedProvider } from './moderator/recorded';
import { chain, deviceProvider, SpeechController, textProvider } from './moderator/speech';
import base from './questions/base-questions.json';
import type { Question, QuestionStatus } from './questions/types';
import { ConflictError, memoryPersistence, openPersistence, type DataKind, type HistoryEntry, type Persistence } from './storage/persistence';
import { cleanSettings, DEFAULT_SETTINGS, loadSettings, storeSettings, type Settings } from './storage/settings';
import { TabLock } from './storage/tabLock';
import { newId } from './utils/rng';

const BASE = base as unknown as Question[];
export type SaveStatus = 'saved' | 'pending' | 'unavailable';
export interface AppState {
  ready: boolean;
  settings: Settings;
  session: Session | null;
  /** Unterbrochene Partie aus dem Speicher. */
  stored: Session | null;
  damaged: boolean;
  save: SaveStatus;
  lockLost: boolean;
  pool: Question[];
  own: Question[];
  usage: Record<string, number>;
  history: HistoryEntry[];
  settingsSaved: boolean;
}
/** Kennzeichnet den Zustand, für den eine Schaltfläche gezeichnet wurde. Veraltete Klicks laufen ins Leere. */
export const stepToken = (s: Session) => `${s.id}|${s.phase}|${s.round?.key ?? ''}|${s.events.length}`;

class Store {
  state: AppState = {
    ready: false, settings: DEFAULT_SETTINGS, session: null, stored: null, damaged: false, save: 'saved', lockLost: false, pool: BASE, own: [], usage: {}, history: [], settingsSaved: true,
  };
  db: Persistence = memoryPersistence();
  audio = new AudioManager();
  dialogue = new Dialogue();
  constructor() { recordedProvider.output = () => this.audio.voice(); }
  speech = new SpeechController(chain(recordedProvider, deviceProvider), textProvider, (d) => this.audio.duck(d));
  /** Liefert die aktuelle Restzeit der sichtbaren Uhr. */
  timerProbe: (() => number) | null = null;
  private listeners = new Set<() => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private lock = new TabLock(() => this.loseLock());

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = () => this.state;
  private set(p: Partial<AppState>) { this.state = { ...this.state, ...p }; this.listeners.forEach((f) => f()); }

  async init() {
    const settings = loadSettings();
    this.audio.setLevels(levels(settings));
    try {
      this.db = await Promise.race([openPersistence(), new Promise<never>((_, no) => setTimeout(() => no(new Error('Zeitüberschreitung')), 5000))]);
      const { session, damaged } = await this.db.loadSession();
      this.set({ stored: active(session), damaged, save: 'saved' });
    } catch {
      this.db = memoryPersistence();
      this.set({ save: 'unavailable' });
    }
    await this.refresh();
    this.set({ settings, ready: true });
  }
  async refresh() {
    try {
      const [own, overrides, usage, history] = await Promise.all([this.db.questions(), this.db.overrides(), this.db.usage(), this.db.history()]);
      this.set({ own, usage, history, pool: [...BASE.map((q) => (overrides[q.id] ? { ...q, status: overrides[q.id]! } : q)), ...own] });
    } catch { this.set({ save: 'unavailable' }); }
  }
  async refreshStored() {
    if (this.state.session) return;
    try { const { session, damaged } = await this.db.loadSession(); this.set({ stored: active(session), damaged }); } catch { /* Anzeige bleibt */ }
  }

  setSettings(p: Partial<Settings>) {
    const settings = cleanSettings({ ...this.state.settings, ...p });
    this.audio.setLevels(levels(settings));
    this.set({ settings, settingsSaved: storeSettings(settings) });
  }

  async start(players: Record<PlayerId, Player>, takeOver = false): Promise<'ok' | 'locked'> {
    if (!(await this.lock.acquire(takeOver))) return 'locked';
    this.audio.unlock();
    recordedProvider.preload(['Geografie.']);
    const id = newId('finale');
    const { settings, pool, usage } = this.state;
    const session = initSession({ id, seed: id, now: Date.now(), rules: rulesWithCoins(settings.coins), players, plan: buildPlan(pool, id, usage), thinkingSeconds: settings.thinkingSeconds });
    this.set({ session, stored: null, damaged: false, lockLost: false });
    this.persist(session);
    return 'ok';
  }
  async resume(takeOver = false): Promise<'ok' | 'locked' | 'none'> {
    if (!(await this.lock.acquire(takeOver))) return 'locked';
    this.audio.unlock();
    // Nach dem Sperren neu lesen: Ein anderer Tab kann inzwischen weitergespielt haben.
    const { session } = this.db.durable ? await this.db.loadSession() : { session: this.state.stored };
    const s = active(session);
    if (!s) { this.lock.drop(); this.set({ stored: null }); return 'none'; }
    this.set({ session: safeResume(s), stored: null, lockLost: false });
    return 'ok';
  }

  /** `token` stammt aus dem gezeichneten Zustand und verhindert doppelte oder verspätete Klicks. */
  dispatch(action: Action, token?: string): boolean {
    const s = this.state.session;
    if (!s || this.state.lockLost || (token !== undefined && token !== stepToken(s)) || validateAction(s, action) !== null) return false;
    const next = applyAction(s, action, Date.now());
    this.set({ session: next });
    this.persist(next);
    const pattern = feel(action, next);
    if (pattern) buzz(this.state.settings.haptics, pattern);
    return true;
  }
  pause() {
    this.syncTimer();
    if (this.dispatch({ type: 'PAUSE' })) this.quiet();
  }
  syncTimer() { if (this.timerProbe) this.dispatch({ type: 'SYNC_TIMER', remainingMs: this.timerProbe() }); }
  supplyQuestion(): boolean {
    const s = this.state.session;
    if (!s) return false;
    const q = nextQuestion(this.state.pool, new Set(s.plan.questions.map((x) => x.id)), this.state.usage);
    return q ? this.dispatch({ type: 'SUPPLY_QUESTION', question: q }) : false;
  }

  private persist(s: Session) {
    this.set({ save: this.db.durable ? 'pending' : 'unavailable' });
    this.queue = this.queue.then(async () => {
      try {
        await this.db.saveSession(s);
        if (this.state.session?.id === s.id && this.state.session.rev === s.rev) this.set({ save: this.db.durable ? 'saved' : 'unavailable' });
      } catch (e) {
        if (e instanceof ConflictError) this.loseLock();
        else this.set({ save: 'unavailable' });
      }
    });
  }
  private loseLock() { if (this.state.session) { this.quiet(); this.set({ lockLost: true }); } }
  quiet() { this.speech.cancel(); this.audio.silence(); }

  /** Verlässt die Spielansicht. Eine laufende Partie bleibt gespeichert. */
  async leave() {
    const s = this.state.session;
    if (s && !this.state.lockLost && !s.paused) this.pause();
    this.quiet();
    await this.queue;
    this.lock.drop();
    if (this.db.durable) this.set({ session: null, lockLost: false });
    else this.set({ stored: active(this.state.session), session: null, lockLost: false });
    await this.refreshStored();
    await this.refresh();
  }
  async discardStored(): Promise<boolean> {
    if (!(await this.lock.acquire())) return false;
    await this.db.clearSession();
    this.lock.drop();
    this.set({ stored: null, damaged: false });
    return true;
  }

  async saveQuestions(list: Question[]) { await this.db.putQuestions(list); await this.refresh(); }
  async removeQuestion(id: string) { await this.db.deleteQuestion(id); await this.refresh(); }
  async setStatus(q: Question, status: QuestionStatus) {
    if (q.sourceType === 'original-verified') await this.db.setOverride(q.id, status === 'verified' ? null : status);
    else await this.db.putQuestions([{ ...q, status, updatedAt: new Date().toISOString(), ...(status === 'verified' && !q.verifiedAt ? { verifiedAt: new Date().toISOString().slice(0, 10) } : {}) }]);
    await this.refresh();
  }
  async clearData(kinds: DataKind[], settings: boolean) {
    await this.db.clear(kinds);
    if (kinds.includes('session')) this.set({ stored: null, damaged: false });
    if (settings) this.setSettings(DEFAULT_SETTINGS);
    await this.refresh();
  }
}
const active = (s: Session | null) => (s && s.phase !== 'FINISH' && s.phase !== 'ABORTED' ? s : null);
const levels = (s: Settings) => ({ on: s.soundOn, master: s.master, effects: s.effects, music: s.music });

export const store = new Store();
export const useApp = () => useSyncExternalStore(store.subscribe, store.snapshot);
export const useSpeech = () => useSyncExternalStore(store.speech.subscribe, store.speech.snapshot);
