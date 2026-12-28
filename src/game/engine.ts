import type { Question } from '../questions/types';
import { evaluateAnswer, type Evaluation } from './evaluate';
import type { Ruleset } from './rules';
import { isPlayable, type QuestionPlan } from './selection';

/*
 * Reine Regel-Engine ohne UI, Zeit- oder Zufallszugriff. Jede Änderung läuft über
 * applyAction(session, action, now). Punktestände werden immer aus den verbuchten
 * Runden berechnet und nie direkt gesetzt.
 */
export type PlayerId = 'p1' | 'p2';
export const PLAYER_IDS: readonly PlayerId[] = ['p1', 'p2'];
export const other = (id: PlayerId): PlayerId => (id === 'p1' ? 'p2' : 'p1');
/** champion ist der Showmaster, challenger der Herausforderer. */
export type Role = 'champion' | 'challenger';
export interface Player {
  id: PlayerId;
  name: string;
  avatar: string;
  color: string;
  role: Role;
}

export type Phase =
  | 'INTRO' | 'ROUND_PREPARE' | 'QUESTION_PRESENT' | 'THINKING' | 'ANSWERS_LOCKED' | 'CAPTURE' | 'EVALUATE' | 'CONFIRM' | 'QUESTION_REPLACEMENT'
  | 'REVEAL' | 'DOUBT' | 'ROUND_SUMMARY' | 'QUESTIONS_EXHAUSTED' | 'FINISH' | 'ABORTED';

type PerPlayer<T> = Record<PlayerId, T>;

export interface Round {
  key: string;
  number: number;
  question: Question;
  ready: PerPlayer<boolean>;
  /** Restliche Bedenkzeit in ms, null = ohne Zeitlimit. */
  remainingMs: number | null;
  mode: 'capture' | 'quick' | null;
  /** Wessen Antwort gerade geprüft wird. Der Herausforderer ist immer zuerst dran. */
  turn: Role;
  answers: PerPlayer<string | null>;
  evaluation: Evaluation | null;
  /** Bestätigte Wertung. Beim Showmaster nur nach einem Zweifel gesetzt. */
  results: PerPlayer<boolean | null>;
  doubt: boolean | null;
}
export interface RoundResult {
  challenger: boolean;
  /** null, wenn der Herausforderer schon mit seiner Antwort gewonnen hat. */
  doubt: boolean | null;
  /** Nur nach einem Zweifel bekannt, sonst bleibt der Zettel verdeckt. */
  champion: boolean | null;
}
export interface CommittedRound extends RoundResult {
  key: string;
  number: number;
  question: Question;
  answers: PerPlayer<string | null>;
  corrected: boolean;
}
export interface GameEvent {
  id: string;
  at: number;
  type: 'start' | 'roundStart' | 'lock' | 'evaluated' | 'confirmed' | 'decision' | 'commit' | 'correction' | 'replacement' | 'finish' | 'abort';
  round?: number;
  data?: Record<string, string | number | boolean | null>;
}
export interface Session {
  /** 1 war das frühere Punkteduell mit Risiko-Aktionen. */
  schema: 2;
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
  /** Index der nächsten ungespielten Frage im Plan. */
  next: number;
  round: Round | null;
  committed: CommittedRound[];
  scores: PerPlayer<number>;
  coins: number;
  outcome: null | { winner: PlayerId | null; reason: 'points' | 'coins' | 'draw' | 'aborted' };
  events: GameEvent[];
}

export type Action =
  | { type: 'BEGIN' }
  | { type: 'ROUND_READY' }
  | { type: 'QUESTION_READ' }
  | { type: 'MARK_READY'; player: PlayerId }
  | { type: 'SYNC_TIMER'; remainingMs: number }
  | { type: 'EXTEND_TIME'; ms: number }
  | { type: 'TIME_UP_LOCK' }
  | { type: 'CHOOSE_MODE'; mode: 'capture' | 'quick' }
  | { type: 'SUBMIT_ANSWER'; answer: string | null }
  | { type: 'EVALUATION_SHOWN' }
  | { type: 'EDIT_ANSWER' }
  | { type: 'CONFIRM_RESULT'; correct: boolean }
  | { type: 'DISPUTE' }
  | { type: 'REQUEST_REPLACEMENT' }
  | { type: 'CANCEL_REPLACEMENT' }
  | { type: 'REPLACE_QUESTION'; agreed: PerPlayer<boolean> }
  | { type: 'ACCEPT_RESULT' }
  | { type: 'DECIDE'; doubt: boolean }
  | { type: 'CORRECT_LAST'; agreed: PerPlayer<boolean>; result: RoundResult }
  | { type: 'CONTINUE' }
  | { type: 'SUPPLY_QUESTION'; question: Question }
  | { type: 'ACCEPT_DRAW' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'ABORT' };

