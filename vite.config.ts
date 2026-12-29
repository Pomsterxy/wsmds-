import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

/** Schreibt nach dem Build den Service Worker mit vollständiger Dateiliste und Inhalts-Hash. */
function serviceWorker(): Plugin {
  let dir = 'dist';
  return {
    name: 'finale-service-worker', apply: 'build',
    configResolved(c) { dir = c.build.outDir; },
    closeBundle() {
      if (!existsSync(dir)) return;
      const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js').map((f) => relative(dir, join(f.parentPath, f.name)).replaceAll('\\', '/')).sort();
      // Die Aufnahmen tragen ihren Inhalts-Hash im Namen und liegen in einem eigenen Cache, der Updates übersteht.
      const isVoice = (f: string) => f.startsWith('stimme/'), core = files.filter((f) => !isVoice(f));
      const template = readFileSync('src/pwa/sw.template.js', 'utf8');
      const hash = createHash('sha256').update(template);
      for (const f of files) { hash.update(f); if (!isVoice(f)) hash.update(readFileSync(join(dir, f))); }
      writeFileSync(join(dir, 'sw.js'), template.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(core)).replace('__VOICE__', JSON.stringify(files.filter(isVoice))));
    },
  };
}
export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
