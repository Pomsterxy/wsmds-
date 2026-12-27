import { expect, test } from '@playwright/test';
import { begin, btn, next, note, phase, QUESTIONS, quickRound, score, settings, toThinking } from './helpers';

test('T01 T12 T39 T44: ganze Partie bis zum Sieg, dann Revanche, ohne fremde Anfragen', async ({ page }) => {
  const foreign: string[] = [], errors: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173') && !/^(data|blob):/.test(r.url())) foreign.push(r.url()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await begin(page);
  for (let i = 0; i < 8; i++) { await quickRound(page, true, i < 3, i < 2); if (i === 7) await expect(page.locator('.finish')).toHaveCount(0); await next(page); }
  await phase(page, 'FINISH');
  await expect(page.getByRole('heading', { name: 'Mara gewinnt' })).toBeVisible();
  await expect(score(page, 'Mara')).toHaveText('18');
  await expect(score(page, 'Jonte')).toHaveText('8');
  await expect(page.getByText('Jonte ging 2 Mal ins Risiko, davon 2 Mal mit Erfolg.')).toBeVisible();
  await btn(page, 'Spielübersicht').click();
  await expect(page.locator('.overview > li')).toHaveCount(8);
  await btn(page, 'Schließen').click();
  await btn(page, 'Revanche').click();
  await expect(page.getByLabel('Name').nth(0)).toHaveValue('Mara');
  await expect(page.getByRole('group', { name: 'Wer verteidigt den Titel?' }).getByLabel('Jonte')).toBeChecked();
  await btn(page, 'Finale beginnen').click();
  await expect(score(page, 'Jonte')).toHaveText('2');
  await expect(score(page, 'Mara')).toHaveText('0');
  await page.goBack();
  await page.goto('./#/verlauf');
  await expect(page.getByText('Mara gewinnt nach Punkten')).toBeVisible();
  expect(foreign).toEqual([]);
  expect(errors).toEqual([]);
});

test('T13 T14: Gleichstand, gleiche Abweichung, dann Entscheidung per Schätzfrage', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await begin(page);
  for (let i = 0; i < 8; i++) { await quickRound(page, false, i === 0); await next(page); }
  await phase(page, 'TIEBREAK');
  await btn(page, 'Zur Schätzfrage').click();
  for (const [a, b] of [[7, -7], [3, 1]] as const) {
    const prompt = await toThinking(page);
    const answer = Number(QUESTIONS.find((q) => q.prompt === prompt)!.correctAnswer);
    await note(page);
    await expect(btn(page, 'Schnellwertung')).toHaveCount(0);
    await btn(page, 'Antworten eintragen').click();
    for (const d of [a, b]) { await page.locator('#answer').fill(String(Number((answer + d).toFixed(4))).replace('.', ',')); await btn(page, /^(Eintragen|Auswerten)$/).click(); }
    await btn(page, 'Sofort auflösen').click();
    await btn(page, 'Wertung übernehmen').click();
    await next(page);
  }
  await expect(page.getByRole('heading', { name: 'Jonte gewinnt' })).toBeVisible();
});

test('T05 T06 T08: Bestätigung, verdeckte Eingabe, Klärung, Ersatzfrage', async ({ page }) => {
  await begin(page);
  await toThinking(page, true);
  await btn(page, /^Mara Antwort notiert/).click();
  await phase(page, 'THINKING');
  await expect(btn(page, 'Antworten eintragen')).toHaveCount(0);
  await btn(page, /^Jonte Antwort notiert/).click();
  await btn(page, 'Schnellwertung').click();
  await btn(page, 'Sofort auflösen').click();
  await expect(btn(page, 'Gemeinsam bestätigen')).toBeDisabled();
  await btn(page, 'Wir werden uns nicht einig').click();
  await page.getByLabel('Mara stimmt zu').check();
  await expect(btn(page, 'Frage ersetzen')).toBeDisabled();
  await page.getByLabel('Jonte stimmt zu').check();
  await btn(page, 'Frage ersetzen').click();
  await phase(page, 'ROUND_PREPARE');
  await expect(page.getByLabel('2 von 2 Risiko-Aktionen übrig')).toBeVisible();
});

