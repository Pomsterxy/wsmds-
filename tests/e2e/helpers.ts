import { expect, type Page } from '@playwright/test';
import base from '../../src/questions/base-questions.json' with { type: 'json' };

export const QUESTIONS = base as { prompt: string; correctAnswer: string | number; type: string; id: string }[];
export const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name });
/** „Alles antippen“ macht den Ablauf in Tests vorhersehbar. */
export async function settings(p: Page, extra: Record<string, unknown> = {}) {
  await p.addInitScript((x) => { if (!localStorage.getItem('finale.settings.v1')) localStorage.setItem('finale.settings.v1', JSON.stringify(x)); }, { pace: 'manual', persona: 'professional', ...extra });
}
export async function begin(p: Page, extra: Record<string, unknown> = {}) {
  await settings(p, extra);
  await p.goto('./');
  await btn(p, 'Finale starten').click();
  await p.getByLabel('Name').nth(0).fill('Mara');
  await p.getByLabel('Name').nth(1).fill('Jonte');
  await btn(p, 'Finale beginnen').click();
  await btn(p, /Überspringen und starten|Erste Frage/).click();
}
export async function toThinking(p: Page, risk = false) {
  await btn(p, 'Weiter').click();
  const heading = p.getByRole('heading', { level: 1 });
  await expect(p.locator('.stage')).toHaveAttribute('data-phase', /STRATEGY_WINDOW|QUESTION_PRESENT/);
  if ((await p.locator('.stage').getAttribute('data-phase')) === 'STRATEGY_WINDOW') await btn(p, risk ? 'Risiko einsetzen' : 'Sicher spielen').click();
  await btn(p, /Vorlesen überspringen|Bedenkzeit starten/).click();
  return (await heading.textContent())!;
}
export async function note(p: Page) {
  await btn(p, /^Mara Antwort notiert/).click();
  await btn(p, /^Jonte Antwort notiert/).click();
}
export async function quickRound(p: Page, mara: boolean, jonte: boolean, risk = false) {
  await toThinking(p, risk);
  await note(p);
  await btn(p, 'Schnellwertung').click();
  await btn(p, 'Sofort auflösen').click();
  await p.getByRole('group', { name: 'Mara' }).getByLabel(mara ? 'Richtig' : 'Falsch').check();
  await p.getByRole('group', { name: 'Jonte' }).getByLabel(jonte ? 'Richtig' : 'Falsch').check();
  await btn(p, 'Gemeinsam bestätigen').click();
  await btn(p, 'Wertung übernehmen').click();
}
export const score = (p: Page, name: string) => p.getByRole('region', { name }).locator('.score b');
export const phase = (p: Page, x: string | RegExp) => expect(p.locator('.stage')).toHaveAttribute('data-phase', x);
export const next = (p: Page) => btn(p, /Nächste Frage|Ergebnis verkünden|Weiter zur Entscheidung/).click();
export const overflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
