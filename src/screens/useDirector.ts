import { useEffect } from 'react';
import type { Bed, Effect } from '../audio/audioManager';
import type { KegelMood } from '../components/Kegel';
import { compareEstimates, lastDelta, PLAYER_IDS, playerWithRole, riskLeft, other, type Action, type Phase, type Session } from '../game/engine';
import type { ModEvent, Vars } from '../moderator/dialogue';
import type { Line } from '../moderator/speech';
import { stepToken, store } from '../store';
import { formatAnswer } from '../utils/format';

/*
 * Die Regie verbindet Spielzustand mit Moderation und Ton. Sie liest nur geprüfte Werte aus
 * der Session. Bricht ein Effekt ab, bleibt der Spielzustand unverändert.
 */
export const isTense = (s: Session) => s.round?.kind === 'tiebreak' || (s.committed.length >= s.rules.regularRounds - 3 && Math.abs(s.scores.p1 - s.scores.p2) <= 3);

export function moodFor(s: Session): KegelMood {
  const r = s.round;
  switch (s.phase) {
    case 'INTRO': return 'greet';
    case 'THINKING': return 'think';
    case 'STRATEGY_WINDOW': case 'EVALUATE': return 'tension';
    case 'TIEBREAK': return 'surprise';
    case 'CONFIRM': case 'QUESTION_REPLACEMENT': return 'think';
    case 'REVEAL': return r!.results.p1 || r!.results.p2 ? 'approve' : 'comfort';
    case 'FINISH': return 'cheer';
    case 'ABORTED': return 'farewell';
    default: return 'idle';
  }
}

interface Cue { lines: Line[]; effect?: Effect; bed: Bed; auto?: Action; delay?: number }

function cueFor(s: Session): Cue {
  const { settings } = store.state;
  const champ = playerWithRole(s, 'champion'), chal = playerWithRole(s, 'challenger');
  const name = (id: 'p1' | 'p2') => s.players[id].name;
  const vars: Vars = {
    champion: name(champ), challenger: name(chal), start: s.rules.championStart, risks: s.rules.riskUses, rounds: s.rules.regularRounds, riskWin: s.rules.riskPointsCorrect,
    n: s.round?.number ?? 1, category: s.round?.question.category ?? '',
  };
  const ctx = { persona: settings.persona, humor: settings.humor, tense: isTense(s) };
  const say = (e: ModEvent, extra: Vars = {}): Line => ({ text: store.dialogue.line(e, { ...vars, ...extra }, ctx) });
  const score = (): Line => {
    const { p1, p2 } = s.scores;
    if (p1 === p2) return say('scoreTied', { high: p1 });
    const leader = p1 > p2 ? 'p1' : 'p2';
    return say('score', { leader: name(leader), high: s.scores[leader], low: s.scores[other(leader)] });
  };
  const semi = settings.pace !== 'manual', swift = settings.pace === 'swift';
  const bed: Bed = isTense(s) ? 'tension' : 'calm';
  const r = s.round;
  switch (s.phase) {
    case 'INTRO': return { lines: [say('intro'), say('roles'), say('rules')], effect: 'intro', bed: 'calm', ...(swift ? { auto: { type: 'BEGIN' }, delay: 600 } : {}) };
    case 'ROUND_PREPARE': {
      const e = r!.kind === 'tiebreak' ? null : r!.number === s.rules.regularRounds ? 'lastRound' : 'roundStart';
      return { lines: e ? [say(e)] : [{ text: 'Schätzfrage. Es zählt, wer näher dran ist.' }], effect: 'next', bed, ...(semi ? { auto: { type: 'ROUND_READY' }, delay: 250 } : {}) };
    }
    case 'STRATEGY_WINDOW': return { lines: [say('strategy')], bed };
    case 'QUESTION_PRESENT': {
      const q = r!.question;
      const options = q.options && settings.readOptions ? [{ text: q.options.map((o, i) => `${'ABCDEF'[i]}: ${o.text}.`).join(' '), kind: 'question' as const }] : [];
      return { lines: [r!.risk ? say('riskOn') : say('questionLead'), { text: q.prompt, kind: 'question' }, ...options], effect: r!.risk ? 'risk' : 'question', bed: null, ...(semi ? { auto: { type: 'QUESTION_READ' }, delay: 200 } : {}) };
    }
    case 'THINKING': return { lines: [say(r!.kind === 'tiebreak' ? 'estimateThink' : 'think')], bed };
    case 'ANSWERS_LOCKED': return { lines: [say('locked')], effect: 'locked', bed: 'calm' };
    case 'CAPTURE': return { lines: [say('capture')], bed: 'calm' };
    case 'EVALUATE': return { lines: [say('suspense')], effect: 'reveal', bed: 'tension', auto: { type: 'EVALUATION_SHOWN' }, delay: 500 };
    case 'CONFIRM': return { lines: [say('unsure')], bed: 'calm' };
    case 'QUESTION_REPLACEMENT': return { lines: [say('replacement')], bed: null };
    case 'REVEAL': {
      const right = PLAYER_IDS.filter((id) => r!.results[id]);
      const lines = [say('solution', { solution: formatAnswer(r!.question) })];
      if (r!.kind === 'tiebreak') lines.push(compareEstimates(r!.question, r!.answers).winner ? say('closer', { right: name(right[0]!) }) : say('noDecision'));
      else {
        lines.push(right.length === 2 ? say('bothRight') : right.length === 1 ? say('oneRight', { right: name(right[0]!) }) : say('noneRight'));
        if (r!.risk) lines.push(say(r!.results[chal] ? 'riskWon' : 'riskLost'));
      }
      if (r!.question.explanation) lines.push({ text: r!.question.explanation });
      return { lines, effect: right.length ? 'correct' : 'wrong', bed: null };
    }
    case 'ROUND_SUMMARY': {
      const decided = s.committed.at(-1)?.kind === 'tiebreak';
      return { lines: decided ? [{ text: PLAYER_IDS.some((id) => s.committed.at(-1)!.results[id]) ? 'Die Schätzfrage hat entschieden.' : 'Noch keine Entscheidung.' }] : [score()], bed, ...(swift ? { auto: { type: 'CONTINUE' }, delay: 1800 } : {}) };
    }
    case 'TIEBREAK': return { lines: [say('tie')], effect: 'reveal', bed: 'tension', ...(swift ? { auto: { type: 'CONTINUE' }, delay: 800 } : {}) };
    case 'TIEBREAK_EXHAUSTED': return { lines: [{ text: 'Die vorbereiteten Schätzfragen sind aufgebraucht. Ihr entscheidet, wie es weitergeht.' }], bed: null };
    case 'FINISH': {
      const w = s.outcome!.winner;
      return { lines: [w ? say('winner', { winner: name(w), loser: name(other(w)) }) : say('draw')], effect: w ? 'win' : 'locked', bed: null };
    }
    case 'ABORTED': return { lines: [say('aborted')], bed: null };
  }
}

