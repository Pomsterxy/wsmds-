// Erzeugt die Bilder für die visuelle Abnahme, mit „dunkel“ als zweitem Argument im dunklen Design. Voraussetzung: npm run build && npm run preview
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const out = process.argv[2] ?? 'docs/screenshots';
mkdirSync(out, { recursive: true });
const colorScheme = process.argv[3] === 'dunkel' ? 'dark' : 'light';
const b = await chromium.launch();
await Promise.all([['smartphone', 390, 844], ['desktop', 1280, 800], ['tablet', 820, 1180], ['quer', 844, 390], ['klein', 320, 568]].map(async ([n, width, height]) => {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2, locale: 'de-DE', colorScheme });
  p.setDefaultTimeout(8000);
  await p.addInitScript(() => localStorage.getItem('finale.settings.v1') ?? localStorage.setItem('finale.settings.v1', JSON.stringify({ pace: 'manual', thinkingSeconds: 60 })));
  const s = async (x) => { await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${n}-${x}.jpg`, type: 'jpeg', quality: 78 }); };
  const c = (t) => p.getByRole('button', { name: t }).first().click();
  await p.goto('http://localhost:4173/'); await p.getByText('Offline bereit').waitFor(); await s('01-start');
  await p.goto('http://localhost:4173/#/einstellungen'); await s('09-einstellungen');
  await p.goto('http://localhost:4173/#/fragen'); await s('10-fragen');
  await p.goto('http://localhost:4173/#/regeln'); await s('11-regeln');
  await p.goto('http://localhost:4173/#/'); await c('Finale starten'); await p.getByLabel('Name').nth(0).fill('Mara'); await p.getByLabel('Name').nth(1).fill('Jonte'); await s('02-vorbereitung');
  await c('Finale beginnen'); await s('03-intro'); await c(/Überspringen|Erste/);
  const judge = async (_name, right, shot) => { await c('Sofort'); if (shot) await s('07a-klaerung'); await c(right ? 'Richtig' : 'Falsch'); if (shot) await s('07-aufloesung'); await c('Weiter'); };
  for (const [i, [jonte, mara]] of [[true, true], [true, 'trust'], [false, 'trust'], [true, false], [true, 'trust'], [true, null]].entries()) {
    if (i === 0) await s('04-runde'); await c('Weiter'); if (i === 0) await s('05-frage'); await c(/Vorlesen|Bedenkzeit/); await c('Mara Antwort'); if (i === 0) await s('06-bedenkzeit'); await c('Jonte Antwort');
    if (i === 0) await s('06b-antworten'); await c(/^Auflösen/); await judge('Jonte', jonte, i === 0);
    if (mara !== null) { if (i === 0) await s('07b-entscheidung'); await c(mara === 'trust' ? /^Glauben/ : /^Anzweifeln/); if (mara !== 'trust') await judge('Mara', mara); }
    if (i === 0) await s('07c-zwischenstand'); await c(/Nächste|Ergebnis/);
  }
  await s('08-sieg');
}));
await b.close();
