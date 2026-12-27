import type { Question } from '../questions/types';
import { evaluateAnswer, parseEstimate, type Evaluation } from './evaluate';
import type { Ruleset } from './rules';
import type { QuestionPlan } from './selection';

/*
 * Reine Regel-Engine ohne UI, Zeit- oder Zufallszugriff. Jede Änderung läuft über
 * applyAction(session, action, now). Punktestände werden immer aus den verbuchten
 * Runden berechnet und nie direkt gesetzt.
 */
export type PlayerId = 'p1' | 'p2';
export const PLAYER_IDS: readonly PlayerId[] = ['p1', 'p2'];
export const other = (id: PlayerId): PlayerId => (id === 'p1' ? 'p2' : 'p1');
export type Role = 'champion' | 'challenger';
export interface Player {
  id: PlayerId;
  name: string;
  avatar: string;
  color: string;
  role: Role;
}

export type Phase =
  | 'INTRO' | 'ROUND_PREPARE' | 'STRATEGY_WINDOW' | 'QUESTION_PRESENT' | 'THINKING' | 'ANSWERS_LOCKED' | 'CAPTURE'
  | 'EVALUATE' | 'CONFIRM' | 'QUESTION_REPLACEMENT' | 'REVEAL' | 'ROUND_SUMMARY' | 'TIEBREAK' | 'TIEBREAK_EXHAUSTED' | 'FINISH' | 'ABORTED';

type PerPlayer<T> = Record<PlayerId, T>;
export type Ready = 'noted' | 'none' | null;

export interface Round {
  key: string;
  number: number;
  kind: 'regular' | 'tiebreak';
  question: Question;
  risk: boolean;
  ready: PerPlayer<Ready>;
  /** Restliche Bedenkzeit in ms, null = ohne Zeitlimit. */
  remainingMs: number | null;
  mode: 'capture' | 'quick' | null;
  answers: PerPlayer<string | null>;
  evaluations: PerPlayer<Evaluation> | null;
  /** Bestätigte Wertung; bei Stichfragen gilt true für die nähere Schätzung. */
  results: PerPlayer<boolean | null>;
}
export interface CommittedRound {
  key: string;
  number: number;
  kind: 'regular' | 'tiebreak';
  question: Question;
  risk: boolean;
  answers: PerPlayer<string | null>;
  results: PerPlayer<boolean>;
  corrected: boolean;
}
export interface GameEvent {
  id: string;
  at: number;
  type: 'start' | 'roundStart' | 'risk' | 'lock' | 'evaluated' | 'confirmed' | 'commit' | 'correction' | 'replacement' | 'tiebreak' | 'finish' | 'abort';
  round?: number;
  data?: Record<string, string | number | boolean | null>;
}
export interface Session {
  schema: 1;
  id: string;
  rev: number;
  seed: string;
  createdAt: number;
  updatedAt: number;
  rules: Ruleset;
  thinkingSeconds: number | null;
  players: PerPlayer<Player>;
  phase: Phase;
  paused: null | 'user' | 'resume';
  plan: QuestionPlan;
  nextRegular: number;
  nextReserve: number;
  nextEstimate: number;
  round: Round | null;
  committed: CommittedRound[];
  scores: PerPlayer<number>;
  outcome: null | { winner: PlayerId | null; reason: 'points' | 'tiebreak' | 'draw' | 'aborted' };
  events: GameEvent[];
}

export type Action =
  | { type: 'BEGIN' }
  | { type: 'ROUND_READY' }
  | { type: 'STRATEGY'; risk: boolean }
  | { type: 'QUESTION_READ' }
  | { type: 'MARK_READY'; player: PlayerId; value: 'noted' | 'none' }
  | { type: 'SYNC_TIMER'; remainingMs: number }
  | { type: 'EXTEND_TIME'; ms: number }
  | { type: 'TIME_UP_LOCK' }
  | { type: 'CHOOSE_MODE'; mode: 'capture' | 'quick' }
  | { type: 'SUBMIT_ANSWERS'; answers: PerPlayer<string | null> }
  | { type: 'EVALUATION_SHOWN' }
  | { type: 'EDIT_ANSWERS' }
  | { type: 'CONFIRM_RESULTS'; results: PerPlayer<boolean> }
  | { type: 'DISPUTE' }
  | { type: 'REQUEST_REPLACEMENT' }
  | { type: 'CANCEL_REPLACEMENT' }
  | { type: 'REPLACE_QUESTION'; agreed: PerPlayer<boolean> }
  | { type: 'COMMIT_ROUND' }
  | { type: 'CORRECT_LAST'; agreed: PerPlayer<boolean>; results?: PerPlayer<boolean>; answers?: PerPlayer<string> }
  | { type: 'CONTINUE' }
  | { type: 'SUPPLY_ESTIMATE'; question: Question }
  | { type: 'ACCEPT_DRAW' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'ABORT' };