/** Erlaubte Aktionen je Zustand. Alles andere wird abgewiesen. */
export const ALLOWED: Record<Phase, readonly Action['type'][]> = {
  INTRO: ['BEGIN'],
  ROUND_PREPARE: ['ROUND_READY'],
  QUESTION_PRESENT: ['QUESTION_READ'],
  THINKING: ['MARK_READY', 'SYNC_TIMER', 'EXTEND_TIME', 'TIME_UP_LOCK'],
  ANSWERS_LOCKED: ['CHOOSE_MODE'],
  CAPTURE: ['SUBMIT_ANSWER'],
  EVALUATE: ['EVALUATION_SHOWN'],
  CONFIRM: ['CONFIRM_RESULT', 'EDIT_ANSWER', 'REQUEST_REPLACEMENT'],
  QUESTION_REPLACEMENT: ['REPLACE_QUESTION', 'CANCEL_REPLACEMENT'],
  REVEAL: ['ACCEPT_RESULT', 'DISPUTE', 'EDIT_ANSWER'],
  DOUBT: ['DECIDE'],
  ROUND_SUMMARY: ['CONTINUE', 'CORRECT_LAST'],
  QUESTIONS_EXHAUSTED: ['SUPPLY_QUESTION', 'ACCEPT_DRAW'],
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
    case 'EXTEND_TIME': case 'TIME_UP_LOCK': case 'SYNC_TIMER':
      if (r?.remainingMs == null) return 'Kein Zeitlimit aktiv.';
      return a.type === 'TIME_UP_LOCK' && r.remainingMs > 0 ? 'Die Zeit läuft noch.' : null;
    case 'EDIT_ANSWER':
      return r?.mode === 'quick' ? 'In der Schnellwertung gibt es keine Eingaben.' : null;
    case 'REPLACE_QUESTION':
      if (!a.agreed.p1 || !a.agreed.p2) return 'Beide müssen zustimmen.';
      return canReplace(s) ? null : 'Keine Ersatzfrage verfügbar.';
    case 'REQUEST_REPLACEMENT':
      return canReplace(s) ? null : 'Keine Ersatzfrage verfügbar.';
    case 'ACCEPT_RESULT':
      if (!r) return 'Keine Runde aktiv.';
      if (s.committed.some((c) => c.key === r.key)) return 'Diese Runde ist schon verbucht.';
      return r.results[playerWithRole(s, r.turn)] === null ? 'Es fehlt die bestätigte Wertung.' : null;
    case 'CORRECT_LAST':
      if (!a.agreed.p1 || !a.agreed.p2) return 'Beide müssen zustimmen.';
      if (!s.committed.length) return 'Noch keine Runde verbucht.';
      return isResult(a.result) && (a.result.doubt !== null || winsAtOnce(s, a.result.challenger)) ? null : 'Es fehlen Angaben zur Runde.';
    case 'SUPPLY_QUESTION':
      if (!isPlayable(a.question)) return 'Nur geprüfte Fragen sind erlaubt.';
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
    schema: 2, id: input.id, rev: 0, seed: input.seed, createdAt: input.now, updatedAt: input.now, rules,
    thinkingSeconds: input.thinkingSeconds, players: structuredClone(input.players), phase: 'INTRO', paused: null,
    plan: structuredClone(input.plan), next: 0, round: null, committed: [],
    scores: { p1: 0, p2: 0 }, coins: rules.coins, outcome: null, events: [],
  };
  log(s, 'start', input.now, { rules: rules.id, version: rules.version, coins: rules.coins });
  return s;
}

