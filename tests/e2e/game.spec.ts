import { expect, test } from '@playwright/test';
import { begin, btn, enter, judge, next, note, phase, QUESTIONS, quickRound, score, settings, toThinking } from './helpers';

test('T01 T12 T39 T44: ganze Partie bis zum Sieg, dann Revanche, ohne fremde Anfragen', async ({ page }) => {
  const foreign: string[] = [], errors: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173') && !/^(data|blob):/.test(r.url())) foreign.push(r.url()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await begin(page);
  // Jonte steht nach fünf Runden bei 4:3 und einer verlorenen Münze, dann entscheidet die Antwort sofort.
  for (const [j, m] of [[true, 'trust'], [true, true], [false, 'trust'], [true, false], [true, false]] as const) { await quickRound(page, j, m); await next(page); }
  await expect(score(page, 'Mara')).toHaveText('3');
  await expect(page.getByLabel('2 von 3 Münzen übrig')).toBeVisible();
  await quickRound(page, true, null);
  await phase(page, 'ROUND_SUMMARY');
  await expect(page.locator('.finish')).toHaveCount(0);
  await next(page);
  await phase(page, 'FINISH');
  await expect(page.getByRole('heading', { name: 'Jonte gewinnt' })).toBeVisible();
  await expect(score(page, 'Jonte')).toHaveText('5');
  await expect(page.getByText('Jonte hat 3-mal gezweifelt, davon 2-mal zu Recht.')).toBeVisible();
  await btn(page, 'Spielübersicht').click();
  await expect(page.locator('.overview > li')).toHaveCount(6);
  await btn(page, 'Schließen').click();
  await btn(page, 'Revanche').click();
  await expect(page.getByLabel('Name').nth(0)).toHaveValue('Mara');
  await expect(page.getByRole('group', { name: 'Wer ist Showmaster?' }).getByLabel('Jonte')).toBeChecked();
  await btn(page, 'Finale beginnen').click();
  await expect(score(page, 'Jonte')).toHaveText('0');
  await page.goBack();
  await page.goto('./#/verlauf');
  await expect(page.getByText('Jonte gewinnt nach Punkten')).toBeVisible();
  expect(foreign).toEqual([]);
  expect(errors).toEqual([]);
});

test('T13: letzte Münze verloren, der Showmaster gewinnt auch im Rückstand', async ({ page }) => {
  await settings(page, { coins: 1 });
  await begin(page);
  await expect(page.getByLabel('1 von 1 Münzen übrig')).toBeVisible();
  await quickRound(page, true, false); await next(page);
  await quickRound(page, true, true);
  await expect(page.getByLabel('0 von 1 Münzen übrig')).toBeVisible();
  await next(page);
  await expect(page.getByRole('heading', { name: 'Mara gewinnt' })).toBeVisible();
  await expect(score(page, 'Jonte')).toHaveText('2');
  await expect(page.getByText(/alle Münzen verloren/)).toBeVisible();
  await page.goto('./#/verlauf');
  await expect(page.getByText('Mara gewinnt durch verlorene Münzen')).toBeVisible();
});

test('Münzen lassen sich in der Vorbereitung wählen', async ({ page }) => {
  await settings(page);
  await page.goto('./#/vorbereitung');
  await page.getByLabel('2 Münzen').check();
  await btn(page, 'Finale beginnen').click();
  await expect(page.getByLabel('2 von 2 Münzen übrig')).toBeVisible();
});

test('T05 T06 T08: Bestätigung, Klärung, Ersatzfrage gibt die Münze zurück', async ({ page }) => {
  await begin(page);
  await toThinking(page);
  await btn(page, /^Mara Antwort notiert/).click();
  await phase(page, 'THINKING');
  await expect(btn(page, 'Auflösen')).toHaveCount(0);
  await btn(page, /^Jonte Antwort notiert/).click();
  await btn(page, 'Auflösen').click();
  await judge(page, 'Jonte', true);
  await expect(score(page, 'Jonte')).toHaveText('1');
  await btn(page, /^Anzweifeln/).click();
  await btn(page, 'Sofort auflösen').click();
  await btn(page, 'Wir werden uns nicht einig').click();
  await page.getByLabel('Mara stimmt zu').check();
  await expect(btn(page, 'Frage ersetzen')).toBeDisabled();
  await page.getByLabel('Jonte stimmt zu').check();
  await btn(page, 'Frage ersetzen').click();
  await phase(page, 'ROUND_PREPARE');
  await expect(page.getByLabel('3 von 3 Münzen übrig')).toBeVisible();
  await expect(score(page, 'Jonte')).toHaveText('0');
});

test('T07 T41: Antworten eintragen, anzweifeln, buchen, gemeinsam korrigieren', async ({ page }) => {
  await begin(page);
  const prompt = await toThinking(page);
  await note(page);
  await btn(page, 'Antwort eintragen').click();
  await expect(page.getByRole('heading', { name: 'Was steht auf dem Zettel von Jonte?' })).toBeVisible();
  await expect(page.getByText('Mara, dein Zettel bleibt verdeckt.')).toBeVisible();
  await enter(page, prompt, false);
  await phase(page, 'REVEAL');
  await btn(page, 'Weiter').click();
  await btn(page, /^Anzweifeln/).click();
  await expect(page.getByRole('heading', { name: 'Was steht auf dem Zettel von Mara?' })).toBeVisible();
  await enter(page, prompt, true);
  await expect(page.getByText('Jonte verliert eine Münze.')).toBeVisible();
  await btn(page, 'Weiter').dblclick();
  await phase(page, 'ROUND_SUMMARY');
  await expect(score(page, 'Mara')).toHaveText('1');
  await expect(page.getByLabel('2 von 3 Münzen übrig')).toBeVisible();
  await btn(page, 'Letzte Wertung korrigieren').click();
  const d = page.getByRole('dialog');
  await d.getByRole('group', { name: 'Antwort von Jonte' }).getByLabel('Richtig').check();
  await d.getByRole('group', { name: 'Antwort von Mara' }).getByLabel('Falsch').check();
  await d.getByLabel('Mara ist einverstanden').check();
  await expect(d.getByRole('button', { name: 'Korrektur übernehmen' })).toBeDisabled();
  await d.getByLabel('Jonte ist einverstanden').check();
  await d.getByRole('button', { name: 'Korrektur übernehmen' }).click();
  await expect(score(page, 'Mara')).toHaveText('0');
  await expect(score(page, 'Jonte')).toHaveText('1');
  await expect(page.getByLabel('3 von 3 Münzen übrig')).toBeVisible();
  await expect(page.getByText('gemeinsam korrigiert')).toBeVisible();
});