/** Erlaubte Aktionen je Zustand. Alles andere wird abgewiesen. */
export const ALLOWED: Record<Phase, readonly Action['type'][]> = {
  INTRO: ['BEGIN'],
  ROUND_PREPARE: ['ROUND_READY'],
  STRATEGY_WINDOW: ['STRATEGY'],
  QUESTION_PRESENT: ['QUESTION_READ'],
  THINKING: ['MARK_READY', 'SYNC_TIMER', 'EXTEND_TIME', 'TIME_UP_LOCK'],
  ANSWERS_LOCKED: ['CHOOSE_MODE'],
  CAPTURE: ['SUBMIT_ANSWERS'],
  EVALUATE: ['EVALUATION_SHOWN'],
  CONFIRM: ['CONFIRM_RESULTS', 'EDIT_ANSWERS', 'REQUEST_REPLACEMENT'],
  QUESTION_REPLACEMENT: ['REPLACE_QUESTION', 'CANCEL_REPLACEMENT'],
  REVEAL: ['COMMIT_ROUND', 'DISPUTE', 'EDIT_ANSWERS'],
  ROUND_SUMMARY: ['CONTINUE', 'CORRECT_LAST'],
  TIEBREAK: ['CONTINUE'],
  TIEBREAK_EXHAUSTED: ['SUPPLY_ESTIMATE', 'ACCEPT_DRAW'],
  FINISH: [],
  ABORTED: [],
};
const isOver = (p: Phase) => p === 'FINISH' || p === 'ABORTED';

export function validateAction(s: Session, a: Action): string | null {
  if (isOver(s.phase)) return 'Die Partie ist beendet.';
  if (a.type === 'ABORT') return null;
  if (a.type === 'PAUSE') return s.paused ? 'Schon pausiert.' : null;
  if (a.type === 'RESUME') return s.paused ? null : 'Nicht pausiert.';
  if (s.paused && a.type !== 'SYNC_TIMER') return 'Die Partie ist pausiert.';
  if (!ALLOWED[s.phase].includes(a.type)) return `${a.type} ist in ${s.phase} nicht erlaubt.`;
  const r = s.round;
  switch (a.type) {
    case 'STRATEGY':
      return a.risk && riskLeft(s) < 1 ? 'Keine Risiko-Aktion mehr übrig.' : null;
    case 'EXTEND_TIME': case 'TIME_UP_LOCK': case 'SYNC_TIMER':
      if (r?.remainingMs == null) return 'Kein Zeitlimit aktiv.';
      return a.type === 'TIME_UP_LOCK' && r.remainingMs > 0 ? 'Die Zeit läuft noch.' : null;
    case 'CHOOSE_MODE':
      return a.mode === 'quick' && r?.kind === 'tiebreak' ? 'Schätzungen müssen eingetragen werden.' : null;
    case 'EDIT_ANSWERS':
      return r?.mode === 'quick' ? 'In der Schnellwertung gibt es keine Eingaben.' : null;
    case 'DISPUTE':
      return r?.kind === 'tiebreak' ? 'Bei Schätzfragen werden die Eingaben geändert.' : null;
    case 'REPLACE_QUESTION':
      if (!a.agreed.p1 || !a.agreed.p2) return 'Beide müssen zustimmen.';
      return canReplace(s) ? null : 'Keine Ersatzfrage verfügbar.';
    case 'REQUEST_REPLACEMENT':
      return canReplace(s) ? null : 'Keine Ersatzfrage verfügbar.';
    case 'COMMIT_ROUND':
      if (!r) return 'Keine Runde aktiv.';
      if (s.committed.some((c) => c.key === r.key)) return 'Diese Runde ist schon verbucht.';
      return r.results.p1 === null || r.results.p2 === null ? 'Es fehlen bestätigte Wertungen.' : null;
    case 'CORRECT_LAST': {
      if (!a.agreed.p1 || !a.agreed.p2) return 'Beide müssen zustimmen.';
      const last = s.committed.at(-1);
      if (!last) return 'Noch keine Runde verbucht.';
      return last.kind === 'tiebreak' ? (a.answers ? null : 'Es fehlen die Schätzungen.') : a.results ? null : 'Es fehlen die Wertungen.';
    }
    case 'SUPPLY_ESTIMATE':
      if (a.question.type !== 'estimate' || a.question.status !== 'verified') return 'Nur geprüfte Schätzfragen sind erlaubt.';
      return usedQuestionIds(s).has(a.question.id) ? 'Diese Frage kam schon vor.' : null;
    default:
      return null;
  }
}

