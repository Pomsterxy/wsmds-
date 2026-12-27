import { normalizeText, parseGermanNumber } from '../game/evaluate';
import type { AnswerOption, Difficulty, Question, QuestionStatus, QuestionType, SourceType } from './types';

export const LIMITS = { prompt: 400, answer: 160, category: 60, explanation: 600, variants: 30, options: 6, fileBytes: 5_000_000, rows: 5000 };

export const fingerprint = (prompt: string) => normalizeText(prompt).replace(/[^a-z0-9]/g, '');
export const safeUrl = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined;
  } catch { return undefined; }
};

const TYPES: Record<string, QuestionType> = {
  text: 'text', freitext: 'text', multiplechoice: 'multipleChoice', auswahl: 'multipleChoice', mc: 'multipleChoice',
  number: 'number', zahl: 'number', estimate: 'estimate', schaetzfrage: 'estimate', schaetzung: 'estimate',
};
const DIFFICULTIES: Record<string, Difficulty> = { easy: 'easy', leicht: 'easy', medium: 'medium', mittel: 'medium', hard: 'hard', schwer: 'hard' };
const STATUSES: Record<string, QuestionStatus> = { draft: 'draft', entwurf: 'draft', verified: 'verified', geprueft: 'verified', disabled: 'disabled', deaktiviert: 'disabled' };
const key = (x: unknown) => normalizeText(String(x ?? '')).replace(/ /g, '');
const str = (x: unknown) => (typeof x === 'string' || typeof x === 'number' ? String(x).replace(/\s+/g, ' ').trim() : '');
const list = (x: unknown): string[] => (Array.isArray(x) ? x : typeof x === 'string' ? x.split('|') : typeof x === 'number' ? [x] : []).map(str).filter(Boolean);

export interface DraftResult { question?: Question; errors: string[]; warnings: string[] }

/** Wandelt unbekannte Daten in eine geprüfte Frage um. Übernimmt nur bekannte Felder. */
export function toQuestion(raw: unknown, opts: { id: string; now: string }): DraftResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { errors: ['Der Eintrag ist kein Datensatz.'], warnings };
  const r = raw as Record<string, unknown>;
  const prompt = str(r.prompt);
  if (prompt.length < 5) errors.push('Der Fragetext fehlt oder ist zu kurz.');
  if (prompt.length > LIMITS.prompt) errors.push(`Der Fragetext ist länger als ${LIMITS.prompt} Zeichen.`);
  if (/\ufffd/.test(JSON.stringify(r))) errors.push('Der Text enthält unlesbare Zeichen. Speichere die Datei als UTF-8.');

  const type = TYPES[key(r.type)] ?? (r.type ? undefined : 'text');
  if (!type) errors.push(`Der Fragetyp „${str(r.type)}“ ist unbekannt.`);
  const difficulty = DIFFICULTIES[key(r.difficulty)];
  if (!difficulty && r.difficulty) warnings.push('Unbekannte Schwierigkeit, „mittel“ wird verwendet.');
  const answerText = str(r.correctAnswer);
  if (!answerText) errors.push('Die richtige Antwort fehlt.');
  if (answerText.length > LIMITS.answer) errors.push('Die richtige Antwort ist zu lang.');
  const variantsText = list(r.acceptedVariants).slice(0, LIMITS.variants);

  let correctAnswer: string | number = answerText;
  let acceptedVariants: (string | number)[] = variantsText;
  let options: AnswerOption[] | undefined;
  let acceptedOptionIds: string[] | undefined;
  let toleranceAbsolute: number | undefined;
  if (type === 'number' || type === 'estimate') {
    const num = (v: unknown) => (typeof v === 'number' ? v : parseGermanNumber(str(v))?.rest === '' ? parseGermanNumber(str(v))!.value : NaN);
    const value = num(r.correctAnswer);
    if (answerText && !Number.isFinite(value)) errors.push('Die Lösung muss eine Zahl ohne Einheit sein.');
    correctAnswer = value;
    acceptedVariants = variantsText.map(num).filter(Number.isFinite);
    if (r.toleranceAbsolute !== undefined && str(r.toleranceAbsolute) !== '') {
      const t = num(r.toleranceAbsolute);
      if (!Number.isFinite(t) || t < 0) errors.push('Die Toleranz muss eine positive Zahl sein.');
      else toleranceAbsolute = t;
    }
  }
  if (type === 'multipleChoice') {
    const given = Array.isArray(r.options) && r.options.every((o) => typeof o === 'object' && o !== null)
      ? (r.options as Record<string, unknown>[]).map((o) => str(o.text)).filter(Boolean) : list(r.options);
    if (given.length < 2 || given.length > LIMITS.options) errors.push(`Auswahlfragen brauchen 2 bis ${LIMITS.options} Optionen.`);
    if (new Set(given.map((o) => normalizeText(o))).size !== given.length) errors.push('Zwei Optionen sind gleich.');
    if (given.some((o) => o.length > LIMITS.answer)) errors.push('Eine Option ist zu lang.');
    options = given.map((text, i) => ({ id: String.fromCharCode(97 + i), text }));
    const right = options.find((o) => normalizeText(o.text) === normalizeText(answerText));
    if (answerText && !right) errors.push('Die richtige Antwort kommt unter den Optionen nicht vor.');
    if (right) acceptedOptionIds = [right.id];
    acceptedVariants = [];
  }

  const sourceUrl = safeUrl(r.sourceUrl);
  if (r.sourceUrl && !sourceUrl) warnings.push('Die Quellenadresse ist ungültig und wird weggelassen.');
  if (!r.sourceTitle && !sourceUrl) warnings.push('Es ist keine Quelle angegeben.');
  const sourceType: SourceType = r.sourceType === 'ai-draft' ? 'ai-draft' : 'user-import';
  let status = STATUSES[key(r.status)] ?? 'draft';
  if (sourceType === 'ai-draft') status = 'draft';
  if (errors.length || !type) return { errors, warnings };
  const opt = (v: unknown, max: number) => str(v).slice(0, max) || undefined;
  const question: Question = {
    id: opts.id, type, category: opt(r.category, LIMITS.category) ?? 'Eigene Fragen', difficulty: difficulty ?? 'medium', prompt, correctAnswer, acceptedVariants,
    ...(options ? { options, acceptedOptionIds } : {}),
    ...(opt(r.unit, 20) ? { unit: opt(r.unit, 20) } : {}),
    ...(toleranceAbsolute !== undefined ? { toleranceAbsolute } : {}),
    ...(opt(r.explanation, LIMITS.explanation) ? { explanation: opt(r.explanation, LIMITS.explanation) } : {}),
    ...(opt(r.sourceTitle, 200) ? { sourceTitle: opt(r.sourceTitle, 200) } : {}),
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(/^\d{4}-\d{2}-\d{2}/.test(str(r.verifiedAt)) ? { verifiedAt: str(r.verifiedAt).slice(0, 10) } : {}),
    sourceType, status, normalizedFingerprint: fingerprint(prompt), createdAt: opts.now, updatedAt: opts.now,
  };
  return { question, errors, warnings };
}

