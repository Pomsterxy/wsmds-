import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { begin, btn, note, phase, quickRound, score, settings, toThinking } from './helpers';

test('T30 T43: offline neu laden und spielen', async ({ page, context }) => {
  await settings(page);
  await page.goto('./');
  await expect(page.getByText('Offline bereit')).toBeVisible();
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await begin(page);
  await quickRound(page, false, 'trust');
  await expect(score(page, 'Mara')).toHaveText('1');
  await page.goto('./#/fragen');
  await expect(page.getByText(/spielbare Fragen/)).toBeVisible();
  expect(await page.evaluate(() => document.fonts.load('700 20px "Gabarito Variable"').then((f) => f.length))).toBeGreaterThan(0);
});

test('T31: Update wartet, bis die Partie verlassen ist', async ({ browser }) => {
  const dir = mkdtempSync(join(tmpdir(), 'finale-')); cpSync('dist', dir, { recursive: true });
  const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  const server = createServer((q, r) => { try { const f = q.url!.split('?')[0]!; const n = f === '/' ? '/index.html' : f; const b = readFileSync(join(dir, n)); r.writeHead(200, { 'content-type': types[extname(n)] ?? 'text/plain', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  await new Promise<void>((r) => server.listen(0, r));
  const ctx = await browser.newContext({ baseURL: `http://localhost:${(server.address() as AddressInfo).port}`, locale: 'de-DE' });
  const page = await ctx.newPage();
  await settings(page); await page.goto('./'); await expect(page.getByText('Offline bereit')).toBeVisible(); await page.reload();
  await begin(page);
  await toThinking(page);
  let loads = 0; page.on('load', () => { loads += 1; });
  writeFileSync(join(dir, 'sw.js'), readFileSync(join(dir, 'sw.js'), 'utf8').replace(/VERSION = '\w+'/, "VERSION = 'neu'"));
  await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r!.update(); });
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting)).toBe(true);
  await phase(page, 'THINKING');
  expect(loads).toBe(0);
  await btn(page, 'Pause').click(); await btn(page, /Zum Start/).click();
  await page.getByRole('button', { name: 'Jetzt aktualisieren' }).click();
  await expect.poll(() => loads).toBeGreaterThan(0);
  await expect(btn(page, 'Spiel fortsetzen')).toBeVisible();
  expect((await page.evaluate(() => caches.keys())).filter((k) => k !== 'margot-stimme')).toEqual(['finale-neu']);
  await ctx.close(); server.close();
});

test('T33: zweiter Tab übernimmt nur ausdrücklich', async ({ page, context }) => {
  await begin(page);
  await quickRound(page, false, 'trust');
  const two = await context.newPage();
  await two.goto('./');
  await btn(two, 'Spiel fortsetzen').click();
  await expect(two.getByRole('heading', { name: 'Partie läuft in einem anderen Tab' })).toBeVisible();
  await btn(two, 'Hier weiterspielen').click();
  await expect(score(two, 'Mara')).toHaveText('1');
  await expect(page.getByRole('heading', { name: 'In einem anderen Tab geöffnet' })).toBeVisible();
});

test('T32: ohne Browserspeicher mit Warnung spielbar', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('gesperrt'); } }); IDBFactory.prototype.open = () => { throw new Error('gesperrt'); }; });
  await begin(page);
  await expect(page.getByText('Speicherung nicht verfügbar')).toBeVisible();
  await quickRound(page, false, 'trust');
  await expect(score(page, 'Mara')).toHaveText('1');
});

const fakeVoice = (mode: 'ok' | 'stumm') => `
  window.__said = []; window.__live = 0; window.__max = 0; let cur = null;
  const synth = new EventTarget(); Object.assign(synth, {
    getVoices: () => [{ lang: 'de-DE', name: 'Test', voiceURI: 't', localService: true }],
    speak(u) { window.__said.push(u.text); window.__vol = u.volume; if (${mode === 'stumm'}) return; window.__live++; window.__max = Math.max(window.__max, window.__live); cur = u; u.onstart && u.onstart(); u.__t = setTimeout(() => { window.__live--; cur = null; u.onend && u.onend(); }, 1500); },
    cancel() { if (cur) { clearTimeout(cur.__t); window.__live--; const u = cur; cur = null; u.onerror && u.onerror({ error: 'canceled' }); } } });
  Object.defineProperty(window, 'speechSynthesis', { value: synth }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };`;