export function initSession(input: {
  id: string; seed: string; now: number; rules: Ruleset; players: PerPlayer<Player>; plan: QuestionPlan; thinkingSeconds: number | null;
}): Session {
  const { p1, p2 } = input.players;
  if (p1.role === p2.role) throw new Error('Die Rollen müssen verschieden sein.');
  const rules = structuredClone(input.rules);
  const s: Session = {
    schema: 1, id: input.id, rev: 0, seed: input.seed, createdAt: input.now, updatedAt: input.now, rules,
    thinkingSeconds: input.thinkingSeconds, players: structuredClone(input.players), phase: 'INTRO', paused: null,
    plan: structuredClone(input.plan), nextRegular: 0, nextReserve: 0, nextEstimate: 0, round: null, committed: [],
    scores: { p1: 0, p2: 0 }, outcome: null, events: [],
  };
  s.scores = computeScores(rules, s.players, []);
  log(s, 'start', input.now, { rules: rules.id, version: rules.version });
  return s;
}

export function playerWithRole(s: Pick<Session, 'players'>, role: Role): PlayerId {
  return s.players.p1.role === role ? 'p1' : 'p2';
}
export function computeRoundDelta(rules: Ruleset, role: Role, correct: boolean, risk: boolean): number {
  if (role === 'challenger' && risk) return correct ? rules.riskPointsCorrect : rules.riskPointsWrong;
  return correct ? rules.pointsCorrect : 0;
}
/** Punktestand aus den verbuchten Runden, inklusive Untergrenze je Runde. */
export function computeScores(rules: Ruleset, players: PerPlayer<Player>, rounds: readonly CommittedRound[]): PerPlayer<number> {
  const start = (id: PlayerId) => (players[id].role === 'champion' ? rules.championStart : rules.challengerStart);
  const out = { p1: start('p1'), p2: start('p2') };
  for (const r of rounds) {
    if (r.kind !== 'regular') continue;
    for (const id of PLAYER_IDS) out[id] = Math.max(rules.minimumScore, out[id] + computeRoundDelta(rules, players[id].role, r.results[id], r.risk));
  }
  return out;
}
/** Tatsächliche Punktänderung der letzten verbuchten Runde. */
export function lastDelta(s: Session): PerPlayer<number> {
  const before = computeScores(s.rules, s.players, s.committed.slice(0, -1));
  return { p1: s.scores.p1 - before.p1, p2: s.scores.p2 - before.p2 };
}
export function riskLeft(s: Session): number {
  const used = s.committed.filter((r) => r.risk).length;
  const current = s.round && s.round.risk && !s.committed.some((c) => c.key === s.round!.key) ? 1 : 0;
  return s.rules.riskUses - used - current;
}
export function usedQuestionIds(s: Session): Set<string> {
  const ids = new Set(s.committed.map((r) => r.question.id));
  s.plan.regular.slice(0, s.nextRegular).forEach((q) => ids.add(q.id));
  s.plan.reserve.slice(0, s.nextReserve).forEach((q) => ids.add(q.id));
  s.plan.estimates.slice(0, s.nextEstimate).forEach((q) => ids.add(q.id));
  return ids;
}
export function canReplace(s: Session): boolean {
  if (!s.round) return false;
  return s.round.kind === 'regular' ? s.nextReserve < s.plan.reserve.length : s.nextEstimate < s.plan.estimates.length;
}
/** Vergleicht zwei Schätzungen. null = keine Entscheidung. */
export function compareEstimates(q: Question, answers: PerPlayer<string | null>): { winner: PlayerId | null; deviation: PerPlayer<number | null> } {
  const dev = (a: string | null) => {
    const v = a === null ? null : parseEstimate(q, a);
    return v === null ? null : Number(Math.abs(v - Number(q.correctAnswer)).toPrecision(12));
  };
  const deviation = { p1: dev(answers.p1), p2: dev(answers.p2) };
  const a = deviation.p1 ?? Infinity, b = deviation.p2 ?? Infinity;
  return { winner: a === b ? null : a < b ? 'p1' : 'p2', deviation };
}
export function determineOutcome(s: Session): Session['outcome'] {
  const last = s.committed.at(-1);
  if (last?.kind === 'tiebreak') {
    const w = PLAYER_IDS.find((id) => last.results[id]);
    return w ? { winner: w, reason: 'tiebreak' } : null;
  }
  if (s.committed.filter((r) => r.kind === 'regular').length < s.rules.regularRounds) return null;
  if (s.scores.p1 === s.scores.p2) return null;
  return { winner: s.scores.p1 > s.scores.p2 ? 'p1' : 'p2', reason: 'points' };
}

