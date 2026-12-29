import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { begin, btn, next, note, overflow, phase, quickRound, settings, toThinking } from './helpers';

/** Alle sichtbaren Bedienelemente der Szene müssen erreichbar und mindestens 44 px hoch sein. */
async function check(p: Page, where: string) {
  expect(await overflow(p), `${where}: Querscrollen`).toBeLessThanOrEqual(0);
  // Dialoge fahren als Blatt herein. Gemessen wird erst, wenn sie stehen.
  await p.evaluate(async () => { await Promise.all((document.querySelector('dialog[open]')?.getAnimations() ?? []).map((a) => a.finished)); });
  const bad = await p.evaluate(() => {
    const out: string[] = [];
    const root = document.querySelector('dialog[open]') ?? document.querySelector('.scene') ?? document.body;
    const bars = root.matches('.scene') ? [...document.querySelectorAll<HTMLElement>('.topbar button, .host button')] : [];
    for (const e of [...bars, ...root.querySelectorAll<HTMLElement>('button, .segments label, .options label')]) {
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      if (!r.width) continue;
      if (r.height < 43.5) out.push(`zu klein: ${e.textContent}`);
      if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`abgeschnitten: ${e.textContent}`);
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!hit || !(e.contains(hit) || hit.contains(e))) out.push(`verdeckt: ${e.textContent} durch ${hit?.className}`);
    }
    return out;
  });
  expect(bad, where).toEqual([]);
}
for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [844, 390], [667, 375], [1280, 720], [1920, 1080]] as const) {
  test(`T34: Ansichten bei ${w}×${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await settings(page);
    for (const r of ['', 'vorbereitung', 'einstellungen', 'fragen', 'regeln', 'verlauf']) { await page.goto(`./#/${r}`); await expect(page.locator('main')).toBeVisible(); expect(await overflow(page), r).toBeLessThanOrEqual(0); }
    await page.goto('./#/'); await begin(page, { thinkingSeconds: 60 });
    await check(page, 'Vorbereitung');
    await toThinking(page); await checkThinking(page); await check(page, 'Bedenkzeit');
    await note(page); await check(page, 'Gesperrt');
    await btn(page, 'Auflösen').click(); await btn(page, 'Sofort auflösen').click(); await check(page, 'Klärung');
    await btn(page, 'Richtig').click(); await check(page, 'Auflösung');
    await btn(page, 'Weiter').click(); await check(page, 'Entscheidung');
    await btn(page, /^Anzweifeln/).click(); await btn(page, 'Sofort auflösen').click(); await check(page, 'Klärung Showmaster');
    await btn(page, 'Falsch').click(); await btn(page, 'Weiter').click(); await check(page, 'Zwischenstand');
    await btn(page, 'Letzte Wertung korrigieren').click(); await check(page, 'Korrektur'); await btn(page, 'Abbrechen').click();
    await btn(page, 'Pause').click(); await check(page, 'Pause');
  });
}
/** Margot und beide Antwortflächen müssen in jeder Größe wirklich zu sehen sein. */
async function checkThinking(p: Page) {
  const r = await p.evaluate(() => {
    scrollTo(0, 0);
    const box = (q: string) => document.querySelector(q)!.getBoundingClientRect();
    const h = box('.host-figure'), g = box('.ready-grid'), scene = box('.scene');
    const hit = document.elementFromPoint(h.x + h.width / 2, h.y + h.height * 0.35);
    return { margot: !!hit?.closest('.host'), anteil: g.width / scene.width };
  });
  expect(r.margot, 'Margot ist verdeckt').toBe(true);
  expect(r.anteil, 'Antwortflächen füllen die Breite').toBeGreaterThan(0.9);
}
test('T35: Drehen behält Zustand und Eingabe', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await begin(page);
  const prompt = await toThinking(page);
  await btn(page, /^Mara Antwort notiert/).click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByRole('heading', { name: prompt })).toBeVisible();
  await expect(btn(page, /^Mara ist fertig/)).toBeVisible();
});
test('T36: eine Runde nur mit der Tastatur', async ({ page }) => {
  await settings(page);
  await page.goto('./');
  const press = async (name: string | RegExp, key = 'Enter') => {
    for (let i = 0; i < 70; i++) { await page.keyboard.press('Tab'); if (await btn(page, name).first().evaluate((e) => e === document.activeElement).catch(() => false)) { await page.keyboard.press(key); return; } }
    throw new Error(`${name} per Tastatur nicht erreichbar`);
  };
  await press('Finale starten'); await press('Finale beginnen'); await press(/Überspringen|Erste/); await press('Weiter'); await press(/Vorlesen|Bedenkzeit/);
  await press(/^Spieler 1 Antwort/); await press(/^Spieler 2 Antwort/); await press('Auflösen', 'Space'); await press('Sofort auflösen');
  await phase(page, 'CONFIRM');
  await press('Pause');
  await expect(page.getByRole('dialog')).toBeVisible();
});
for (const theme of ['light', 'dark'] as const) test(`T36: axe findet keine schweren Verstöße (${theme})`, async ({ page }) => {
  const axe = async (where: string) => { const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze(); expect(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]); };
  await settings(page, { reduceMotion: true, theme });
  for (const r of ['', 'vorbereitung', 'einstellungen', 'fragen', 'regeln']) { await page.goto(`./#/${r}`); await expect(page.locator('main')).toBeVisible(); await axe(r || 'start'); }
  await page.goto('./#/'); await begin(page);
  await btn(page, 'Weiter').click(); await btn(page, /Vorlesen|Bedenkzeit/).click(); await axe('Bedenkzeit');
  await note(page); await btn(page, 'Auflösen').click(); await btn(page, 'Sofort auflösen').click(); await axe('Klärung');
  await btn(page, 'Richtig').click(); await axe('Auflösung');
  await btn(page, 'Weiter').click(); await axe('Entscheidung'); await btn(page, /^Glauben/).click(); await axe('Zwischenstand'); await btn(page, 'Letzte Wertung korrigieren').click(); await axe('Korrektur'); await btn(page, 'Abbrechen').click();
  await btn(page, 'Pause').click(); await axe('Pause');
});
test('T37: reduzierte Bewegung ohne Animationen bis zum Sieg', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await begin(page);
  for (let i = 0; i < 5; i++) { await quickRound(page, false, 'trust'); expect(await page.evaluate(() => document.getAnimations().length)).toBe(0); await next(page); }
  await phase(page, 'FINISH');
  await expect(page.getByRole('heading', { name: 'Mara gewinnt' })).toBeVisible();
});
test('Helligkeit folgt dem Gerät und lässt sich festlegen', async ({ page }) => {
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  await page.emulateMedia({ colorScheme: 'dark' });
  await settings(page); await page.goto('./#/einstellungen');
  await expect(page.locator('main')).toBeVisible();
  expect(await theme()).toBe('dark');
  await page.emulateMedia({ colorScheme: 'light' }); await expect.poll(theme).toBe('light');
  await page.getByRole('radio', { name: 'Dunkel' }).check(); expect(await theme()).toBe('dark');
  await page.reload(); await expect(page.locator('main')).toBeVisible(); expect(await theme()).toBe('dark');
});
test('Dialog lässt sich am Telefon wegwischen und durch Tippen daneben schließen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await settings(page, { reduceMotion: true }); await page.goto('./#/vorbereitung');
  const dialog = page.getByRole('dialog'), open = () => btn(page, /^Figur und Farbe/).first().click();
  const drag = async (dy: number) => { const b = (await dialog.locator('header').boundingBox())!; await page.mouse.move(b.x + 120, b.y + 16); await page.mouse.down(); await page.mouse.move(b.x + 120, b.y + 16 + dy, { steps: 4 }); await page.mouse.up(); };
  await open(); await drag(40); await expect(dialog).toBeVisible();
  await drag(180); await expect(dialog).toBeHidden();
  await open(); await page.mouse.click(195, 12); await expect(dialog).toBeHidden();
  await begin(page); await btn(page, 'Pause').click(); await drag(180); await page.mouse.click(195, 12); await expect(dialog).toBeVisible();
});
test('Bildschirm bleibt beim Spielen an und wird in der Pause freigegeben', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { held: number }; w.held = 0;
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { w.held++; return { released: false, release: async () => { w.held--; } }; } } });
  });
  const held = () => page.evaluate(() => (window as unknown as { held: number }).held);
  await begin(page); await expect.poll(held).toBe(1);
  await btn(page, 'Pause').click(); await expect.poll(held).toBe(0);
  await btn(page, 'Weiterspielen').click(); await expect.poll(held).toBe(1);
});