test('T04 T17 T38: Sprache nie doppelt, Abbruch und Neuladen sicher, Stumm wirkt', async ({ page }) => {
  await page.addInitScript(fakeVoice('ok'));
  await begin(page, { voiceURI: 'device' });
  await btn(page, 'Weiter').click();
  const prompt = (await page.getByRole('heading', { level: 1 }).textContent())!;
  await expect.poll(() => page.evaluate(() => (window as never as { __said: string[] }).__said)).toContain(prompt);
  await page.reload();
  await btn(page, 'Spiel fortsetzen').click(); await btn(page, 'Weiterspielen').click();
  await phase(page, 'QUESTION_PRESENT');
  await btn(page, 'Vorlesen überspringen').click();
  await phase(page, 'THINKING');
  await btn(page, 'Pause').click();
  expect(await page.evaluate(() => (window as never as { __live: number }).__live)).toBe(0);
  await btn(page, 'Weiterspielen').click();
  await btn(page, 'Ton ausschalten').click();
  const n = await page.evaluate(() => (window as never as { __said: string[] }).__said.length);
  await note(page); await btn(page, 'Auflösen').click(); await btn(page, 'Sofort auflösen').click();
  const w = await page.evaluate(() => { const x = window as never as { __said: string[]; __max: number }; return [x.__said.length, x.__max]; });
  expect(w).toEqual([n, 1]);
});
test('T19: stumme Gerätestimme blockiert nichts', async ({ page }) => {
  await page.addInitScript(fakeVoice('stumm'));
  await begin(page, { pace: 'semi', voiceURI: 'device' });
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', 'THINKING', { timeout: 20_000 });
});
/** Zählt, was über WebAudio als Aufnahme startet, und misst, ob wirklich etwas klingt. */
const watchClips = () => {
  const w = window as never as { __clips: { seconds: number; peak: number }[]; __stops: number }; w.__clips = []; w.__stops = 0;
  const start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start = function (...a: number[]) { const b = this.buffer!; if (b.duration > 0.2) w.__clips.push({ seconds: b.duration, peak: b.getChannelData(0).reduce((m, x) => Math.max(m, Math.abs(x)), 0) }); start.apply(this, a as [number]); };
  AudioBufferSourceNode.prototype.stop = function (...a: number[]) { if ((this.buffer?.duration ?? 0) > 0.2) w.__stops += 1; stop.apply(this, a as [number]); };
};
const clips = (page: Page) => page.evaluate(() => (window as never as { __clips: { seconds: number; peak: number }[] }).__clips);
test('Margot spricht mit ihrer Aufnahme, zeigt Namen und lässt sich unterbrechen', async ({ page }) => {
  await page.addInitScript(fakeVoice('ok')); await page.addInitScript(watchClips);
  await begin(page);
  await btn(page, 'Weiter').click(); await phase(page, 'QUESTION_PRESENT');
  const before = (await clips(page)).length;
  await expect.poll(async () => (await clips(page)).length).toBeGreaterThan(0);
  for (const c of await clips(page)) { expect(c.seconds).toBeLessThan(15); expect(c.peak).toBeGreaterThan(0.1); }
  await btn(page, /Vorlesen überspringen|Bedenkzeit starten/).click(); await phase(page, 'THINKING');
  await expect.poll(async () => (await clips(page)).length).toBeGreaterThan(before);
  await btn(page, 'Pause').click();
  expect(await page.evaluate(() => (window as never as { __stops: number }).__stops)).toBeGreaterThan(0);
  await btn(page, 'Weiterspielen').click();
  await note(page); await expect(page.locator('.bubble')).toContainText('Jonte');
  // Die Gerätestimme kommt bei mitgelieferten Fragen nie dazu.
  expect(await page.evaluate(() => (window as never as { __said: string[] }).__said)).toEqual([]);
});
test('Halbautomatik wartet, bis die Aufnahme zu Ende gesprochen ist', async ({ page }) => {
  await page.addInitScript(watchClips);
  await begin(page, { pace: 'semi', readOptions: false });
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', 'QUESTION_PRESENT', { timeout: 15_000 });
  const from = Date.now();
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', 'THINKING', { timeout: 20_000 });
  expect(Date.now() - from).toBeGreaterThan(1200);
});
test('Aufnahmen werden gespeichert und klingen auch ohne Netz', async ({ page, context }) => {
  await page.addInitScript(watchClips);
  await settings(page); await page.goto('./#/einstellungen');
  await expect(page.getByText('auf diesem Gerät gespeichert')).toBeVisible({ timeout: 20_000 });
  await context.setOffline(true); await page.reload();
  await btn(page, 'Ton testen').click();
  await expect.poll(async () => (await clips(page)).length).toBeGreaterThan(0);
});
test('fehlen die Aufnahmen, spricht die Gerätestimme', async ({ page }) => {
  await page.route('**/stimme/**', (r) => r.abort());
  await page.addInitScript(() => Object.defineProperty(navigator, 'serviceWorker', { value: undefined }));
  await page.addInitScript(fakeVoice('ok'));
  await begin(page);
  await btn(page, 'Weiter').click();
  const prompt = (await page.getByRole('heading', { level: 1 }).textContent())!;
  await expect.poll(() => page.evaluate(() => (window as never as { __said: string[] }).__said)).toContain(prompt);
});
test('T21: verweigertes Mikrofon führt zur Texteingabe', async ({ page }) => {
  await page.addInitScript(() => { const w = window as never as { SpeechRecognition: unknown; webkitSpeechRecognition: unknown }; w.SpeechRecognition = w.webkitSpeechRecognition = class { onerror?: (e: { error: string }) => void; onend?: () => void; start() { setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 50); } stop() {} abort() {} }; });
  await begin(page, { dictation: true });
  // Bis zu einer Frage mit Texteingabe spielen.
  for (let i = 0; i < 6; i++) {
    await toThinking(page); await note(page); await btn(page, 'Antwort eintragen').click();
    if (await page.locator('#answer').count()) break;
    await page.locator('.pick label').first().click(); await btn(page, 'Auswerten').click();
    await btn(page, 'Sofort auflösen').click(); await btn(page, 'Weiter').click(); await btn(page, /^Glauben/).click(); await btn(page, 'Nächste Frage').click();
  }
  await btn(page, 'Antwort einsprechen').click();
  await expect(page.getByText('Das Mikrofon ist nicht freigegeben. Tippe die Antwort ein.')).toBeVisible();
  await page.locator('#answer').fill('Test');
  await expect(btn(page, 'Auswerten')).toBeEnabled();
});