export function playerWithRole(s: Pick<Session, 'players'>, role: Role): PlayerId {
  return s.players.p1.role === role ? 'p1' : 'p2';
}
/** Punkte einer Runde. Wer geglaubt wird, bekommt den Punkt auch mit falscher Antwort. */
const roundPoints = (role: Role, r: RoundResult) => (role === 'challenger' ? r.challenger : r.doubt === false || r.champion === true) ? 1 : 0;
export function computeScores(rules: Ruleset, players: PerPlayer<Player>, rounds: readonly RoundResult[]): PerPlayer<number> {
  const sum = (id: PlayerId) => rounds.reduce((n, r) => n + roundPoints(players[id].role, r) * rules.pointsPerRound, 0);
  return { p1: sum('p1'), p2: sum('p2') };
}
/** Eine Münze geht nur verloren, wenn der Showmaster trotz Zweifel richtig lag. */
export const computeCoins = (rules: Ruleset, rounds: readonly RoundResult[]) => rules.coins - rounds.filter((r) => r.doubt === true && r.champion === true).length;
/** Anzeigestand: verbuchte Runden plus der schon bestätigte Punkt des Herausforderers in der laufenden Runde. */
export function liveScores(s: Session): PerPlayer<number> {
  const c = playerWithRole(s, 'challenger'), r = s.round;
  const pending = r && r.results[c] === true && (s.phase === 'DOUBT' || r.turn === 'champion') && !s.committed.some((x) => x.key === r.key);
  return pending ? { ...s.scores, [c]: s.scores[c] + s.rules.pointsPerRound } : s.scores;
}
/** Tatsächliche Punktänderung der letzten verbuchten Runde. */
export function lastDelta(s: Session): PerPlayer<number> {
  const before = computeScores(s.rules, s.players, s.committed.slice(0, -1));
  return { p1: s.scores.p1 - before.p1, p2: s.scores.p2 - before.p2 };
}
/** Der Herausforderer wird zuerst geprüft und gewinnt mit seinem letzten Punkt sofort, ohne weitere Entscheidung. */
export function winsAtOnce(s: Session, correct: boolean): boolean {
  const last = s.committed.at(-1);
  const before = s.round && last?.key === s.round.key ? s.committed.slice(0, -1) : s.committed;
  return correct && computeScores(s.rules, s.players, before)[playerWithRole(s, 'challenger')] + s.rules.pointsPerRound >= s.rules.targetPoints;
}
export const usedQuestionIds = (s: Session) => new Set(s.plan.questions.slice(0, s.next).map((q) => q.id));
export const canReplace = (s: Session) => s.round !== null && s.next < s.plan.questions.length;
export function determineOutcome(s: Session): Session['outcome'] {
  const chal = playerWithRole(s, 'challenger'), champ = other(chal);
  if (s.scores[chal] >= s.rules.targetPoints) return { winner: chal, reason: 'points' };
  if (s.scores[champ] >= s.rules.targetPoints) return { winner: champ, reason: 'points' };
  return s.coins < 1 ? { winner: champ, reason: 'coins' } : null;
}
const bool = (x: unknown) => typeof x === 'boolean';
/** Zulässige Kombinationen: kein Zweifel möglich, geglaubt, oder angezweifelt mit Ergebnis. */
const isResult = (r: RoundResult) => bool(r.challenger) && (r.doubt === true ? bool(r.champion) : (r.doubt === false || (r.doubt === null && r.challenger)) && r.champion === null);

