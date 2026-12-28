import type { Question } from '../questions/types';
import { createRng, shuffle } from '../utils/rng';

export interface QuestionPlan {
  questions: Question[];
  /** Anzahl der ersten Fragen, die trotz früherer Verwendung wieder eingeplant wurden. */
  reused: number;
}
export interface PoolStatus { playable: number; fresh: number; enough: boolean; needsReuse: boolean }

/** So viele Fragen müssen für den Start da sein. Höchstens neun Runden bringen Punkte, dazu kommen Runden ohne Punkt. */
export const MIN_QUESTIONS = 12;
const PLAN_SIZE = 30;
/** Schätzfragen passen nicht: Im Finale zählt nur richtig oder falsch. */
export const isPlayable = (q: Question) => q.status === 'verified' && q.type !== 'estimate';

/** `usage` enthält je Frage-ID den Zeitpunkt der letzten Verwendung. */
export function poolStatus(pool: readonly Question[], usage: Record<string, number>): PoolStatus {
  const ok = pool.filter(isPlayable);
  const fresh = ok.filter((q) => !usage[q.id]).length;
  return { playable: ok.length, fresh, enough: ok.length >= MIN_QUESTIONS, needsReuse: fresh < MIN_QUESTIONS };
}

/** Unverbrauchte Fragen zuerst (gemischt), danach die am längsten nicht gespielten. */
function order(list: Question[], usage: Record<string, number>, rng: () => number): Question[] {
  const mixed = shuffle(list, rng);
  return [...mixed.filter((q) => !usage[q.id]), ...mixed.filter((q) => usage[q.id]).sort((a, b) => usage[a.id]! - usage[b.id]!)];
}

/** Wählt bevorzugt Kategorien, die in dieser Partie noch selten vorkamen. */
function pickBalanced(ordered: Question[], count: number, usage: Record<string, number>): Question[] {
  const rest = [...ordered];
  const seen = new Map<string, number>();
  const out: Question[] = [];
  while (out.length < count && rest.length) {
    const fresh = rest.filter((q) => !usage[q.id]);
    const base = fresh.length ? fresh : rest.slice(0, 1);
    const min = Math.min(...base.map((q) => seen.get(q.category) ?? 0));
    const next = base.find((q) => (seen.get(q.category) ?? 0) === min)!;
    rest.splice(rest.indexOf(next), 1);
    seen.set(next.category, (seen.get(next.category) ?? 0) + 1);
    out.push(next);
  }
  return out;
}

export function buildPlan(pool: readonly Question[], seed: string, usage: Record<string, number>): QuestionPlan {
  if (!poolStatus(pool, usage).enough) throw new Error('Zu wenige spielbare Fragen.');
  const rng = createRng(`${seed}:plan`);
  const snapshot = (q: Question): Question => {
    const copy = structuredClone(q);
    if (copy.options) copy.options = shuffle(copy.options, rng);
    return copy;
  };
  const picked = pickBalanced(order(pool.filter(isPlayable), usage, rng), PLAN_SIZE, usage);
  return { questions: picked.map(snapshot), reused: picked.slice(0, MIN_QUESTIONS).filter((q) => usage[q.id]).length };
}

/** Weitere Frage, die in dieser Partie noch nicht vorkam. */
export function nextQuestion(pool: readonly Question[], usedIds: ReadonlySet<string>, usage: Record<string, number>): Question | null {
  const left = pool.filter((q) => isPlayable(q) && !usedIds.has(q.id));
  left.sort((a, b) => (usage[a.id] ?? 0) - (usage[b.id] ?? 0));
  return left[0] ? structuredClone(left[0]) : null;
}
