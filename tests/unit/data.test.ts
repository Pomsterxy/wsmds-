import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { evaluateAnswer } from '../../src/game/evaluate';
import { STANDARD_RULES } from '../../src/game/rules';
import { buildPlan, nextEstimate, poolStatus } from '../../src/game/selection';
import { checkRows, decode, exportCsv, exportJson, guessMapping, parseCsv, parseFile } from '../../src/questions/importExport';
import { isQuestion, toQuestion } from '../../src/questions/validate';
import { createBackup, readBackup, restoreBackup } from '../../src/storage/backup';
import { ConflictError, memoryPersistence, openPersistence } from '../../src/storage/persistence';
import { cleanSettings, DEFAULT_SETTINGS } from '../../src/storage/settings';
import { playRound, POOL, run, start } from './helpers';

const bytes = (s: string) => new TextEncoder().encode(s);
const check = async (name: string, text: string, existing = POOL) => { const f = parseFile(name, bytes(text)); return checkRows(f, guessMapping(f.columns), existing); };

describe('Grundpool', () => {
  it('ist vollständig, eindeutig und belegt', () => {
    expect(POOL.length).toBeGreaterThanOrEqual(150);
    expect(POOL.filter((q) => q.type === 'estimate').length).toBeGreaterThanOrEqual(20);
    expect(new Set(POOL.map((q) => q.id)).size).toBe(POOL.length);
    expect(new Set(POOL.map((q) => q.normalizedFingerprint)).size).toBe(POOL.length);
    for (const q of POOL) { expect(isQuestion(q), q.prompt).toBe(true); expect(q.sourceUrl).toMatch(/^https:\/\/de\.wikipedia\.org\/w\/index\.php\?oldid=\d+$/); }
  });
  it('jede hinterlegte Lösung und Variante wird als richtig erkannt', () => {
    for (const q of POOL.filter((x) => x.type !== 'estimate')) {
      const answers = q.type === 'multipleChoice' ? q.acceptedOptionIds! : [q.correctAnswer, ...q.acceptedVariants].map((a) => String(a).replace('.', ','));
      for (const a of answers) expect(evaluateAnswer(q, q.type === 'text' ? String(a).replace(',', '.') : a).verdict, `${q.prompt} ${a}`).toBe('correct');
    }
  });
});

describe('Auswahl der Fragen', () => {
  it('gleicher Seed, gleicher Plan; keine Doppelten; breite Mischung', () => {
    const a = buildPlan(POOL, 'x', {}, STANDARD_RULES);
    expect(buildPlan(POOL, 'x', {}, STANDARD_RULES)).toEqual(a);
    expect(new Set([...a.regular, ...a.reserve, ...a.estimates].map((q) => q.id)).size).toBe(17);
    expect(new Set(a.regular.map((q) => q.category)).size).toBe(8);
    expect(a.regular.every((q) => q.type !== 'estimate')).toBe(true);
  });
  it('T23: mehrere Partien ohne Wiederholung', () => {
    const usage: Record<string, number> = {};
    const seen = new Set<string>();
    for (let g = 1; g <= 15; g++) {
      const p = buildPlan(POOL, `g${g}`, usage, STANDARD_RULES);
      expect(p.reused).toBe(0);
      p.regular.forEach((q) => { expect(seen.has(q.id)).toBe(false); seen.add(q.id); usage[q.id] = g; });
    }
  });
  it('T24: kleiner Pool meldet Wiederverwendung oder verweigert den Start', () => {
    const small = [...POOL.filter((q) => q.type === 'text').slice(0, 8), POOL.find((q) => q.type === 'estimate')!];
    const usage = Object.fromEntries(small.map((q, i) => [q.id, i + 1]));
    expect(poolStatus(small, usage, STANDARD_RULES)).toMatchObject({ enough: true, needsReuse: true });
    expect(buildPlan(small, 'k', usage, STANDARD_RULES).reused).toBe(8);
    expect(() => buildPlan(small.slice(1), 'k', {}, STANDARD_RULES)).toThrow();
    expect(nextEstimate(small, new Set([small[8]!.id]), {})).toBeNull();
  });
  it('T28: Entwürfe und deaktivierte Fragen sind nie im Plan', () => {
    const pool = POOL.map((q, i) => (i % 2 ? { ...q, status: 'draft' as const } : q));
    const p = buildPlan(pool, 'd', {}, STANDARD_RULES);
    expect([...p.regular, ...p.reserve, ...p.estimates].every((q) => q.status === 'verified')).toBe(true);
  });
  it('die richtige Option steht nicht immer an derselben Stelle', () => {
    const pos = [0, 0, 0, 0];
    for (let i = 0; i < 80; i++) buildPlan(POOL, `p${i}`, {}, STANDARD_RULES).regular.filter((q) => q.options).forEach((q) => { pos[q.options!.findIndex((o) => o.id === 'a')]! += 1; });
    const sum = pos.reduce((a, b) => a + b);
    pos.forEach((n) => expect(n / sum).toBeGreaterThan(0.15));
  });
});

