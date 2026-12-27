// Erzeugt die App-Icons aus einer eigenen Vektorzeichnung (Kegels Kopf).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const art = (scale) => `<g transform="translate(256 262) scale(${scale}) translate(-100 -84)"><path d="M50 60L22 44v84l28-16z" fill="#3a438f"/><path d="M150 60l28-16v84l-28-16z" fill="#3a438f"/><path d="M68 40L54 14h92l-14 26z" fill="#5a63b8"/><circle cx="100" cy="86" r="55" fill="#2b3376"/><circle cx="100" cy="86" r="45" fill="#ffdf8c"/><circle cx="92" cy="76" r="30" fill="#fff3cf"/><g fill="#1d2547"><ellipse cx="82" cy="80" rx="6" ry="8"/><ellipse cx="118" cy="80" rx="6" ry="8"/></g><path d="M82 98q18 18 36 0" stroke="#1d2547" stroke-width="6" stroke-linecap="round" fill="none"/></g>`;
const svg = (r, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${r}" fill="#dcd4fa"/>${art(scale)}</svg>`;
mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon.svg', svg(112, 2.6));
const b = await chromium.launch();
for (const [name, size, r, scale] of [['icon-192', 192, 112, 2.6], ['icon-512', 512, 112, 2.6], ['maskable-512', 512, 0, 2], ['apple-touch-icon', 180, 0, 2.3]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(r, scale)}`);
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
}
await b.close();
