import { describe, expect, it } from 'vitest';
import { evaluateAnswer, normalizeText, parseGermanNumber } from '../../src/game/evaluate';
import type { Question } from '../../src/questions/types';
import { POOL } from './helpers';

const q = (part: string): Question => { const x = POOL.find((p) => p.prompt.includes(part)); if (!x) throw new Error(part); return x; };
const v = (part: string, a: string | null) => evaluateAnswer(q(part), a).verdict;

describe('Text', () => {
  it.each([['Lissabon'], ['  lissabon! '], ['LISSABON'], ['Lisboa']])('T08: „%s“ ist richtig', (a) => expect(v('Portugal', a)).toBe('correct'));
  it.each([['Lisabon'], ['Lissabonn'], ['nicht Lissabon'], ['Lissabon oder Porto'], ['Lissabon Porto']])('T08/T09: „%s“ bleibt unsicher', (a) => expect(v('Portugal', a)).toBe('unsure'));
  it.each([['Madrid'], ['Libanon'], ['Paris']])('T09: „%s“ ist falsch', (a) => expect(v('Portugal', a)).toBe('wrong'));
  it('ähnliche Eigennamen werden nie automatisch richtig', () => {
    for (const x of POOL.filter((p) => p.type === 'text')) {
      const a = String(x.correctAnswer);
      expect(evaluateAnswer(x, `nicht ${a}`).verdict, a).not.toBe('correct');
      expect(evaluateAnswer(x, a.slice(0, -1) + 'x').verdict, a).not.toBe('correct');
    }
  });
  it('leer ist „keine Antwort“', () => { expect(v('Portugal', '')).toBe('none'); expect(v('Portugal', null)).toBe('none'); expect(v('Portugal', 'weiß nicht')).toBe('none'); });
  it('Umlaute und ß in beiden Schreibweisen', () => { expect(normalizeText('Straße')).toBe(normalizeText('Strasse')); expect(v('größte Insel', 'Groenland')).toBe('correct'); });
});

describe('Zahlen', () => {
  it.each([['1.234,5', 1234.5], ['1 234', 1234], ['3,14', 3.14], ['3.14', 3.14], ['1.234', 1234], ['2,5 Millionen', 2.5e6], ['zwölf', 12], ['-7', -7], ['ca. 300', 300]])('%s', (t, n) => expect(parseGermanNumber(t)?.value).toBe(n));
  it.each([['viele'], ['1.2.3'], ['12,3,4'], ['']])('„%s“ ist keine Zahl', (t) => expect(parseGermanNumber(t)).toBeNull());
  it('richtig, falsch, Einheit', () => {
    expect(v('Bundesländer', '16')).toBe('correct');
    expect(v('Bundesländer', '17')).toBe('wrong');
    expect(v('Bundesländer', '16 km')).toBe('unsure');
    expect(v('siedet Wasser', '100 Grad')).toBe('correct');
  });
  it('Toleranz nur, wenn hinterlegt', () => {
    const base = q('Bundesländer');
    expect(evaluateAnswer({ ...base, toleranceAbsolute: 1 }, '17').verdict).toBe('correct');
    expect(evaluateAnswer({ ...base, toleranceAbsolute: 1 }, '18').verdict).toBe('wrong');
  });
});

describe('Auswahl', () => {
  it('entscheidet über die Options-ID', () => { expect(v('Machu Picchu?', 'a')).toBe('correct'); expect(v('Machu Picchu?', 'b')).toBe('wrong'); expect(v('Machu Picchu?', 'z')).toBe('unsure'); });
});