function log(s: Session, type: GameEvent['type'], at: number, data?: GameEvent['data']) {
  s.events.push({ id: `${s.id}:${s.rev}:${s.events.length}`, at, type, ...(s.round ? { round: s.round.number } : {}), ...(data ? { data } : {}) });
}
function newRound(s: Session, kind: Round['kind'], question: Question, now: number, number: number) {
  s.round = {
    key: `${kind}-${number}-${question.id}`, number, kind, question, risk: false, ready: { p1: null, p2: null },
    remainingMs: s.thinkingSeconds === null ? null : s.thinkingSeconds * 1000, mode: null, answers: { p1: null, p2: null },
    evaluations: null, results: { p1: null, p2: null },
  };
  s.phase = 'ROUND_PREPARE';
  log(s, 'roundStart', now, { question: question.id, kind });
}
function lock(s: Session, now: number) {
  s.phase = 'ANSWERS_LOCKED';
  log(s, 'lock', now, { p1: s.round!.ready.p1, p2: s.round!.ready.p2 });
}
function evaluate(s: Session, now: number) {
  const r = s.round!;
  const none = (id: PlayerId) => r.ready[id] === 'none';
  if (r.mode === 'quick') {
    const ev = (id: PlayerId): Evaluation => none(id) ? { verdict: 'none', reason: 'Keine Antwort abgegeben.' } : { verdict: 'unsure', reason: 'Vergleicht den Zettel mit der Lösung.' };
    r.evaluations = { p1: ev('p1'), p2: ev('p2') };
  } else {
    r.evaluations = { p1: evaluateAnswer(r.question, r.answers.p1), p2: evaluateAnswer(r.question, r.answers.p2) };
  }
  if (r.kind === 'tiebreak') {
    const { winner } = compareEstimates(r.question, r.answers);
    r.results = { p1: winner === 'p1', p2: winner === 'p2' };
  } else {
    const res = (id: PlayerId) => { const v = r.evaluations![id].verdict; return v === 'unsure' ? null : v === 'correct'; };
    r.results = { p1: res('p1'), p2: res('p2') };
  }
  s.phase = 'EVALUATE';
  log(s, 'evaluated', now, { p1: r.evaluations.p1.verdict, p2: r.evaluations.p2.verdict, mode: r.mode });
}
function finish(s: Session, now: number, outcome: NonNullable<Session['outcome']>) {
  s.outcome = outcome;
  s.phase = outcome.reason === 'aborted' ? 'ABORTED' : 'FINISH';
  s.paused = null;
  log(s, outcome.reason === 'aborted' ? 'abort' : 'finish', now, { winner: outcome.winner, p1: s.scores.p1, p2: s.scores.p2 });
}
function startEstimate(s: Session, now: number) {
  const q = s.plan.estimates[s.nextEstimate];
  if (!q) { s.phase = 'TIEBREAK_EXHAUSTED'; return; }
  s.nextEstimate += 1;
  newRound(s, 'tiebreak', q, now, s.committed.length + 1);
}

