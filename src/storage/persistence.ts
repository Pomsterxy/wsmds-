import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { isValidSession, usedQuestionIds, type PlayerId, type Role, type Session } from '../game/engine';
import type { Question, QuestionStatus } from '../questions/types';
import { isQuestion } from '../questions/validate';

export interface HistoryEntry {
  id: string;
  finishedAt: number;
  players: Record<PlayerId, { name: string; avatar: string; color: string; role: Role }>;
  scores: Record<PlayerId, number>;
  winner: PlayerId | null;
  /** 'tiebreak' stammt aus Partien nach dem früheren Regelwerk. */
  reason: 'points' | 'coins' | 'tiebreak' | 'draw' | 'aborted';
  rounds: number;
}
interface Schema extends DBSchema {
  session: { key: string; value: Session };
  questions: { key: string; value: Question };
  overrides: { key: string; value: { id: string; status: QuestionStatus } };
  usage: { key: string; value: { id: string; at: number } };
  history: { key: string; value: HistoryEntry };
}
export class ConflictError extends Error {
  constructor() { super('Ein anderer Tab hat diese Partie weitergespielt.'); this.name = 'ConflictError'; }
}
export type DataKind = 'session' | 'questions' | 'overrides' | 'usage' | 'history';

export interface Persistence {
  readonly durable: boolean;
  loadSession(): Promise<{ session: Session | null; damaged: boolean }>;
  /** Sichert Partie, Fragenverbrauch und bei Spielende den Verlauf in einer Transaktion. */
  saveSession(s: Session): Promise<void>;
  clearSession(): Promise<void>;
  questions(): Promise<Question[]>;
  putQuestions(list: readonly Question[]): Promise<void>;
  deleteQuestion(id: string): Promise<void>;
  overrides(): Promise<Record<string, QuestionStatus>>;
  setOverride(id: string, status: QuestionStatus | null): Promise<void>;
  usage(): Promise<Record<string, number>>;
  putUsage(u: Record<string, number>): Promise<void>;
  history(): Promise<HistoryEntry[]>;
  putHistory(h: readonly HistoryEntry[]): Promise<void>;
  clear(kinds: readonly DataKind[]): Promise<void>;
}

const ACTIVE = 'active';
export const DB_NAME = 'finale-das-duell';
export function historyOf(s: Session): HistoryEntry | null {
  if (!s.outcome) return null;
  const p = (id: PlayerId) => ({ name: s.players[id].name, avatar: s.players[id].avatar, color: s.players[id].color, role: s.players[id].role });
  return { id: s.id, finishedAt: s.updatedAt, players: { p1: p('p1'), p2: p('p2') }, scores: { ...s.scores }, winner: s.outcome.winner, reason: s.outcome.reason, rounds: s.committed.length };
}

export async function openPersistence(): Promise<Persistence> {
  const db: IDBPDatabase<Schema> = await openDB<Schema>(DB_NAME, 1, {
    // Künftige Schemaänderungen werden hier schrittweise über oldVersion ergänzt.
    upgrade(d, oldVersion) {
      if (oldVersion < 1) {
        d.createObjectStore('session');
        for (const s of ['questions', 'overrides', 'usage', 'history'] as const) d.createObjectStore(s, { keyPath: 'id' });
      }
    },
  });
  return {
    durable: true,
    async loadSession() {
      const raw = await db.get('session', ACTIVE);
      if (raw === undefined) return { session: null, damaged: false };
      return isValidSession(raw, isQuestion) ? { session: raw, damaged: false } : { session: null, damaged: true };
    },
    async saveSession(s) {
      const tx = db.transaction(['session', 'usage', 'history'], 'readwrite', { durability: 'strict' });
      const stored = await tx.objectStore('session').get(ACTIVE);
      if (stored && stored.id === s.id && stored.rev > s.rev) { tx.abort(); await tx.done.catch(() => undefined); throw new ConflictError(); }
      await tx.objectStore('session').put(s, ACTIVE);
      for (const id of usedQuestionIds(s)) await tx.objectStore('usage').put({ id, at: s.createdAt });
      const h = historyOf(s);
      if (h) await tx.objectStore('history').put(h);
      await tx.done;
    },
    async clearSession() { await db.delete('session', ACTIVE); },
    async questions() { return (await db.getAll('questions')).filter(isQuestion); },
    async putQuestions(list) {
      const tx = db.transaction('questions', 'readwrite');
      for (const q of list) await tx.store.put(q);
      await tx.done;
    },
    async deleteQuestion(id) { await db.delete('questions', id); },
    async overrides() { return Object.fromEntries((await db.getAll('overrides')).map((o) => [o.id, o.status])); },
    async setOverride(id, status) { await (status === null ? db.delete('overrides', id) : db.put('overrides', { id, status })); },
    async usage() { return Object.fromEntries((await db.getAll('usage')).map((u) => [u.id, u.at])); },
    async putUsage(u) {
      const tx = db.transaction('usage', 'readwrite');
      for (const [id, at] of Object.entries(u)) await tx.store.put({ id, at });
      await tx.done;
    },
    async history() { return (await db.getAll('history')).sort((a, b) => b.finishedAt - a.finishedAt); },
    async putHistory(list) {
      const tx = db.transaction('history', 'readwrite');
      for (const h of list) await tx.store.put(h);
      await tx.done;
    },
    async clear(kinds) {
      if (!kinds.length) return;
      const tx = db.transaction([...kinds], 'readwrite');
      for (const k of kinds) await tx.objectStore(k).clear();
      await tx.done;
    },
  };
}

/** Ersatz, wenn der Browser keinen Speicher bereitstellt. Lebt nur bis zum Schließen des Tabs. */
export function memoryPersistence(): Persistence {
  let session: Session | null = null;
  const m = { questions: new Map<string, Question>(), overrides: new Map<string, QuestionStatus>(), usage: new Map<string, number>(), history: new Map<string, HistoryEntry>() };
  return {
    durable: false,
    async loadSession() { return { session, damaged: false }; },
    async saveSession(s) {
      session = s;
      usedQuestionIds(s).forEach((id) => m.usage.set(id, s.createdAt));
      const h = historyOf(s);
      if (h) m.history.set(h.id, h);
    },
    async clearSession() { session = null; },
    async questions() { return [...m.questions.values()]; },
    async putQuestions(l) { l.forEach((q) => m.questions.set(q.id, q)); },
    async deleteQuestion(id) { m.questions.delete(id); },
    async overrides() { return Object.fromEntries(m.overrides); },
    async setOverride(id, s) { if (s === null) m.overrides.delete(id); else m.overrides.set(id, s); },
    async usage() { return Object.fromEntries(m.usage); },
    async putUsage(u) { Object.entries(u).forEach(([k, v]) => m.usage.set(k, v)); },
    async history() { return [...m.history.values()].sort((a, b) => b.finishedAt - a.finishedAt); },
    async putHistory(l) { l.forEach((h) => m.history.set(h.id, h)); },
    async clear(kinds) { for (const k of kinds) if (k === 'session') session = null; else m[k].clear(); },
  };
}