function log(s: Session, type: GameEvent['type'], at: number, data?: GameEvent['data']) {
  s.events.push({ id: `${s.id}:${s.rev}:${s.events.length}`, at, type, ...(s.round ? { round: s.round.number } : {}), ...(data ? { data } : {}) });
}
function newRound(s: Session, now: number, number: number) {
  const question = s.plan.questions[s.next];
  if (!question) { s.phase = 'QUESTIONS_EXHAUSTED'; return; }
  s.next += 1;
  s.round = {
    key: `${number}-${question.id}`, number, question, ready: { p1: false, p2: false }, remainingMs: s.thinkingSeconds === null ? null : s.thinkingSeconds * 1000,
    mode: null, turn: 'challenger', answers: { p1: null, p2: null }, evaluation: null, results: { p1: null, p2: null }, doubt: null,
  };
  s.phase = 'ROUND_PREPARE';
  log(s, 'roundStart', now, { question: question.id });
}
function lock(s: Session, now: number) {
  s.phase = 'ANSWERS_LOCKED';
  log(s, 'lock', now);
}
function evaluate(s: Session, now: number) {
  const r = s.round!, id = playerWithRole(s, r.turn);
  r.evaluation = r.mode === 'quick' ? { verdict: 'unsure', reason: 'Vergleicht den Zettel mit der Lösung.' } : evaluateAnswer(r.question, r.answers[id]);
  r.results[id] = r.evaluation.verdict === 'unsure' ? null : r.evaluation.verdict === 'correct';
  s.phase = 'EVALUATE';
  log(s, 'evaluated', now, { player: id, verdict: r.evaluation.verdict, mode: r.mode });
}
function recount(s: Session) {
  s.scores = computeScores(s.rules, s.players, s.committed);
  s.coins = computeCoins(s.rules, s.committed);
}
function commit(s: Session, now: number) {
  const r = s.round!, c = playerWithRole(s, 'challenger');
  s.committed.push({ key: r.key, number: r.number, question: r.question, answers: { ...r.answers }, challenger: r.results[c]!, doubt: r.doubt, champion: r.results[other(c)], corrected: false });
  recount(s);
  s.phase = 'ROUND_SUMMARY';
  log(s, 'commit', now, { p1: s.scores.p1, p2: s.scores.p2, coins: s.coins });
}
function finish(s: Session, now: number, outcome: NonNullable<Session['outcome']>) {
  s.outcome = outcome;
  s.phase = outcome.reason === 'aborted' ? 'ABORTED' : 'FINISH';
  s.paused = null;
  log(s, outcome.reason === 'aborted' ? 'abort' : 'finish', now, { winner: outcome.winner, p1: s.scores.p1, p2: s.scores.p2, coins: s.coins });
}