/** Liefert den neuen Zustand oder dieselbe Referenz, wenn die Aktion unzulässig ist. */
export function applyAction(session: Session, action: Action, now: number): Session {
  if (validateAction(session, action) !== null) return session;
  const s = structuredClone(session);
  s.rev += 1;
  s.updatedAt = now;
  const r = s.round;
  switch (action.type) {
    case 'BEGIN':
      newRound(s, 'regular', s.plan.regular[0]!, now, 1);
      s.nextRegular = 1;
      break;
    case 'ROUND_READY':
      s.phase = r!.kind === 'regular' && riskLeft(s) > 0 ? 'STRATEGY_WINDOW' : 'QUESTION_PRESENT';
      break;
    case 'STRATEGY':
      r!.risk = action.risk;
      if (action.risk) log(s, 'risk', now, { left: riskLeft(s) });
      s.phase = 'QUESTION_PRESENT';
      break;
    case 'QUESTION_READ': s.phase = 'THINKING'; break;
    case 'MARK_READY':
      r!.ready[action.player] = action.value;
      if (r!.ready.p1 && r!.ready.p2) lock(s, now);
      break;
    case 'SYNC_TIMER': r!.remainingMs = Math.max(0, Math.min(r!.remainingMs!, Math.round(action.remainingMs))); break;
    case 'EXTEND_TIME': r!.remainingMs = r!.remainingMs! + action.ms; break;
    case 'TIME_UP_LOCK':
      for (const id of PLAYER_IDS) r!.ready[id] ??= 'none';
      lock(s, now);
      break;
    case 'CHOOSE_MODE':
      r!.mode = action.mode;
      if (action.mode === 'quick' || (r!.ready.p1 === 'none' && r!.ready.p2 === 'none')) evaluate(s, now);
      else s.phase = 'CAPTURE';
      break;
    case 'SUBMIT_ANSWERS':
      for (const id of PLAYER_IDS) r!.answers[id] = r!.ready[id] === 'none' ? null : (action.answers[id] ?? '').trim().slice(0, 200) || null;
      evaluate(s, now);
      break;
    case 'EVALUATION_SHOWN': s.phase = r!.results.p1 === null || r!.results.p2 === null ? 'CONFIRM' : 'REVEAL'; break;
    case 'EDIT_ANSWERS':
      s.phase = 'CAPTURE';
      r!.evaluations = null;
      r!.results = { p1: null, p2: null };
      break;
    case 'CONFIRM_RESULTS':
      r!.results = { ...action.results };
      s.phase = 'REVEAL';
      log(s, 'confirmed', now, { p1: action.results.p1, p2: action.results.p2 });
      break;
    case 'DISPUTE': s.phase = 'CONFIRM'; break;
    case 'REQUEST_REPLACEMENT': s.phase = 'QUESTION_REPLACEMENT'; break;
    case 'CANCEL_REPLACEMENT': s.phase = 'CONFIRM'; break;
    case 'REPLACE_QUESTION': {
      const { number, kind, question } = r!;
      log(s, 'replacement', now, { question: question.id });
      s.round = null;
      if (kind === 'regular') newRound(s, kind, s.plan.reserve[s.nextReserve++]!, now, number);
      else newRound(s, kind, s.plan.estimates[s.nextEstimate++]!, now, number);
      break;
    }
    case 'COMMIT_ROUND':
      s.committed.push({
        key: r!.key, number: r!.number, kind: r!.kind, question: r!.question, risk: r!.risk, answers: { ...r!.answers },
        results: { p1: r!.results.p1!, p2: r!.results.p2! }, corrected: false,
      });
      s.scores = computeScores(s.rules, s.players, s.committed);
      s.phase = 'ROUND_SUMMARY';
      log(s, 'commit', now, { p1: s.scores.p1, p2: s.scores.p2 });
      break;
    case 'CORRECT_LAST': {
      const last = s.committed.at(-1)!;
      const before = { ...last.results };
      if (last.kind === 'tiebreak') {
        last.answers = { ...action.answers! };
        const { winner } = compareEstimates(last.question, last.answers);
        last.results = { p1: winner === 'p1', p2: winner === 'p2' };
      } else last.results = { ...action.results! };
      last.corrected = true;
      s.scores = computeScores(s.rules, s.players, s.committed);
      log(s, 'correction', now, { p1Before: before.p1, p2Before: before.p2, p1: last.results.p1, p2: last.results.p2, scoreP1: s.scores.p1, scoreP2: s.scores.p2 });
      break;
    }
    case 'CONTINUE': {
      if (s.phase === 'TIEBREAK') { startEstimate(s, now); break; }
      const outcome = determineOutcome(s);
      if (outcome) finish(s, now, outcome);
      else if (s.nextRegular < s.rules.regularRounds) {
        const q = s.plan.regular[s.nextRegular]!;
        s.nextRegular += 1;
        newRound(s, 'regular', q, now, s.committed.length + 1);
      } else if (s.committed.at(-1)?.kind === 'regular') {
        s.phase = 'TIEBREAK';
        log(s, 'tiebreak', now, { score: s.scores.p1 });
      } else startEstimate(s, now);
      break;
    }
    case 'SUPPLY_ESTIMATE':
      s.plan.estimates.push(structuredClone(action.question));
      startEstimate(s, now);
      break;
    case 'ACCEPT_DRAW': finish(s, now, { winner: null, reason: 'draw' }); break;
    case 'PAUSE': s.paused = 'user'; break;
    case 'RESUME': s.paused = null; break;
    case 'ABORT': finish(s, now, { winner: null, reason: 'aborted' }); break;
  }
  return s;
}

