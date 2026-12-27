import type { Question } from '../questions/types';
import { createRng, shuffle } from '../utils/rng';
import type { Ruleset } from './rules';

export interface QuestionPlan {
  regular: Question[];
  reserve: Question[];
  estimates: Question[];
  /** Anzahl der Fragen, die trotz früherer Verwendung wieder eingeplant wurden. */
  reused: number;
}
export interface PoolStatus {
  regular: number;
  estimates: number;
  freshRegular: number;
  freshEstimates: number;
  enough: boolean;
  needsReuse: boolean;
}

const RESERVE = 4;
const ESTIMATES = 5;
export const isPlayable = (q: Question) => q.status === 'verified';

/** `usage` enthält je Frage-ID den Zeitpunkt der letzten Verwendung. */
export function poolStatus(pool: readonly Question[], usage: Record<string, number>, rules: Ruleset): PoolStatus {
  const ok = pool.filter(isPlayable);
  const regular = ok.filter((q) => q.type !== 'estimate');
  const estimates = ok.filter((q) => q.type === 'estimate');
  const fresh = (list: Question[]) => list.filter((q) => !usage[q.id]).length;
  const s = { regular: regular.length, estimates: estimates.length, freshRegular: fresh(regular), freshEstimates: fresh(estimates) };
  return {
    ...s,
    enough: s.regular >= rules.regularRounds && s.estimates >= 1,
    needsReuse: s.freshRegular < rules.regularRounds || s.freshEstimates < 1,
  };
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

export function buildPlan(pool: readonly Question[], seed: string, usage: Record<string, number>, rules: Ruleset): QuestionPlan {
  if (!poolStatus(pool, usage, rules).enough) throw new Error('Zu wenige spielbare Fragen.');
  const rng = createRng(`${seed}:plan`);
  const ok = pool.filter(isPlayable);
  const snapshot = (q: Question): Question => {
    const copy = structuredClone(q);
    if (copy.options) copy.options = shuffle(copy.options, rng);
    return copy;
  };
  const regular = pickBalanced(order(ok.filter((q) => q.type !== 'estimate'), usage, rng), rules.regularRounds + RESERVE, usage);
  const estimates = order(ok.filter((q) => q.type === 'estimate'), usage, rng).slice(0, ESTIMATES);
  const main = regular.slice(0, rules.regularRounds);
  return {
    regular: main.map(snapshot),
    reserve: regular.slice(rules.regularRounds).map(snapshot),
    estimates: estimates.map(snapshot),
    reused: main.filter((q) => usage[q.id]).length,
  };
}

/** Weitere Schätzfrage, die in dieser Partie noch nicht vorkam. */
export function nextEstimate(pool: readonly Question[], usedIds: ReadonlySet<string>, usage: Record<string, number>): Question | null {
  const left = pool.filter((q) => isPlayable(q) && q.type === 'estimate' && !usedIds.has(q.id));
  left.sort((a, b) => (usage[a.id] ?? 0) - (usage[b.id] ?? 0));
  return left[0] ? structuredClone(left[0]) : null;
}