/** Liefert den neuen Zustand oder dieselbe Referenz, wenn die Aktion unzulässig ist. */
export function applyAction(session: Session, action: Action, now: number): Session {
  if (validateAction(session, action) !== null) return session;
  const s = structuredClone(session);
  s.rev += 1;
  s.updatedAt = now;
  const r = s.round;
  switch (action.type) {
    case 'BEGIN': newRound(s, now, 1); break;
    case 'ROUND_READY': s.phase = 'QUESTION_PRESENT'; break;
    case 'QUESTION_READ': s.phase = 'THINKING'; break;
    case 'MARK_READY':
      r!.ready[action.player] = true;
      if (r!.ready.p1 && r!.ready.p2) lock(s, now);
      break;
    case 'SYNC_TIMER': r!.remainingMs = Math.max(0, Math.min(r!.remainingMs!, Math.round(action.remainingMs))); break;
    case 'EXTEND_TIME': r!.remainingMs = r!.remainingMs! + action.ms; break;
    case 'TIME_UP_LOCK':
      r!.ready = { p1: true, p2: true };
      lock(s, now);
      break;
    case 'CHOOSE_MODE':
      r!.mode = action.mode;
      if (action.mode === 'quick') evaluate(s, now);
      else s.phase = 'CAPTURE';
      break;
    case 'SUBMIT_ANSWER':
      r!.answers[playerWithRole(s, r!.turn)] = (action.answer ?? '').trim().slice(0, 200) || null;
      evaluate(s, now);
      break;
    case 'EVALUATION_SHOWN': s.phase = r!.results[playerWithRole(s, r!.turn)] === null ? 'CONFIRM' : 'REVEAL'; break;
    case 'EDIT_ANSWER':
      s.phase = 'CAPTURE';
      r!.evaluation = null;
      r!.results[playerWithRole(s, r!.turn)] = null;
      break;
    case 'CONFIRM_RESULT': {
      const id = playerWithRole(s, r!.turn);
      r!.results[id] = action.correct;
      s.phase = 'REVEAL';
      log(s, 'confirmed', now, { player: id, correct: action.correct });
      break;
    }
    case 'DISPUTE': s.phase = 'CONFIRM'; break;
    case 'REQUEST_REPLACEMENT': s.phase = 'QUESTION_REPLACEMENT'; break;
    case 'CANCEL_REPLACEMENT': s.phase = 'CONFIRM'; break;
    case 'REPLACE_QUESTION': {
      const { number, question } = r!;
      log(s, 'replacement', now, { question: question.id });
      newRound(s, now, number);
      break;
    }
    case 'ACCEPT_RESULT':
      if (r!.turn === 'champion' || winsAtOnce(s, r!.results[playerWithRole(s, 'challenger')]!)) commit(s, now);
      else s.phase = 'DOUBT';
      break;
    case 'DECIDE':
      r!.doubt = action.doubt;
      log(s, 'decision', now, { doubt: action.doubt });
      if (!action.doubt) { commit(s, now); break; }
      r!.turn = 'champion';
      if (r!.mode === 'quick') evaluate(s, now);
      else { r!.evaluation = null; s.phase = 'CAPTURE'; }
      break;
    case 'CORRECT_LAST': {
      const last = s.committed.at(-1)!;
      const before = { challengerBefore: last.challenger, doubtBefore: last.doubt, championBefore: last.champion };
      Object.assign(last, winsAtOnce(s, action.result.challenger) ? { challenger: true, doubt: null, champion: null } : action.result, { corrected: true });
      recount(s);
      log(s, 'correction', now, { ...before, challenger: last.challenger, doubt: last.doubt, champion: last.champion, p1: s.scores.p1, p2: s.scores.p2, coins: s.coins });
      break;
    }
    case 'CONTINUE': {
      const outcome = determineOutcome(s);
      if (outcome) finish(s, now, outcome);
      else newRound(s, now, s.committed.length + 1);
      break;
    }
    case 'SUPPLY_QUESTION':
      s.plan.questions.push(structuredClone(action.question));
      newRound(s, now, s.committed.length + 1);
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
    if (!obj(x) || x.schema !== 2 || typeof x.id !== 'string' || typeof x.rev !== 'number' || !PHASES.includes(x.phase as Phase)) return false;
    const s = x as unknown as Session;
    if (!(['targetPoints', 'pointsPerRound', 'coins'] as const).every((k) => Number.isInteger(s.rules[k]) && s.rules[k] > 0)) return false;
    if (!PLAYER_IDS.every((id) => s.players[id].id === id && typeof s.players[id].name === 'string' && typeof s.players[id].avatar === 'string' && /^#[0-9a-f]{6}$/i.test(s.players[id].color))) return false;
    if (new Set(PLAYER_IDS.map((id) => s.players[id].role)).size !== 2 || !PLAYER_IDS.every((id) => ['champion', 'challenger'].includes(s.players[id].role))) return false;
    if (!s.plan.questions.length || !s.plan.questions.every(isQuestion)) return false;
    if (!Number.isInteger(s.next) || s.next < 0 || s.next > s.plan.questions.length || !Array.isArray(s.events)) return false;
    if (!s.committed.every((r) => isQuestion(r.question) && isResult(r) && obj(r.answers))) return false;
    if (s.round !== null && !(isQuestion(s.round.question) && obj(s.round.ready) && obj(s.round.answers) && obj(s.round.results) && ['champion', 'challenger'].includes(s.round.turn))) return false;
    if (s.round === null && !['INTRO', 'ABORTED'].includes(s.phase)) return false;
    if (['CONFIRM', 'REVEAL', 'EVALUATE', 'QUESTION_REPLACEMENT'].includes(s.phase) && !obj(s.round?.evaluation)) return false;
    if (s.phase === 'FINISH' && !s.outcome) return false;
    const scores = computeScores(s.rules, s.players, s.committed);
    return scores.p1 === s.scores.p1 && scores.p2 === s.scores.p2 && computeCoins(s.rules, s.committed) === s.coins;
  } catch {
    return false;
  }
}