test('T07 T41: Antworten eintragen, auswerten, buchen, gemeinsam korrigieren', async ({ page }) => {
  await begin(page);
  const prompt = await toThinking(page);
  const q = QUESTIONS.find((x) => x.prompt === prompt)!;
  await note(page);
  await btn(page, 'Antworten eintragen').click();
  if (q.type === 'multipleChoice') await page.locator('.pick label', { hasText: String(q.correctAnswer) }).first().click(); else await page.locator('#answer').fill(String(q.correctAnswer));
  await btn(page, 'Eintragen').click();
  await expect(page.locator('main')).not.toContainText(`„${q.correctAnswer}“`);
  await expect(page.getByText('bleibt bis zur Auswertung verdeckt')).toBeVisible();
  if (q.type === 'multipleChoice') await page.locator('.pick label').filter({ hasNotText: String(q.correctAnswer) }).first().click(); else await page.locator('#answer').fill('99999');
  await btn(page, 'Auswerten').click();
  await btn(page, 'Sofort auflösen').click();
  await phase(page, 'REVEAL');
  await btn(page, 'Wertung übernehmen').dblclick();
  await phase(page, 'ROUND_SUMMARY');
  await expect(score(page, 'Mara')).toHaveText('4');
  await btn(page, 'Letzte Wertung korrigieren').click();
  const d = page.getByRole('dialog');
  await d.getByRole('group', { name: 'Mara' }).getByLabel('Falsch').check();
  await d.getByRole('group', { name: 'Jonte' }).getByLabel('Richtig').check();
  await d.getByLabel('Mara ist einverstanden').check();
  await expect(d.getByRole('button', { name: 'Korrektur übernehmen' })).toBeDisabled();
  await d.getByLabel('Jonte ist einverstanden').check();
  await d.getByRole('button', { name: 'Korrektur übernehmen' }).click();
  await expect(score(page, 'Mara')).toHaveText('2');
  await expect(score(page, 'Jonte')).toHaveText('2');
  await expect(page.getByText('gemeinsam korrigiert')).toBeVisible();
});

test('T03 T15 T16: Neuladen behält Frage, Punkte und Risiko', async ({ page }) => {
  await begin(page);
  await quickRound(page, true, true, true);
  await expect(score(page, 'Jonte')).toHaveText('3');
  const back = async () => { await page.reload(); await btn(page, 'Spiel fortsetzen').click(); await btn(page, 'Weiterspielen').click(); };
  await btn(page, 'Pause').click(); await expect(page.getByText('Lokal gesichert.')).toBeVisible();
  await back();
  await phase(page, 'ROUND_SUMMARY');
  await expect(score(page, 'Jonte')).toHaveText('3');
  await expect(page.getByLabel('1 von 2 Risiko-Aktionen übrig')).toBeVisible();
  await next(page);
  const prompt = await toThinking(page);
  await btn(page, /^Mara Antwort notiert/).click();
  await btn(page, 'Pause').click(); await expect(page.getByText('Lokal gesichert.')).toBeVisible();
  await back();
  await expect(page.getByRole('heading', { name: prompt })).toBeVisible();
  await expect(btn(page, /^Mara ist fertig/)).toBeVisible();
});

test('T18: Uhr steht in der Pause; Zeitende fragt nach', async ({ page }) => {
  await page.clock.install();
  await begin(page, { thinkingSeconds: 30 });
  await toThinking(page);
  await page.clock.runFor(10_000);
  await btn(page, 'Pause').click();
  await expect(page.getByText(/Restliche Bedenkzeit: (19|20|21) Sekunden/)).toBeVisible();
  await page.clock.runFor(60_000);
  await expect(page.getByText(/Restliche Bedenkzeit: (19|20|21) Sekunden/)).toBeVisible();
  await btn(page, 'Weiterspielen').click();
  await page.clock.runFor(22_000);
  await expect(page.getByText('Die Bedenkzeit ist um.')).toBeVisible();
  await phase(page, 'THINKING');
  await btn(page, '15 Sekunden mehr').click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.clock.runFor(16_000);
  await btn(page, 'Abgabe beenden').click();
  await phase(page, 'ANSWERS_LOCKED');
});

test('T40: Abbruch ohne Sieger und ohne Fortsetzung', async ({ page }) => {
  await begin(page);
  await btn(page, 'Pause').click();
  await btn(page, 'Partie abbrechen').click();
  await btn(page, 'Partie abbrechen').click();
  await expect(page.getByText('Es gibt keinen Sieger.', { exact: true })).toBeVisible();
  await btn(page, 'Zum Start').click();
  await expect(btn(page, 'Finale starten')).toBeVisible();
});

test('F-18: Halbautomatik führt ohne Klick bis zur Bedenkzeit', async ({ page }) => {
  await begin(page, { pace: 'semi' });
  await btn(page, 'Sicher spielen').click({ timeout: 10_000 });
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', 'THINKING', { timeout: 20_000 });
});

test('T24: ohne genug Fragen kein Start', async ({ page }) => {
  await settings(page);
  await page.goto('./');
  await expect(btn(page, 'Finale starten')).toBeVisible();
  await page.evaluate(async (ids) => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('finale-das-duell'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('overrides', 'readwrite'); ids.forEach((id) => tx.objectStore('overrides').put({ id, status: 'disabled' }));
    await new Promise((r) => { tx.oncomplete = r; }); db.close();
  }, QUESTIONS.filter((q) => q.type === 'estimate').map((q) => q.id));
  await page.reload();
  await btn(page, 'Finale starten').click();
  await expect(page.getByText('Vorhanden sind')).toBeVisible();
  await expect(btn(page, 'Finale beginnen')).toBeDisabled();
});
