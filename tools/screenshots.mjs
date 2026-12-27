// Erzeugt die Bilder für die visuelle Abnahme. Voraussetzung: npm run build && npm run preview
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const out = process.argv[2] ?? 'docs/screenshots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
await Promise.all([['smartphone', 390, 844], ['desktop', 1280, 800], ['tablet', 820, 1180], ['quer', 844, 390], ['klein', 320, 568]].map(async ([n, width, height]) => {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2, locale: 'de-DE' });
  p.setDefaultTimeout(8000);
  await p.addInitScript(() => localStorage.getItem('finale.settings.v1') ?? localStorage.setItem('finale.settings.v1', JSON.stringify({ pace: 'manual', thinkingSeconds: 60 })));
  const s = async (x) => { await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${n}-${x}.jpg`, type: 'jpeg', quality: 78 }); };
  const c = (t) => p.getByRole('button', { name: t }).first().click();
  await p.goto('http://localhost:4173/'); await p.getByText('Offline bereit').waitFor(); await s('01-start');
  await p.goto('http://localhost:4173/#/einstellungen'); await s('09-einstellungen');
  await p.goto('http://localhost:4173/#/fragen'); await s('10-fragen');
  await p.goto('http://localhost:4173/#/'); await c('Finale starten'); await p.getByLabel('Name').nth(0).fill('Mara'); await p.getByLabel('Name').nth(1).fill('Jonte'); await s('02-vorbereitung');
  await c('Finale beginnen'); await s('03-intro'); await c(/Überspringen|Erste/);
  for (let i = 0; i < 8; i++) {
    await c('Weiter'); if (await p.getByRole('button', { name: 'Sicher spielen' }).count()) { if (i === 0) await s('04-risiko'); await c(i < 2 ? 'Risiko einsetzen' : 'Sicher spielen'); }
    if (i === 0) await s('05-frage'); await c(/Vorlesen|Bedenkzeit/); await c('Mara Antwort'); if (i === 0) await s('06-bedenkzeit'); await c('Jonte Antwort'); await c('Schnellwertung'); await c('Sofort');
    await p.getByRole('group', { name: 'Mara' }).getByLabel(i % 2 ? 'Falsch' : 'Richtig').check(); await p.getByRole('group', { name: 'Jonte' }).getByLabel(i % 3 ? 'Falsch' : 'Richtig').check();
    await c('Gemeinsam'); if (i === 0) await s('07-aufloesung'); await c('Wertung übernehmen'); if (i === 0) await s('07b-zwischenstand'); await c(/Nächste|Ergebnis|Weiter|Schätzfrage/);
  }
  await s('08-sieg');
}));
await b.close();