/** Spielt die Regieanweisung des aktuellen Zustands genau einmal je Schritt und räumt danach auf. */
export function useDirector(session: Session, blocked: boolean) {
  const token = stepToken(session);
  const halted = blocked || session.paused !== null;
  useEffect(() => {
    if (halted) return;
    const cue = cueFor(session);
    const { settings } = store.state;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let applause: ReturnType<typeof setTimeout> | undefined;
    store.audio.setBed(cue.bed);
    if (cue.effect) store.audio.play(cue.effect);
    if (cue.effect === 'win') applause = setTimeout(() => store.audio.play('applause'), 900);
    void store.speech.run(cue.lines, { enabled: settings.speechOn, rate: settings.rate, volume: settings.speechVolume, voiceURI: settings.voiceURI }).then((end) => {
      if (live && end === 'done' && cue.auto) timer = setTimeout(() => { if (live) store.dispatch(cue.auto!, token); }, cue.delay ?? 0);
    });
    return () => { live = false; clearTimeout(timer); clearTimeout(applause); store.speech.cancel(false); };
    // Nur ein neuer Schritt oder das Ende einer Pause startet eine neue Ansage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, halted]);
  useEffect(() => () => store.quiet(), []);
}

/** Textalternative für die Punktänderung. */
export function deltaText(s: Session, id: 'p1' | 'p2'): string {
  const d = lastDelta(s)[id];
  return d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0';
}
export const phaseTitle = (s: Session): string => {
  const names: Record<Phase, string> = {
    INTRO: 'Begrüßung', ROUND_PREPARE: 'Nächste Frage', STRATEGY_WINDOW: 'Risiko-Entscheidung', QUESTION_PRESENT: 'Frage', THINKING: 'Bedenkzeit', ANSWERS_LOCKED: 'Antworten liegen vor', CAPTURE: 'Antworten eintragen',
    EVALUATE: 'Auswertung', CONFIRM: 'Gemeinsam prüfen', QUESTION_REPLACEMENT: 'Ersatzfrage', REVEAL: 'Auflösung', ROUND_SUMMARY: 'Zwischenstand', TIEBREAK: 'Gleichstand', TIEBREAK_EXHAUSTED: 'Gleichstand', FINISH: 'Ergebnis', ABORTED: 'Abgebrochen',
  };
  return names[s.phase];
};
export { riskLeft };
