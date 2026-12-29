// Prüft jede Frage des Pools in der Bedenkzeit: Ist der ganze Fragetext ohne Scrollen zu sehen? Braucht einen laufenden "npm run preview".
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const raw = JSON.parse(readFileSync(new URL('../src/questions/base-questions.json', import.meta.url), 'utf8'));
const all = (Array.isArray(raw) ? raw : raw.questions).map((q) => ({ prompt: q.prompt, unit: q.unit, options: q.options?.map((o) => o.text ?? o) }));
const sizes = [[844, 390], [667, 375], [390, 844], [360, 640], [320, 568], [768, 1024], [1024, 768], [1280, 720], [1920, 1080]];
const browser = await chromium.launch();
const click = (p, name) => p.getByRole('button', { name }).first().click({ timeout: 9000 });
for (const [width, height] of sizes) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto('http://localhost:4173/#/vorbereitung');
  await click(p, 'Finale beginnen'); await click(p, /Überspringen/); await click(p, 'Weiter'); await click(p, /Vorlesen|Bedenkzeit/);
  await p.locator('.ready-grid').waitFor();
  const bad = await p.evaluate((qs) => {
    const card = document.querySelector('.card'); const h = card.querySelector('h1');
    card.querySelector('.options')?.remove(); card.querySelectorAll('.sub').forEach((n) => n.remove());
    const grid = document.querySelector('.actions'); const out = { frage: [], optionen: [] };
    // Ohne den Zeitbalken fehlte hier dessen Höhe, deshalb wird er bei ausgeschalteter Zeit nachgebildet.
    if (!grid.querySelector('.timer')) grid.insertAdjacentHTML('afterbegin', '<div class="timer"><span></span><b>60 s</b></div>');
    for (const q of qs) {
      h.textContent = q.prompt; h.dataset.long = q.prompt.length > 80;
      const extra = [];
      if (q.unit) { h.insertAdjacentHTML('afterend', '<p class="sub">Antwort in Einheit</p>'); extra.push(h.nextElementSibling); }
      if (q.options) { const ol = document.createElement('ol'); ol.className = 'options'; ol.innerHTML = q.options.map((o) => `<li><b>A</b><span>${o}</span></li>`).join(''); card.append(ol); extra.push(ol); }
      scrollTo(0, 0);
      const top = Math.min(grid.getBoundingClientRect().top, innerHeight);
      if (h.getBoundingClientRect().bottom > top) out.frage.push(q.prompt);
      if (q.options && card.querySelector('.options').lastElementChild.getBoundingClientRect().bottom > top) out.optionen.push(q.prompt);
      extra.forEach((n) => n.remove());
    }
    return out;
  }, all);
  console.log(`${width}×${height}: ${all.length} Fragen, Fragetext verdeckt: ${bad.frage.length}, Antworten erst nach Scrollen: ${bad.optionen.length}`, bad.frage.slice(0, 2));
  await ctx.close();
}
await browser.close();