/** Strenge Strukturprüfung einer schon typisierten Frage (gespeicherte Partien, Sicherungen, Grundpool). */
export function isQuestion(x: unknown): x is Question {
  if (typeof x !== 'object' || x === null) return false;
  const q = x as Question;
  const okText = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;
  if (!okText(q.id, 80) || !okText(q.prompt, LIMITS.prompt) || !okText(q.category, LIMITS.category)) return false;
  if (!['text', 'multipleChoice', 'number', 'estimate'].includes(q.type) || !['easy', 'medium', 'hard'].includes(q.difficulty)) return false;
  if (!['draft', 'verified', 'disabled'].includes(q.status) || !['original-verified', 'user-import', 'ai-draft'].includes(q.sourceType)) return false;
  if (!Array.isArray(q.acceptedVariants) || !q.acceptedVariants.every((v) => typeof v === 'string' || typeof v === 'number')) return false;
  if (typeof q.normalizedFingerprint !== 'string') return false;
  for (const k of ['unit', 'explanation', 'sourceTitle', 'sourceUrl', 'verifiedAt'] as const) if (q[k] !== undefined && typeof q[k] !== 'string') return false;
  if (q.sourceUrl !== undefined && safeUrl(q.sourceUrl) === undefined) return false;
  if (q.toleranceAbsolute !== undefined && !(Number.isFinite(q.toleranceAbsolute) && q.toleranceAbsolute >= 0)) return false;
  if (q.type === 'number' || q.type === 'estimate') return typeof q.correctAnswer === 'number' && Number.isFinite(q.correctAnswer);
  if (!okText(q.correctAnswer, LIMITS.answer)) return false;
  if (q.type === 'multipleChoice') {
    const o = q.options;
    if (!Array.isArray(o) || o.length < 2 || !o.every((p) => okText(p?.id, 20) && okText(p?.text, LIMITS.answer))) return false;
    const ids = o.map((p) => p.id);
    return new Set(ids).size === ids.length && Array.isArray(q.acceptedOptionIds) && q.acceptedOptionIds.length > 0 && q.acceptedOptionIds.every((id) => ids.includes(id));
  }
  return true;
}
