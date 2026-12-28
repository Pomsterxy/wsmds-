// Erzeugt die App-Icons aus einer eigenen Vektorzeichnung (gefalteter Zettel und Münze auf den Farben der beiden Kontrahenten).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const art = (scale) => `<g transform="translate(256 256) scale(${scale})"><path d="M-104 6h208v104h-208z" fill="#1d2547" opacity=".16" transform="rotate(-6) translate(6 12)"/><g transform="rotate(-6)"><path d="M-104-104H68l36 36v172h-208z" fill="#fff"/><path d="M68-104v36h36z" fill="#cbc4e6"/><path d="M-104 0h208" stroke="#d6d0ea" stroke-width="5"/><path d="M-34-34c0-46 70-46 70-2 0 30-34 28-34 58" fill="none" stroke="#1d2547" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/><circle cx="2" cy="62" r="15.500" fill="#1d2547"/></g><circle cx="88" cy="88" r="40" fill="#ffd166" stroke="#1d2547" stroke-width="11"/></g>`;
const svg = (r, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><clipPath id="c"><rect width="512" height="512" rx="${r}"/></clipPath><g clip-path="url(#c)"><rect width="512" height="512" fill="#8db8f5"/><path d="M286 0H512V512H226z" fill="#7fd1b0"/></g>${art(scale)}</svg>`;
mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon.svg', svg(112, 1.75));
const b = await chromium.launch();
for (const [name, size, r, scale] of [['icon-192', 192, 112, 1.75], ['icon-512', 512, 112, 1.75], ['maskable-512', 512, 0, 1.35], ['apple-touch-icon', 180, 0, 1.6]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(r, scale)}`);
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
}
await b.close();
