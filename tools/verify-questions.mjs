// Prüft jede Frage gegen den aktuellen Artikeltext der deutschsprachigen Wikipedia.
// Ergebnis: src/questions/base-questions.json und docs/QUESTION_EVIDENCE.md
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import source from './questions.source.mjs';

const CACHE = '.cache/wiki';
fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Entfernt die wichtigsten Wiki-Auszeichnungen, damit Belegmuster auf Fließtext treffen.
function plain(w) {
  let s = w.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '');
  s = s.replace(/\[\[(?:Datei|Bild|File|Kategorie):[^\]\n]*\]\]/gi, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');
  s = s.replace(/&nbsp;|\u00a0|\u202f|\u2009/g, ' ').replace(/'{2,}/g, '').replace(/<[^>]+>/g, '');
  return s.replace(/\{\{(?:nowrap|lang|laS|enS)\|(?:[a-z]{2}\|)?([^{}]*)\}\}/gi, '$1');
}
// Sammelabruf: 25 Artikel je Anfrage, schont den Server.
const articles = {};
async function loadAll(titles) {
  const file = `${CACHE}/articles.json`;
  if (fs.existsSync(file)) Object.assign(articles, JSON.parse(fs.readFileSync(file, 'utf8')));
  const need = [...new Set(titles)].filter((x) => !articles[x]);
  for (let i = 0; i < need.length; i += 25) {
    const chunk = need.slice(i, i + 25);
    const url = 'https://de.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=ids%7Ccontent&rvslots=main&format=json&formatversion=2&redirects=1&titles=' + encodeURIComponent(chunk.join('|'));
    for (let k = 0; k < 4; k++) {
      try {
        const out = execFileSync('curl', ['-sS', '--compressed', '-m', '30', '-A', 'finale-question-check/1.0', url], { encoding: 'utf8', maxBuffer: 2e8 });
        const query = JSON.parse(out).query;
        const map = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map((r) => [r.from, r.to]));
        const pages = new Map(query.pages.map((p) => [p.title, p]));
        for (const x of chunk) {
          let name = x;
          for (let h = 0; h < 4 && map.has(name); h++) name = map.get(name);
          const p = pages.get(name);
          if (p?.revisions || p?.missing) articles[x] = { title: name, missing: !!p.missing, revid: p.revisions?.[0]?.revid, text: plain(p.revisions?.[0]?.slots?.main?.content ?? '') };
        }
        break;
      } catch { await sleep(2500 * (k + 1)); }
    }
    fs.writeFileSync(file, JSON.stringify(articles));
    await sleep(800);
  }
}
const article = (x) => articles[x] ?? null;
await loadAll(source.map((x) => x.article));
const slug = (s) => s.normalize('NFKD').toLowerCase().replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '');
const today = process.env.VERIFY_DATE ?? new Date().toISOString().slice(0, 10);
const ok = [], bad = [], md = [];
const ids = new Set();
for (const s of source) {
  const a = article(s.article);
  const hit = a && !a.missing ? s.evidence.exec(a.text) : null;
  if (!hit) { bad.push(`${s.article}: ${s.prompt} [${!a ? 'nicht geladen' : a.missing ? 'Artikel fehlt' : 'Beleg nicht gefunden, ' + a.text.length + ' Zeichen'}]`); continue; }
  const from = Math.max(0, hit.index - 70), to = Math.min(a.text.length, hit.index + hit[0].length + 70);
  const excerpt = a.text.slice(from, to).replace(/\s+/g, ' ').trim();
  const id = 'fd-' + crypto.createHash('sha1').update(s.prompt).digest('hex').slice(0, 10);
  if (ids.has(id)) throw new Error('Doppelte Frage: ' + s.prompt);
  ids.add(id);
  const out = { id, type: s.type, category: s.category, difficulty: s.difficulty, prompt: s.prompt, correctAnswer: s.correctAnswer, acceptedVariants: s.acceptedVariants };
  if (s.type === 'multipleChoice') {
    out.options = [s.correctAnswer, ...s.wrong].map((text, i) => ({ id: 'abcd'[i], text }));
    out.acceptedOptionIds = ['a'];
  }
  if (s.unit) out.unit = s.unit;
  if (s.explanation) out.explanation = s.explanation;
  Object.assign(out, { sourceTitle: `Wikipedia: ${a.title}`, sourceUrl: `https://de.wikipedia.org/w/index.php?oldid=${a.revid}`, verifiedAt: today, sourceType: 'original-verified', status: 'verified', normalizedFingerprint: slug(s.prompt), createdAt: today, updatedAt: today });
  ok.push(out);
  md.push(`| ${id} | ${s.prompt.replace(/\|/g, '/')} | ${s.correctAnswer}${s.unit ? ' ' + s.unit : ''} | [${a.title}](${out.sourceUrl}) | ${excerpt.replace(/\|/g, '/')} |`);
}
fs.mkdirSync('src/questions', { recursive: true });
fs.writeFileSync('src/questions/base-questions.json', JSON.stringify(ok, null, 1) + '\n');
fs.writeFileSync('docs/QUESTION_EVIDENCE.md', `# Belege des Grundfragenpools\n\nAutomatisch erzeugt mit \`npm run questions:verify\` am ${today}. Jede Zeile zeigt die Artikelversion und die Textstelle, an der das Belegmuster gefunden wurde. Kurzzitate aus der deutschsprachigen Wikipedia, Lizenz CC BY-SA 4.0.\n\n| ID | Frage | Lösung | Quelle | Fundstelle |\n|---|---|---|---|---|\n${md.join('\n')}\n`);
console.log(`Belegt: ${ok.length} (davon Schätzfragen: ${ok.filter((x) => x.type === 'estimate').length}), ohne Beleg: ${bad.length}`);
bad.forEach((b) => console.log(' - ' + b));