/** Bereitet eine geladene Partie auf: Sie startet immer angehalten, damit keine Zeit verloren geht. */
export function safeResume(session: Session): Session {
  if (isOver(session.phase)) return session;
  return { ...session, paused: 'resume' };
}

const PHASES = Object.keys(ALLOWED) as Phase[];
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** Strukturprüfung für geladene oder importierte Partien. Der Punktestand muss zu den Runden passen. */
export function isValidSession(x: unknown, isQuestion: (q: unknown) => boolean): x is Session {
  try {
    if (!obj(x) || x.schema !== 1 || typeof x.id !== 'string' || typeof x.rev !== 'number' || !PHASES.includes(x.phase as Phase)) return false;
    const s = x as unknown as Session;
    const numbers = ['regularRounds', 'championStart', 'challengerStart', 'pointsCorrect', 'riskUses', 'riskPointsCorrect', 'riskPointsWrong', 'minimumScore'] as const;
    if (!numbers.every((k) => Number.isFinite(s.rules[k]))) return false;
    if (!PLAYER_IDS.every((id) => s.players[id].id === id && typeof s.players[id].name === 'string' && typeof s.players[id].avatar === 'string' && /^#[0-9a-f]{6}$/i.test(s.players[id].color))) return false;
    if (new Set(PLAYER_IDS.map((id) => s.players[id].role)).size !== 2 || !PLAYER_IDS.every((id) => ['champion', 'challenger'].includes(s.players[id].role))) return false;
    const plan = [...s.plan.regular, ...s.plan.reserve, ...s.plan.estimates];
    if (s.plan.regular.length < s.rules.regularRounds || !plan.every(isQuestion)) return false;
    if (![s.nextRegular, s.nextReserve, s.nextEstimate].every((n) => Number.isInteger(n) && n >= 0) || !Array.isArray(s.events)) return false;
    const bools = (r: Record<string, unknown>) => typeof r.p1 === 'boolean' && typeof r.p2 === 'boolean';
    if (!s.committed.every((r) => isQuestion(r.question) && bools(r.results) && typeof r.risk === 'boolean' && obj(r.answers))) return false;
    if (s.round !== null && !(isQuestion(s.round.question) && obj(s.round.ready) && obj(s.round.answers) && obj(s.round.results))) return false;
    if (s.round === null && !['INTRO', 'ABORTED'].includes(s.phase)) return false;
    if (['CONFIRM', 'REVEAL', 'EVALUATE', 'QUESTION_REPLACEMENT'].includes(s.phase) && !obj(s.round?.evaluations)) return false;
    if (s.phase === 'FINISH' && !s.outcome) return false;
    const scores = computeScores(s.rules, s.players, s.committed);
    return scores.p1 === s.scores.p1 && scores.p2 === s.scores.p2;
  } catch {
    return false;
  }
}
