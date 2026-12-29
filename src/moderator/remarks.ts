import { computeScores, determineOutcome, liveScores, other, playerWithRole, type CommittedRound, type PlayerId, type Session } from '../game/engine';
import type { ModEvent, Person, Vars } from './dialogue';

/*
 * Margots Gedächtnis: liest aus den verbuchten Runden, was gerade bemerkenswert ist.
 * Reine Funktionen ohne eigenen Zustand. Nach einer Korrektur stimmt deshalb auch der Kommentar.
 */
export interface Remark { event: ModEvent; vars?: Vars }

export const person = (s: Session, id: PlayerId): Person => ({ name: s.players[id].name, role: playerWithRole(s, 'champion') === id ? 'champion' : 'challenger' });
/** Wie viele Runden am Ende der Liste die Bedingung ohne Unterbrechung erfüllen. */
const run = (rounds: CommittedRound[], test: (r: CommittedRound) => boolean) => { let n = 0; while (n < rounds.length && test(rounds[rounds.length - 1 - n]!)) n++; return n; };
const roles = (s: Session) => { const champ = playerWithRole(s, 'champion'); return { champ, chal: other(champ) }; };

export function remarkRound(s: Session): Remark {
  if (Math.max(s.scores.p1, s.scores.p2) >= s.rules.targetPoints - 1) return { event: 'roundMatch' };
  return { event: s.round!.number === 1 ? 'roundFirst' : 'roundStart' };
}

/** Der Herausforderer wurde gerade geprüft, die Runde ist noch nicht verbucht. */
export function remarkChallenger(s: Session): Remark {
  if (!s.round!.results[roles(s).chal]) return { event: 'chalWrong' };
  const right = run(s.committed, (r) => r.challenger) + 1;
  if (right >= 3) return { event: 'chalStreak', vars: { n: right } };
  return { event: run(s.committed, (r) => !r.challenger) >= 2 ? 'chalBack' : 'chalRight' };
}

export function remarkDoubt(s: Session): Remark {
  const { champ } = roles(s);
  // Mit diesem Punkt hätte der Showmaster gewonnen: Glauben beendet die Partie.
  if (liveScores(s)[champ] >= s.rules.targetPoints - 1) return { event: 'doubtMatch' };
  if (s.coins === 1) return { event: 'doubtLastCoin' };
  const lastDoubt = s.committed.findLast((r) => r.doubt);
  if (lastDoubt && s.committed.at(-1) === lastDoubt && lastDoubt.champion === false) return { event: 'doubtAfterBluff' };
  const trusted = run(s.committed, (r) => r.doubt === false);
  return trusted >= 2 ? { event: 'doubtAfterTrust', vars: { n: trusted } } : { event: 'doubt' };
}

/** Der angezweifelte Zettel ist offen, die Münze wird erst beim Verbuchen abgezogen. */
export function remarkChampion(s: Session): Remark {
  if (s.round!.results[roles(s).champ]) return { event: s.coins === 1 ? 'hostRightLast' : s.coins === 2 ? 'hostRightOne' : 'hostRight' };
  const caught = s.committed.filter((r) => r.doubt && r.champion === false).length + 1;
  return caught > 1 ? { event: 'bluffAgain', vars: { n: caught } } : { event: 'hostWrong' };
}

export function remarkSummary(s: Session): Remark[] {
  const out: Remark[] = [];
  if (s.committed.at(-1)!.doubt === false) {
    const n = run(s.committed, (r) => r.doubt === false);
    out.push(n >= 3 ? { event: 'trustedAgain', vars: { n } } : { event: 'trusted' });
  }
  // Ist die Partie entschieden, gehört der Endstand in die Siegerehrung.
  if (determineOutcome(s)) return out;
  const { p1, p2 } = s.scores, high = Math.max(p1, p2), low = Math.min(p1, p2), point = s.rules.targetPoints - 1;
  if (p1 === p2) out.push(high === 0 ? { event: 'scoreNone' } : { event: high === point ? 'matchBoth' : 'scoreTied', vars: { high } });
  else {
    const leader = p1 > p2 ? 'p1' : 'p2', trailer = other(leader);
    const vars = { leader: person(s, leader), trailer: person(s, trailer), high, low, gap: high - low };
    out.push({ event: high === point ? 'matchPoint' : tookLead(s, leader) ? 'scoreLead' : high - low >= 3 ? 'scoreFar' : 'score', vars });
  }
  return out;
}
const history = (s: Session) => s.committed.map((_, i) => computeScores(s.rules, s.players, s.committed.slice(0, i + 1)));
/** Führungswechsel heißt: Vorher lag wirklich die andere Person vorn, ein Gleichstand dazwischen zählt nicht als Führung. */
function tookLead(s: Session, leader: 'p1' | 'p2') {
  const all = history(s), before = all.at(-2);
  if (!before || before[leader] > before[other(leader)]) return false;
  const lastUneven = all.slice(0, -1).findLast((x) => x.p1 !== x.p2);
  return lastUneven !== undefined && lastUneven[leader] < lastUneven[other(leader)];
}

export function remarkFinish(s: Session): Remark[] {
  const w = s.outcome!.winner;
  if (!w) return [{ event: 'draw' }];
  const l = other(w), out: Remark[] = [];
  const behind = Math.max(0, ...history(s).map((x) => x[l] - x[w]));
  if (s.outcome!.reason === 'coins') out.push({ event: 'noCoins' });
  else if (behind >= 2) out.push({ event: 'finalComeback', vars: { leader: person(s, w), gap: behind } });
  else if (s.scores[w] - s.scores[l] === 1) out.push({ event: 'finalClose', vars: { high: s.scores[w], low: s.scores[l] } });
  return [...out, { event: w === roles(s).champ ? 'winnerChampion' : 'winnerChallenger' }];
}