describe('Import und Export', () => {
  const csv = 'Frage;Antwort;Typ;Optionen;Kategorie\n"Wie heißt der Hund; der bellt?";Bello;Freitext;;Tiere\nWelche Farbe hat Gras?;Grün;Auswahl;Grün|Rot|Blau;Natur\nWie viele Ecken hat ein Dreieck?;3;Zahl;;Mathe\n';
  it('T25: CSV mit deutscher Kopfzeile', async () => {
    const rows = await check('f.csv', csv);
    expect(rows.map((r) => r.errors)).toEqual([[], [], []]);
    expect(rows[1]!.question).toMatchObject({ type: 'multipleChoice', acceptedOptionIds: ['a'], status: 'draft' });
    expect(rows[2]!.question!.correctAnswer).toBe(3);
  });
  it('T26: fehlerhafte Einträge werden abgewiesen, Schadcode bleibt Text', async () => {
    const rows = await check('f.json', JSON.stringify([
      { prompt: '<img src=x onerror=alert(1)> Was ist das?', correctAnswer: 'Nichts', sourceUrl: 'javascript:alert(1)' },
      { prompt: 'Frage ohne Antwort?' }, { prompt: 'Welche Zahl ist es?', type: 'number', correctAnswer: 'viele' },
      { prompt: 'Welche Option passt?', type: 'mc', correctAnswer: 'D', options: ['A', 'B'] }, 7,
    ]));
    expect(rows.map((r) => r.errors.length > 0)).toEqual([false, true, true, true, true]);
    expect(rows[0]!.question!.prompt).toContain('<img');
    expect(rows[0]!.question!.sourceUrl).toBeUndefined();
  });
  it('T27: Duplikate gegen Bestand und innerhalb der Datei', async () => {
    const rows = await check('f.json', JSON.stringify([{ prompt: POOL[0]!.prompt.toUpperCase(), correctAnswer: 'x' }, { prompt: 'Ganz neue Frage?', correctAnswer: 'x' }, { prompt: 'ganz neue frage', correctAnswer: 'y' }, { id: POOL[0]!.id, prompt: 'Andere Frage hier?', correctAnswer: 'x' }]));
    expect(rows.map((r) => !!r.duplicate)).toEqual([true, false, true, true]);
  });
  it('T28: KI-Entwürfe bleiben Entwürfe', () => expect(toQuestion({ prompt: 'Eine KI-Frage?', correctAnswer: 'x', sourceType: 'ai-draft', status: 'verified' }, { id: 'a', now: '' }).question!.status).toBe('draft'));
  it('erkennt Windows-1252 und kaputte Dateien', () => {
    expect(decode(new Uint8Array([0x47, 0x72, 0xfc, 0x6e]))).toMatchObject({ text: 'Grün', note: expect.any(String) });
    expect(() => parseFile('a.json', bytes('{kaputt'))).toThrow(/JSON/);
    expect(() => parseCsv('a;b\n"offen;1')).toThrow(/Anführungszeichen/);
  });
  it('Export lässt sich wieder einlesen und entschärft Formeln', async () => {
    const own = [toQuestion({ prompt: '=1+1 ist wie viel?', correctAnswer: '2,5', type: 'number' }, { id: 'eig-1', now: '' }).question!];
    expect(exportCsv(own)).toContain(`"'=1+1`);
    expect((await check('x.json', exportJson(own), []))[0]!.question).toMatchObject({ id: 'eig-1', correctAnswer: 2.5 });
    expect((await check('x.csv', exportCsv(own), []))[0]!.question).toMatchObject({ correctAnswer: 2.5 });
  });
  it('Abbruch während der Prüfung', async () => {
    const f = parseFile('f.csv', bytes(csv)); const c = new AbortController(); c.abort();
    await expect(checkRows(f, guessMapping(f.columns), [], { signal: c.signal })).rejects.toThrow('Abgebrochen');
  });
});

