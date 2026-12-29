import { useEffect } from 'react';
import type { Bed, Effect } from '../audio/audioManager';
import type { HostLook, HostMood } from '../components/Host';
import { lastDelta, liveScores, playerWithRole, type Action, type Phase, type PlayerId, type Session } from '../game/engine';
import type { ModEvent, Vars } from '../moderator/dialogue';
import { person, remarkChallenger, remarkChampion, remarkDoubt, remarkFinish, remarkRound, remarkSummary, type Remark } from '../moderator/remarks';
import { recordedProvider } from '../moderator/recorded';
import type { Line } from '../moderator/speech';
import { stepToken, store } from '../store';
import { formatAnswer, optionParts, optionText } from '../utils/format';

/*
 * Die Regie verbindet Spielzustand mit Moderation und Ton. Sie liest nur geprüfte Werte aus
 * der Session. Bricht ein Effekt ab, bleibt der Spielzustand unverändert.
 */
export const isTense = (s: Session) => s.coins === 1 || Math.max(...Object.values(liveScores(s))) >= s.rules.targetPoints - 1;
export const coinText = (n: number) => (n === 1 ? 'eine Münze' : `${['keine', 'eine', 'zwei', 'drei'][n] ?? n} Münzen`);

export function moodFor(s: Session): HostMood {
  const r = s.round;
  switch (s.phase) {
    case 'INTRO': return 'greet';
    case 'QUESTION_PRESENT': return 'read';
    case 'THINKING': case 'CONFIRM': case 'QUESTION_REPLACEMENT': return 'think';
    case 'DOUBT': case 'EVALUATE': return 'tension';
    case 'QUESTIONS_EXHAUSTED': return 'surprise';
    case 'REVEAL': return r!.results[playerWithRole(s, r!.turn)] ? 'approve' : r!.turn === 'champion' ? 'surprise' : 'comfort';
    case 'FINISH': return 'cheer';
    case 'ABORTED': return 'farewell';
    default: return 'idle';
  }
}
/** Spieler 1 steht immer links, Spieler 2 rechts. Margot wendet sich der Person zu, die dran ist. */
export const lookFor = (turn: PlayerId | null): HostLook => (turn === 'p1' ? 'left' : turn === 'p2' ? 'right' : 'front');

interface Cue { lines: Line[]; effect?: Effect; bed: Bed; auto?: Action; delay?: number }

function cueFor(s: Session): Cue {
  const { settings } = store.state;
  const champ = playerWithRole(s, 'champion'), chal = playerWithRole(s, 'challenger');
  const vars: Vars = {
    champion: person(s, champ), challenger: person(s, chal), coins: coinText(s.rules.coins), target: s.rules.targetPoints, n: s.round?.number ?? 1, category: s.round?.question.category ?? '',
  };
  const ctx = { persona: settings.persona, humor: settings.humor, tense: isTense(s) };
  const say = (e: ModEvent, extra: Vars = {}): Line => store.dialogue.line(e, { ...vars, ...extra }, ctx);
  const tell = (x: Remark): Line => say(x.event, x.vars);
  const semi = settings.pace !== 'manual', swift = settings.pace === 'swift';
  const bed: Bed = isTense(s) ? 'tension' : 'calm';
  const r = s.round;
  switch (s.phase) {
    case 'INTRO': return { lines: [say('intro'), say('roles')], effect: 'intro', bed: 'calm', ...(swift ? { auto: { type: 'BEGIN' }, delay: 600 } : {}) };
    case 'ROUND_PREPARE': return { lines: [tell(remarkRound(s))], effect: 'next', bed, ...(semi ? { auto: { type: 'ROUND_READY' }, delay: 250 } : {}) };
    case 'QUESTION_PRESENT': {
      const q = r!.question;
      const options = q.options && settings.readOptions ? [{ text: optionText(q), spoken: optionParts(q), kind: 'question' as const }] : [];
      return { lines: [{ text: q.prompt, kind: 'question' }, ...options], effect: 'question', bed: null, ...(semi ? { auto: { type: 'QUESTION_READ' }, delay: 200 } : {}) };
    }
    case 'THINKING': return { lines: [say(r!.number === 1 ? 'thinkFirst' : 'think')], bed };
    case 'ANSWERS_LOCKED': return { lines: [say('locked')], effect: 'locked', bed: 'calm' };
    case 'CAPTURE': return r!.turn === 'champion' ? { lines: [say('coinPlayed')], effect: 'risk', bed: 'tension' } : { lines: [say('capture', { who: person(s, chal) })], bed: 'calm' };
    case 'EVALUATE': return { lines: [r!.mode === 'capture' ? say('checking') : r!.turn === 'champion' ? say('coinPlayed') : say('showSlip', { who: person(s, chal) })], effect: r!.turn === 'champion' && r!.mode === 'quick' ? 'risk' : 'reveal', bed: 'tension', auto: { type: 'EVALUATION_SHOWN' }, delay: 500 };
    case 'CONFIRM': return { lines: [r!.mode === 'capture' ? say('unsure') : say(r!.turn === 'champion' ? 'compareHost' : 'compare', { who: person(s, playerWithRole(s, r!.turn)), solution: formatAnswer(r!.question) })], bed: 'calm' };
    case 'QUESTION_REPLACEMENT': return { lines: [say('replacement')], bed: null };
    case 'REVEAL': {
      // Von Hand gewertete Antworten sind schon bestätigt. Vorschläge der App bleiben stehen, bis jemand zustimmt.
      const next = semi && r!.mode === 'quick' ? { auto: { type: 'ACCEPT_RESULT' } as const, delay: 1400 } : {};
      if (r!.turn === 'champion') {
        const good = r!.results[champ];
        return { lines: [tell(remarkChampion(s))], effect: good ? 'correct' : 'wrong', bed: null, ...next };
      }
      const good = r!.results[chal];
      return { lines: [...(r!.mode === 'capture' ? [say('solution', { solution: formatAnswer(r!.question) })] : []), tell(remarkChallenger(s)), ...(r!.question.explanation ? [{ text: r!.question.explanation }] : [])], effect: good ? 'correct' : 'wrong', bed: null, ...next };
    }
    case 'DOUBT': return { lines: [tell(remarkDoubt(s))], bed: 'tension' };
    case 'ROUND_SUMMARY': return { lines: remarkSummary(s).map(tell), bed, ...(swift ? { auto: { type: 'CONTINUE' }, delay: 1800 } : {}) };
    case 'QUESTIONS_EXHAUSTED': return { lines: [say('exhausted')], bed: null };
    case 'FINISH': return { lines: remarkFinish(s).map(tell), effect: s.outcome!.winner ? 'win' : 'locked', bed: null };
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
    // Die Aufnahmen zur Frage laden, während das Thema angesagt wird.
    if (session.round) recordedProvider.preload([session.round.question.prompt]);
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
    INTRO: 'Begrüßung', ROUND_PREPARE: 'Nächste Frage', QUESTION_PRESENT: 'Frage', THINKING: 'Bedenkzeit', ANSWERS_LOCKED: 'Antworten liegen vor', CAPTURE: 'Antworten eintragen',
    EVALUATE: 'Auswertung', CONFIRM: 'Gemeinsam prüfen', QUESTION_REPLACEMENT: 'Ersatzfrage', REVEAL: 'Auflösung', ROUND_SUMMARY: 'Zwischenstand', DOUBT: 'Glauben oder anzweifeln', QUESTIONS_EXHAUSTED: 'Keine Fragen mehr', FINISH: 'Ergebnis', ABORTED: 'Abgebrochen',
  };
  return names[s.phase];
};