test('T03 T15 T16: Neuladen behält Frage, Punkte, Münzen und offene Entscheidung', async ({ page }) => {
  await begin(page);
  await quickRound(page, true, true);
  const pause = async () => { await btn(page, 'Pause').click(); await expect(page.getByText('Lokal gesichert.')).toBeVisible(); };
  const back = async () => { await page.reload(); await btn(page, 'Spiel fortsetzen').click(); await btn(page, 'Weiterspielen').click(); };
  await pause(); await back();
  await phase(page, 'ROUND_SUMMARY');
  await expect(score(page, 'Jonte')).toHaveText('1');
  await expect(page.getByLabel('2 von 3 Münzen übrig')).toBeVisible();
  await next(page);
  const prompt = await toThinking(page);
  await btn(page, /^Mara Antwort notiert/).click();
  await pause(); await back();
  await expect(page.getByRole('heading', { name: prompt })).toBeVisible();
  await expect(btn(page, /^Mara ist fertig/)).toBeVisible();
  await btn(page, /^Jonte Antwort notiert/).click();
  await btn(page, 'Auflösen').click();
  await judge(page, 'Jonte', true);
  await pause(); await back();
  await phase(page, 'DOUBT');
  await expect(score(page, 'Jonte')).toHaveText('2');
});

test('Partie nach den früheren Regeln: verständlicher Hinweis, neues Finale möglich', async ({ page }) => {
  await begin(page);
  await btn(page, 'Pause').click(); await expect(page.getByText('Lokal gesichert.')).toBeVisible();
  await btn(page, /Zum Start/).click();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('finale-das-duell'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('session', 'readwrite'), st = tx.objectStore('session');
    const c = st.openCursor(); c.onsuccess = () => { const k = c.result; if (k) { k.update({ ...k.value, schema: 1 }); k.continue(); } };
    await new Promise((r) => { tx.oncomplete = r; }); db.close();
  });
  await page.reload();
  await expect(page.getByText(/nach den früheren Regeln begonnen/)).toBeVisible();
  await expect(btn(page, 'Spiel fortsetzen')).toHaveCount(0);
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
  }, QUESTIONS.filter((q) => q.type !== 'estimate').slice(11).map((q) => q.id));
  await page.reload();
  await btn(page, 'Finale starten').click();
  await expect(page.getByText('Vorhanden sind')).toBeVisible();
  await expect(btn(page, 'Finale beginnen')).toBeDisabled();
});

test('T02: Figur und Farbe wählen, vergebene sind gesperrt', async ({ page }) => {
  await settings(page);
  await page.goto('./#/vorbereitung');
  await btn(page, 'Figur und Farbe von Spieler 1 ändern').click();
  const d = page.getByRole('dialog');
  await expect(d.getByLabel('Kaktus')).toBeDisabled();
  await expect(d.getByLabel('Mint')).toBeDisabled();
  await d.getByLabel('Eule').check();
  await d.getByLabel('Koralle').check();
  await d.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.locator('.setup-player').first()).toHaveAttribute('style', /#f29480/);
});

test('Halbautomatik: nach dem Zettelvergleich geht es ohne weiteren Tipp zur Entscheidung', async ({ page }) => {
  await begin(page, { pace: 'semi', speechOn: false });
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', 'THINKING', { timeout: 15_000 });
  await note(page);
  await btn(page, 'Auflösen').click();
  await btn(page, 'Sofort auflösen').click();
  await btn(page, 'Richtig').click();
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', 'DOUBT', { timeout: 25_000 });
  await expect(score(page, 'Jonte')).toHaveText('1');
});

test('Margot wendet sich der Person zu, die dran ist, und die Punktestrecke stimmt', async ({ page }) => {
  await begin(page);
  const margot = page.getByRole('img', { name: 'Margot, die Moderatorin' });
  await expect(margot).toHaveAttribute('data-look', 'front');
  await toThinking(page); await note(page);
  await btn(page, 'Auflösen').click();
  await expect(margot).toHaveAttribute('data-look', 'right');
  await judge(page, 'Jonte', true);
  await btn(page, /^Anzweifeln/).click();
  await expect(margot).toHaveAttribute('data-look', 'left');
  await judge(page, 'Mara', true);
  await expect(page.locator('.race')).toBeVisible();
  await expect.poll(() => page.locator('.race > div').first().evaluate((d) => {
    const mitte = (e: Element) => { const r = e.getBoundingClientRect(); return r.x + r.width / 2; };
    return Math.abs(mitte(d.querySelector('.avatar')!) - d.querySelector('i')!.getBoundingClientRect().right);
  })).toBeLessThan(6);
});
