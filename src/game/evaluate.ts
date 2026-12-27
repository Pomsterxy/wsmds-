import type { Question } from '../questions/types';

export type Verdict = 'correct' | 'wrong' | 'none' | 'unsure';
export interface Evaluation {
  verdict: Verdict;
  reason: string;
  /** Nur bei Zahlen: erkannter Wert. */
  value?: number;
}

/** Vereinheitlicht Schreibweisen: Unicode, Groß-/Kleinschreibung, Umlaute, Satzzeichen, Artikel. */
export function normalizeText(input: string): string {
  return input
    .normalize('NFKC')
    .toLocaleLowerCase('de')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ')
    .replace(/['’‘`´".,;:!?()„“”«»]/g, '')
    .replace(/[-–—_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(der|die|das|den|dem|ein|eine|einen|the) (?=\S)/, '');
}

const compact = (s: string) => s.replace(/ /g, '');
const HEDGES = /(^| )(nicht|kein|keine|keiner|nie|niemals|ohne|oder|or|not|vielleicht|ausser)( |$)/;
const EMPTY = new Set(['', 'keine antwort', 'weiss nicht', 'weiss ich nicht', 'keine ahnung']);
const NUMBER_WORDS: Record<string, number> = {
  null: 0, eins: 1, ein: 1, eine: 1, zwei: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwoelf: 12,
};
const SCALE: Record<string, number> = {
  tausend: 1e3, tsd: 1e3, mio: 1e6, million: 1e6, millionen: 1e6, mrd: 1e9, milliarde: 1e9, milliarden: 1e9,
};

/** Osa-Distanz: Einfügen, Löschen, Ersetzen und Vertauschen benachbarter Zeichen. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

export interface ParsedNumber {
  value: number;
  /** Text hinter der Zahl, normalisiert (Einheit oder Zusatz). */
  rest: string;
}

/** Liest Zahlen in deutscher Schreibweise: 1.234,5 / 1 234 / 3,14 / 2,5 Millionen / zwölf. */
export function parseGermanNumber(input: string): ParsedNumber | null {
  const text = input.normalize('NFKC').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[−–]/g, '-').trim();
  const word = normalizeText(text).split(' ')[0] ?? '';
  if (word in NUMBER_WORDS) return { value: NUMBER_WORDS[word]!, rest: normalizeText(text).split(' ').slice(1).join(' ') };
  const m = /^(?:ca\.?|etwa|rund|ungefähr|circa)?\s*([+-]?)(\d{1,3}(?:[ .']\d{3})+|\d+)(?:([.,])(\d+))?(?![\d.,])\s*(.*)$/i.exec(text);
  if (!m) return null;
  const whole = m[2]!.replace(/[ .']/g, '');
  let value = Number(m[4] ? `${whole}.${m[4]}` : whole);
  if (m[1] === '-') value = -value;
  let rest = m[5]!.trim();
  const scaleWord = normalizeText(rest).split(' ')[0] ?? '';
  if (scaleWord in SCALE) {
    value *= SCALE[scaleWord]!;
    rest = normalizeText(rest).split(' ').slice(1).join(' ');
  }
  return Number.isFinite(value) ? { value, rest: rest.toLowerCase().trim() } : null;
}

const UNIT_WORDS: Record<string, string[]> = {
  m: ['meter', 'metern'], km: ['kilometer', 'kilometern'], cm: ['zentimeter', 'zentimetern'], 'km²': ['quadratkilometer', 'quadratkilometern', 'km2', 'qkm'],
  '°c': ['grad', 'grad celsius', 'celsius', 'c', '°', '° c'], jahre: ['jahr', 'jahren'], tage: ['tag', 'tagen'], minuten: ['minute', 'min'],
  punkte: ['punkt', 'punkten'], bit: ['bits'],
};
function unitMatches(rest: string, unit: string | undefined): boolean {
  const r = rest.normalize('NFKC').replace(/\.$/, '').trim();
  if (!r) return true;
  if (!unit) return false;
  const u = unit.toLowerCase();
  return r === u || r === u.normalize('NFKC') || (UNIT_WORDS[u] ?? []).includes(r);
}

/** Deutet eine Schätzung. Unklare Eingaben liefern null und gelten als ungültig. */
export function parseEstimate(question: Question, answer: string): number | null {
  const p = parseGermanNumber(answer);
  return p && unitMatches(p.rest, question.unit) ? p.value : null;
}

function evaluateNumber(question: Question, answer: string): Evaluation {
  const parsed = parseGermanNumber(answer);
  if (!parsed) return { verdict: 'unsure', reason: 'Darin ist keine eindeutige Zahl zu erkennen.' };
  if (!unitMatches(parsed.rest, question.unit)) {
    return { verdict: 'unsure', reason: 'Zusatz oder Einheit passt nicht eindeutig zur Frage.', value: parsed.value };
  }
  const accepted = [question.correctAnswer, ...question.acceptedVariants].map(Number).filter(Number.isFinite);
  const tolerance = question.toleranceAbsolute ?? 0;
  const eps = 1e-9;
  if (accepted.some((x) => Math.abs(x - parsed.value) <= eps)) return { verdict: 'correct', reason: 'Die Zahl stimmt genau.', value: parsed.value };
  if (tolerance > 0 && Math.abs(Number(question.correctAnswer) - parsed.value) <= tolerance + eps) {
    return { verdict: 'correct', reason: 'Die Zahl liegt in der erlaubten Toleranz.', value: parsed.value };
  }
  return { verdict: 'wrong', reason: 'Die Zahl stimmt nicht mit der Lösung überein.', value: parsed.value };
}

/**
 * Deterministische Bewertung. Ähnlichkeit führt nie zu „richtig“, sondern nur zu „unsicher“:
 * Dann entscheiden die Spieler gemeinsam.
 */
export function evaluateAnswer(question: Question, answer: string | null): Evaluation {
  const raw = (answer ?? '').trim();
  if (EMPTY.has(normalizeText(raw))) return { verdict: 'none', reason: 'Keine Antwort abgegeben.' };

  if (question.type === 'multipleChoice') {
    if ((question.acceptedOptionIds ?? []).includes(raw)) return { verdict: 'correct', reason: 'Die richtige Option wurde gewählt.' };
    if (question.options?.some((o) => o.id === raw)) return { verdict: 'wrong', reason: 'Es wurde eine andere Option gewählt.' };
    return { verdict: 'unsure', reason: 'Diese Option gehört nicht zur Frage.' };
  }
  if (question.type === 'number') return evaluateNumber(question, raw);
  if (question.type === 'estimate') {
    const value = parseEstimate(question, raw);
    return value === null ? { verdict: 'unsure', reason: 'Darin ist keine eindeutige Zahl zu erkennen.' } : { verdict: 'unsure', reason: 'Schätzungen werden über den Abstand entschieden.', value };
  }

  const given = normalizeText(raw);
  const solution = normalizeText(String(question.correctAnswer));
  const variants = question.acceptedVariants.map((v) => normalizeText(String(v)));
  if (given === solution || compact(given) === compact(solution)) return { verdict: 'correct', reason: 'Die Antwort stimmt mit der Lösung überein.' };
  if (variants.some((v) => v && (v === given || compact(v) === compact(given)))) return { verdict: 'correct', reason: 'Diese Variante ist als richtig hinterlegt.' };
  if (HEDGES.test(given)) return { verdict: 'unsure', reason: 'Die Antwort enthält eine Verneinung oder mehrere Möglichkeiten.' };

  const all = [solution, ...variants].filter(Boolean);
  const words = given.split(' ');
  for (const target of all) {
    const tw = target.split(' ');
    const shared = tw.filter((w) => w.length > 3 && words.includes(w));
    if (shared.length > 0) return { verdict: 'unsure', reason: 'Die Antwort stimmt nur teilweise mit der Lösung überein.' };
  }
  const near = all.some((target) => {
    const limit = target.length >= 10 ? 2 : target.length >= 5 ? 1 : 0;
    return limit > 0 && Math.abs(target.length - given.length) <= limit && editDistance(target, given) <= limit;
  });
  if (near) return { verdict: 'unsure', reason: 'Das sieht nach einem Tippfehler aus, könnte aber auch etwas anderes sein.' };
  return { verdict: 'wrong', reason: 'Die Antwort passt zu keiner hinterlegten Lösung.' };
}
