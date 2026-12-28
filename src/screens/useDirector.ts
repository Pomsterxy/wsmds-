import { useEffect } from 'react';
import type { Bed, Effect } from '../audio/audioManager';
import type { KegelMood } from '../components/Kegel';
import { determineOutcome, lastDelta, liveScores, playerWithRole, other, type Action, type Phase, type Session } from '../game/engine';
import type { ModEvent, Vars } from '../moderator/dialogue';
import type { Line } from '../moderator/speech';
import { stepToken, store } from '../store';
import { formatAnswer } from '../utils/format';

/*
 * Die Regie verbindet Spielzustand mit Moderation und Ton. Sie liest nur geprüfte Werte aus
 * der Session. Bricht ein Effekt ab, bleibt der Spielzustand unverändert.
 */
export const isTense = (s: Session) => s.coins === 1 || Math.max(...Object.values(liveScores(s))) >= s.rules.targetPoints - 1;
export const coinText = (n: number) => (n === 1 ? 'eine Münze' : `${['keine', 'eine', 'zwei', 'drei'][n] ?? n} Münzen`);

export function moodFor(s: Session): KegelMood {
  const r = s.round;
  switch (s.phase) {
    case 'INTRO': return 'greet';
    case 'THINKING': return 'think';
    case 'DOUBT': case 'EVALUATE': return 'tension';
    case 'QUESTIONS_EXHAUSTED': return 'surprise';
    case 'CONFIRM': case 'QUESTION_REPLACEMENT': return 'think';
    case 'REVEAL': return r!.results[playerWithRole(s, r!.turn)] ? 'approve' : 'comfort';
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
    champion: name(champ), challenger: name(chal), coins: coinText(s.rules.coins), target: s.rules.targetPoints, n: s.round?.number ?? 1, category: s.round?.question.category ?? '',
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
    case 'ROUND_PREPARE': return { lines: [say('roundStart')], effect: 'next', bed, ...(semi ? { auto: { type: 'ROUND_READY' }, delay: 250 } : {}) };
    case 'QUESTION_PRESENT': {
      const q = r!.question;
      const options = q.options && settings.readOptions ? [{ text: q.options.map((o, i) => `${'ABCDEF'[i]}: ${o.text}.`).join(' '), kind: 'question' as const }] : [];
      return { lines: [say('questionLead'), { text: q.prompt, kind: 'question' }, ...options], effect: 'question', bed: null, ...(semi ? { auto: { type: 'QUESTION_READ' }, delay: 200 } : {}) };
    }
    case 'THINKING': return { lines: [say('think')], bed };
    case 'ANSWERS_LOCKED': return { lines: [say('locked')], effect: 'locked', bed: 'calm' };
    case 'CAPTURE': return r!.turn === 'champion' ? { lines: [say('coinPlayed')], effect: 'risk', bed: 'tension' } : { lines: [say('capture', { who: name(chal) })], bed: 'calm' };
    case 'EVALUATE': return { lines: [r!.turn === 'champion' && r!.mode === 'quick' ? say('coinPlayed') : say('suspense')], effect: r!.turn === 'champion' && r!.mode === 'quick' ? 'risk' : 'reveal', bed: 'tension', auto: { type: 'EVALUATION_SHOWN' }, delay: 500 };
    case 'CONFIRM': return { lines: [say('unsure')], bed: 'calm' };
    case 'QUESTION_REPLACEMENT': return { lines: [say('replacement')], bed: null };
    case 'REVEAL': {
      // Von Hand gewertete Antworten sind schon bestätigt. Vorschläge der App bleiben stehen, bis jemand zustimmt.
      const next = semi && r!.mode === 'quick' ? { auto: { type: 'ACCEPT_RESULT' } as const, delay: 1400 } : {};
      if (r!.turn === 'champion') {
        const good = r!.results[champ];
        return { lines: [say(good ? 'hostRight' : 'hostWrong')], effect: good ? 'correct' : 'wrong', bed: null, ...next };
      }
      const good = r!.results[chal];
      return { lines: [say('solution', { solution: formatAnswer(r!.question) }), say(good ? 'chalRight' : 'chalWrong'), ...(r!.question.explanation ? [{ text: r!.question.explanation }] : [])], effect: good ? 'correct' : 'wrong', bed: null, ...next };
    }
    case 'DOUBT': return { lines: [say('doubt'), ...(s.coins === 1 ? [say('lastCoin')] : [])], bed: 'tension' };
    case 'ROUND_SUMMARY': {
      const over = determineOutcome(s);
      const point = !over && Math.max(s.scores.p1, s.scores.p2) === s.rules.targetPoints - 1;
      return { lines: [...(s.committed.at(-1)!.doubt === false ? [say('trusted')] : []), score(), ...(point ? [say('matchPoint')] : [])], bed, ...(swift ? { auto: { type: 'CONTINUE' }, delay: 1800 } : {}) };
    }
    case 'QUESTIONS_EXHAUSTED': return { lines: [{ text: 'Die vorbereiteten Fragen sind aufgebraucht. Ihr entscheidet, wie es weitergeht.' }], bed: null };
    case 'FINISH': {
      const w = s.outcome!.winner;
      return { lines: w ? [...(s.outcome!.reason === 'coins' ? [say('noCoins')] : []), say(w === champ ? 'winnerChampion' : 'winnerChallenger')] : [say('draw')], effect: w ? 'win' : 'locked', bed: null };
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
    INTRO: 'Begrüßung', ROUND_PREPARE: 'Nächste Frage', QUESTION_PRESENT: 'Frage', THINKING: 'Bedenkzeit', ANSWERS_LOCKED: 'Antworten liegen vor', CAPTURE: 'Antworten eintragen',
    EVALUATE: 'Auswertung', CONFIRM: 'Gemeinsam prüfen', QUESTION_REPLACEMENT: 'Ersatzfrage', REVEAL: 'Auflösung', ROUND_SUMMARY: 'Zwischenstand', DOUBT: 'Glauben oder anzweifeln', QUESTIONS_EXHAUSTED: 'Keine Fragen mehr', FINISH: 'Ergebnis', ABORTED: 'Abgebrochen',
  };
  return names[s.phase];
};
