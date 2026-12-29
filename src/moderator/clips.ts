import type { Question } from '../questions/types';
import { formatAnswer, optionParts } from '../utils/format';
import { SCRIPT, sentences, speak, type ModEvent, type Role, type Vars } from './dialogue';

/*
 * Alle Sätze, für die Margot eine Aufnahme braucht. Daraus erzeugt tools/voice die Pakete, und der
 * Unit-Test prüft, dass keine fehlt.
 */
const seq = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const ROLES: Role[] = ['champion', 'challenger'];
const person = (role: Role) => ({ name: '', role });
/** Höhere Zahlen kommen nur in außergewöhnlich langen Partien vor, dort spricht die Gerätestimme. */
const MAX_ROUND = 40, MAX_COUNT = 9;

function values(name: string, event: ModEvent, target: number, playable: Question[]): Vars[string][] {
  switch (name) {
    case 'champion': case 'challenger': return [person(name)];
    case 'who': case 'leader': case 'trailer': return ROLES.map(person);
    case 'category': return [...new Set(playable.map((q) => q.category))];
    case 'target': return [target];
    case 'n': return event.startsWith('round') ? seq(1, MAX_ROUND) : seq(2, MAX_COUNT);
    case 'gap': return seq(2, target);
    case 'high': return seq(1, target);
    case 'low': return seq(0, target - 1);
    default: throw new Error(`Für den Platzhalter „${name}“ sind keine Werte bekannt.`);
  }
}
export interface Clip { pack: string; text: string }
export function allClips(questions: Question[], target: number): Clip[] {
  const playable = questions.filter((q) => q.type !== 'estimate');
  const out = new Map<string, string>();
  const add = (pack: string, text: string) => { if (!out.has(text)) out.set(text, pack); };
  for (const [event, tones] of Object.entries(SCRIPT) as [ModEvent, Record<string, string[]>][]) {
    for (const sentence of Object.values(tones).flat().flatMap(sentences)) {
      const names = [...new Set([...sentence.matchAll(/\{(\w+)/g)].map((m) => m[1]!))];
      if (names.includes('solution')) { for (const q of playable) add(q.category, speak(sentence, { solution: formatAnswer(q) })); continue; }
      let all: Vars[] = [{}];
      for (const n of names) all = all.flatMap((v) => values(n, event, target, playable).map((x) => ({ ...v, [n]: x })));
      for (const v of all) if (!(typeof v.high === 'number' && typeof v.low === 'number' && v.low >= v.high)) add('Moderation', speak(sentence, v));
    }
  }
  for (const q of playable) {
    add(q.category, q.prompt);
    for (const part of optionParts(q)) add(/^[A-F]\.$/.test(part) ? 'Moderation' : q.category, part);
    if (q.explanation) add(q.category, q.explanation);
  }
  return [...out].map(([text, pack]) => ({ pack, text }));
}