describe('Speicher', () => {
  beforeEach(async () => { const db = await openPersistence(); await db.clear(['session', 'questions', 'overrides', 'usage', 'history']); });
  it('T16: Partie, Verbrauch und Verlauf in einer Transaktion', async () => {
    const db = await openPersistence();
    let s = playRound(run(start(), { type: 'BEGIN' }), true, true, true);
    await db.saveSession(s);
    expect((await db.loadSession()).session).toEqual(s);
    expect(Object.keys(await db.usage())).toEqual([s.committed[0]!.question.id]);
    s = run(s, { type: 'ABORT' });
    await db.saveSession(s); await db.saveSession(s);
    expect(await db.history()).toHaveLength(1);
  });
  it('T33: älterer Stand überschreibt keinen neueren', async () => {
    const db = await openPersistence();
    const a = run(start(), { type: 'BEGIN' });
    await db.saveSession(run(a, { type: 'ROUND_READY' }));
    await expect(db.saveSession(a)).rejects.toBeInstanceOf(ConflictError);
    expect((await db.loadSession()).session!.rev).toBe(2);
  });
  it('T29: Sicherung hin und zurück, beschädigte Dateien werden abgelehnt', async () => {
    const db = await openPersistence();
    const s = playRound(run(start(), { type: 'BEGIN' }), true, false);
    await db.saveSession(s);
    await db.putQuestions([toQuestion({ prompt: 'Eigene Frage hier?', correctAnswer: 'ja' }, { id: 'e1', now: '' }).question!]);
    const text = JSON.stringify(await createBackup(db, DEFAULT_SETTINGS));
    const fresh = memoryPersistence();
    await restoreBackup(fresh, readBackup(text), { replaceSession: true });
    expect((await fresh.loadSession()).session).toEqual(s);
    expect(await fresh.questions()).toHaveLength(1);
    const bad = JSON.parse(text); bad.session.scores.p1 = 50;
    expect(() => readBackup(JSON.stringify(bad))).toThrow(/Punktestand/);
    expect(() => readBackup(JSON.stringify({ ...bad, version: 2 }))).toThrow(/Version/);
    expect(() => readBackup('[]')).toThrow();
  });
  it('T42: löscht nur die gewählten Daten', async () => {
    const db = await openPersistence();
    await db.saveSession(run(start(), { type: 'ABORT' }));
    await db.setOverride('x', 'disabled');
    await db.clear(['history']);
    expect(await db.history()).toHaveLength(0);
    expect(await db.overrides()).toEqual({ x: 'disabled' });
  });
  it('Einstellungen: ungültige Werte fallen auf den Standard zurück', () => expect(cleanSettings({ rate: 99, pace: 'x', soundOn: false, fremd: 1 })).toEqual({ ...DEFAULT_SETTINGS, soundOn: false }));
});
