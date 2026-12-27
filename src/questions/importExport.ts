import { normalizeText } from '../game/evaluate';
import { newId } from '../utils/rng';
import type { Question } from './types';
import { LIMITS, toQuestion } from './validate';

export const FIELDS = [
  'prompt', 'correctAnswer', 'type', 'category', 'difficulty', 'acceptedVariants', 'options', 'unit', 'toleranceAbsolute', 'explanation', 'sourceTitle', 'sourceUrl', 'verifiedAt', 'sourceType', 'status',
] as const;
export type Field = (typeof FIELDS)[number];
export const FIELD_LABEL: Record<Field, string> = {
  prompt: 'Frage', correctAnswer: 'Richtige Antwort', type: 'Fragetyp', category: 'Kategorie', difficulty: 'Schwierigkeit', acceptedVariants: 'Weitere richtige Antworten',
  options: 'Optionen', unit: 'Einheit', toleranceAbsolute: 'Toleranz', explanation: 'Erklärung', sourceTitle: 'Quelle', sourceUrl: 'Quellenadresse', verifiedAt: 'Geprüft am', sourceType: 'Herkunft', status: 'Status',
};
const ALIASES: Partial<Record<Field, string[]>> = {
  prompt: ['fragetext', 'question'], correctAnswer: ['antwort', 'loesung', 'answer', 'richtige antwort'], type: ['typ', 'art'], category: ['thema'],
  difficulty: ['level', 'schwierigkeitsgrad'], acceptedVariants: ['varianten', 'alternativen'], options: ['auswahl', 'antwortoptionen'], sourceUrl: ['url', 'link', 'quellen url'],
};

export interface ParsedFile { kind: 'json' | 'csv'; columns: string[]; rows: Record<string, unknown>[]; encodingNote?: string }

/** UTF-8, sonst Windows-1252 (typischer Excel-Export) mit Hinweis. */
export function decode(bytes: Uint8Array): { text: string; note?: string } {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(bytes), note: 'Die Datei ist nicht UTF-8-kodiert und wurde als Windows-1252 gelesen. Prüfe die Umlaute in der Vorschau.' };
  }
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\ufeff/, '');
  const first = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = [';', '\t', ','].map((c) => [c, first.split(c).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (quoted) throw new Error('In der CSV-Datei fehlt ein schließendes Anführungszeichen.');
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

export function parseFile(name: string, bytes: Uint8Array): ParsedFile {
  if (bytes.byteLength > LIMITS.fileBytes) throw new Error('Die Datei ist größer als 5 MB. Teile sie auf.');
  const { text, note } = decode(bytes);
  const isJson = /\.json$/i.test(name) || /^\s*[[{]/.test(text.replace(/^\ufeff/, ''));
  let rows: Record<string, unknown>[];
  let columns: string[];
  if (isJson) {
    let data: unknown;
    try { data = JSON.parse(text.replace(/^\ufeff/, '')); } catch { throw new Error('Die Datei enthält kein gültiges JSON.'); }
    const items = Array.isArray(data) ? data : (data as { questions?: unknown } | null)?.questions;
    if (!Array.isArray(items)) throw new Error('Erwartet wird eine Liste von Fragen oder ein Objekt mit dem Feld „questions“.');
    rows = items.map((x) => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : { '?': x }));
    columns = [...new Set(rows.slice(0, 200).flatMap((r) => Object.keys(r)))];
  } else {
    const [head, ...body] = parseCsv(text);
    if (!head || head.length < 2) throw new Error('Die CSV-Datei braucht eine Kopfzeile mit mindestens zwei Spalten.');
    columns = head.map((h, i) => h.trim() || `Spalte ${i + 1}`);
    if (new Set(columns).size !== columns.length) throw new Error('Zwei Spalten haben denselben Namen.');
    rows = body.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i] ?? ''])));
  }
  if (!rows.length) throw new Error('Die Datei enthält keine Fragen.');
  if (rows.length > LIMITS.rows) throw new Error(`Die Datei enthält mehr als ${LIMITS.rows} Fragen. Teile sie auf.`);
  return { kind: isJson ? 'json' : 'csv', columns, rows, ...(note ? { encodingNote: note } : {}) };
}

export type Mapping = Partial<Record<Field, string>>;
export function guessMapping(columns: string[]): Mapping {
  const m: Mapping = {};
  for (const f of FIELDS) {
    const names = [f, FIELD_LABEL[f], ...(ALIASES[f] ?? [])].map((x) => normalizeText(x));
    const hit = columns.find((c) => names.includes(normalizeText(c)));
    if (hit) m[f] = hit;
  }
  return m;
}

export interface ImportRow { line: number; question?: Question; label: string; errors: string[]; warnings: string[]; duplicate?: string }

/** Prüft in Blöcken, damit die Oberfläche bedienbar bleibt. */
export async function checkRows(file: ParsedFile, mapping: Mapping, existing: readonly Question[], opts: { signal?: AbortSignal; onProgress?: (done: number) => void } = {}): Promise<ImportRow[]> {
  const byPrint = new Map(existing.map((q) => [q.normalizedFingerprint, q]));
  const ids = new Set(existing.map((q) => q.id));
  const now = new Date().toISOString();
  const out: ImportRow[] = [];
  for (let i = 0; i < file.rows.length; i++) {
    if (i % 200 === 0) {
      opts.onProgress?.(i);
      await new Promise((r) => setTimeout(r, 0));
      if (opts.signal?.aborted) throw new DOMException('Abgebrochen', 'AbortError');
    }
    const raw = file.rows[i]!;
    const mapped = Object.fromEntries(FIELDS.filter((f) => mapping[f] !== undefined).map((f) => [f, raw[mapping[f]!]]));
    const givenId = typeof raw.id === 'string' && /^[\w-]{3,80}$/.test(raw.id) ? raw.id : undefined;
    const res = toQuestion(mapped, { id: givenId && !ids.has(givenId) ? givenId : newId('eigen'), now });
    const row: ImportRow = { line: i + (file.kind === 'csv' ? 2 : 1), label: String(mapped.prompt ?? '').slice(0, 160) || 'Ohne Fragetext', errors: res.errors, warnings: res.warnings };
    if (res.question) {
      row.question = res.question;
      const twin = byPrint.get(res.question.normalizedFingerprint);
      if (givenId && ids.has(givenId)) row.duplicate = 'Eine Frage mit dieser ID ist schon vorhanden.';
      else if (twin) row.duplicate = 'Diese Frage ist schon vorhanden.';
      else { byPrint.set(res.question.normalizedFingerprint, res.question); ids.add(res.question.id); }
    }
    out.push(row);
  }
  opts.onProgress?.(file.rows.length);
  return out;
}

export const exportJson = (questions: readonly Question[]) => JSON.stringify({ format: 'finale-fragen', version: 1, questions }, null, 2);
export function exportCsv(questions: readonly Question[]): string {
  // Führende Formelzeichen entschärfen, damit Tabellenprogramme nichts ausführen.
  const esc = (v: unknown) => { let s = v === undefined ? '' : String(v); if (/^[=+@\t]|^-(?!\d)/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const cell = (q: Question, f: Field) => f === 'acceptedVariants' ? q.acceptedVariants.join('|') : f === 'options' ? (q.options ?? []).map((o) => o.text).join('|')
    : typeof q[f] === 'number' ? String(q[f]).replace('.', ',') : q[f];
  return '\ufeff' + [FIELDS.join(';'), ...questions.map((q) => FIELDS.map((f) => esc(cell(q, f))).join(';'))].join('\r\n') + '\r\n';
}
