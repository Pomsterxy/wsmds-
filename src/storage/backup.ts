import { isValidSession, type Session } from '../game/engine';
import type { Question, QuestionStatus } from '../questions/types';
import { isQuestion } from '../questions/validate';
import type { HistoryEntry, Persistence } from './persistence';
import { cleanSettings, type Settings } from './settings';

export interface Backup {
  format: 'finale-sicherung';
  version: 1;
  exportedAt: string;
  settings: Settings;
  questions: Question[];
  overrides: Record<string, QuestionStatus>;
  usage: Record<string, number>;
  history: HistoryEntry[];
  session: Session | null;
}

export async function createBackup(db: Persistence, settings: Settings): Promise<Backup> {
  const [questions, overrides, usage, history, active] = await Promise.all([db.questions(), db.overrides(), db.usage(), db.history(), db.loadSession()]);
  return { format: 'finale-sicherung', version: 1, exportedAt: new Date().toISOString(), settings, questions, overrides, usage, history, session: active.session };
}

const record = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
function isHistory(x: unknown): x is HistoryEntry {
  if (!record(x) || typeof x.id !== 'string' || !Number.isFinite(x.finishedAt) || !record(x.players) || !record(x.scores)) return false;
  const h = x as unknown as HistoryEntry;
  return (['p1', 'p2'] as const).every((id) => typeof h.players[id]?.name === 'string' && typeof h.players[id].avatar === 'string' && /^#[0-9a-f]{6}$/i.test(h.players[id].color) && ['champion', 'challenger'].includes(h.players[id].role) && Number.isFinite(h.scores[id]))
    && (h.winner === null || h.winner === 'p1' || h.winner === 'p2') && ['points', 'coins', 'tiebreak', 'draw', 'aborted'].includes(h.reason) && Number.isFinite(h.rounds);
}

/** Prüft die ganze Datei, bevor etwas geschrieben wird. Wirft bei unpassenden Dateien. */
export function readBackup(text: string): Backup {
  let x: unknown;
  try { x = JSON.parse(text); } catch { throw new Error('Die Datei enthält kein gültiges JSON.'); }
  if (!record(x) || x.format !== 'finale-sicherung') throw new Error('Das ist keine Sicherung dieser App.');
  if (x.version !== 1) throw new Error('Diese Sicherung stammt aus einer anderen App-Version und kann nicht gelesen werden.');
  if (!Array.isArray(x.questions) || !x.questions.every(isQuestion)) throw new Error('Die Sicherung enthält beschädigte Fragen.');
  if (!Array.isArray(x.history) || !x.history.every(isHistory)) throw new Error('Die Sicherung enthält einen beschädigten Spielverlauf.');
  if (!record(x.overrides) || !Object.values(x.overrides).every((v) => ['draft', 'verified', 'disabled'].includes(v as string))) throw new Error('Die Sicherung enthält beschädigte Statusangaben.');
  if (!record(x.usage) || !Object.values(x.usage).every(Number.isFinite)) throw new Error('Die Sicherung enthält beschädigte Nutzungsdaten.');
  // Laufende Partien nach dem früheren Regelwerk lassen sich nicht fortsetzen. Der Rest der Sicherung bleibt nutzbar.
  if (record(x.session) && x.session.schema === 1) x.session = null;
  if (x.session !== null && !isValidSession(x.session, isQuestion)) throw new Error('Die gesicherte Partie ist beschädigt oder ihr Punktestand passt nicht zu den Runden.');
  // KI-Entwürfe bleiben auch dann Entwürfe, wenn die Datei verändert wurde und keine Prüfung vermerkt ist.
  const questions = x.questions.map((q) => (q.sourceType === 'ai-draft' && !q.verifiedAt && q.status === 'verified' ? { ...q, status: 'draft' as const } : q));
  return { ...(x as unknown as Backup), questions, settings: cleanSettings(x.settings) };
}

/** Ergänzt vorhandene Daten. Gleiche IDs bleiben unverändert, die Partie nur auf Wunsch ersetzt. */
export async function restoreBackup(db: Persistence, b: Backup, opts: { replaceSession: boolean }): Promise<{ questions: number; history: number }> {
  const haveQ = new Set((await db.questions()).map((q) => q.id));
  const haveH = new Set((await db.history()).map((h) => h.id));
  const haveO = await db.overrides();
  const q = b.questions.filter((x) => !haveQ.has(x.id));
  const h = b.history.filter((x) => !haveH.has(x.id));
  await db.putQuestions(q);
  await db.putHistory(h);
  await db.putUsage({ ...b.usage, ...(await db.usage()) });
  for (const [id, s] of Object.entries(b.overrides)) if (!(id in haveO)) await db.setOverride(id, s);
  if (b.session && opts.replaceSession) { await db.clearSession(); await db.saveSession(b.session); }
  return { questions: q.length, history: h.length };
}
