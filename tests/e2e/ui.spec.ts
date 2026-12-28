import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { begin, btn, next, note, overflow, phase, quickRound, settings, toThinking } from './helpers';

/** Alle sichtbaren Bedienelemente der Szene müssen erreichbar und mindestens 44 px hoch sein. */
async function check(p: Page, where: string) {
  expect(await overflow(p), `${where}: Querscrollen`).toBeLessThanOrEqual(0);
  const bad = await p.evaluate(() => {
    const out: string[] = [];
    const root = document.querySelector('dialog[open]') ?? document.querySelector('.scene') ?? document.body;
    for (const e of root.querySelectorAll<HTMLElement>('button, .segments label, .options label')) {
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
for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1280, 720], [1920, 1080]] as const) {
  test(`T34: Ansichten bei ${w}×${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await settings(page);
    for (const r of ['', 'vorbereitung', 'einstellungen', 'fragen', 'regeln', 'verlauf']) { await page.goto(`./#/${r}`); await expect(page.locator('main')).toBeVisible(); expect(await overflow(page), r).toBeLessThanOrEqual(0); }
    await page.goto('./#/'); await begin(page, { thinkingSeconds: 60 });
    await check(page, 'Vorbereitung');
    await toThinking(page); await check(page, 'Bedenkzeit');
    await note(page); await check(page, 'Gesperrt');
    await btn(page, 'Auflösen').click(); await btn(page, 'Sofort auflösen').click(); await check(page, 'Klärung');
    await page.getByRole('group', { name: 'Jonte' }).getByLabel('Richtig').check();
    await btn(page, 'Gemeinsam bestätigen').click(); await check(page, 'Auflösung');
    await btn(page, 'Wertung übernehmen').click(); await check(page, 'Entscheidung');
    await btn(page, /^Anzweifeln/).click(); await btn(page, 'Sofort auflösen').click(); await check(page, 'Klärung Showmaster');
    await page.getByRole('group', { name: 'Mara' }).getByLabel('Falsch').check(); await btn(page, 'Gemeinsam bestätigen').click(); await btn(page, 'Wertung übernehmen').click(); await check(page, 'Zwischenstand');
    await btn(page, 'Letzte Wertung korrigieren').click(); await check(page, 'Korrektur'); await btn(page, 'Abbrechen').click();
    await btn(page, 'Pause').click(); await check(page, 'Pause');
  });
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
test('T36: axe findet keine schweren Verstöße', async ({ page }) => {
  const axe = async (where: string) => { const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze(); expect(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]); };
  await settings(page, { reduceMotion: true });
  for (const r of ['', 'vorbereitung', 'einstellungen', 'fragen', 'regeln']) { await page.goto(`./#/${r}`); await expect(page.locator('main')).toBeVisible(); await axe(r || 'start'); }
  await page.goto('./#/'); await begin(page);
  await btn(page, 'Weiter').click(); await btn(page, /Vorlesen|Bedenkzeit/).click(); await axe('Bedenkzeit');
  await note(page); await btn(page, 'Auflösen').click(); await btn(page, 'Sofort auflösen').click(); await axe('Klärung');
  await page.getByRole('group', { name: 'Jonte' }).getByLabel('Richtig').check(); await btn(page, 'Gemeinsam bestätigen').click(); await axe('Auflösung');
  await btn(page, 'Wertung übernehmen').click(); await axe('Entscheidung'); await btn(page, /^Glauben/).click(); await axe('Zwischenstand'); await btn(page, 'Letzte Wertung korrigieren').click(); await axe('Korrektur'); await btn(page, 'Abbrechen').click();
  await btn(page, 'Pause').click(); await axe('Pause');
});
test('T37: reduzierte Bewegung ohne Animationen bis zum Sieg', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await begin(page);
  for (let i = 0; i < 5; i++) { await quickRound(page, false, 'trust'); expect(await page.evaluate(() => document.getAnimations().length)).toBe(0); await next(page); }
  await phase(page, 'FINISH');
  await expect(page.getByRole('heading', { name: 'Mara gewinnt' })).toBeVisible();
});
