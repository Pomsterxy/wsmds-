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
export async function toThinking(p: Page) {
  await btn(p, 'Weiter').click();
  await phase(p, 'QUESTION_PRESENT');
  await btn(p, /Vorlesen überspringen|Bedenkzeit starten/).click();
  return (await p.getByRole('heading', { level: 1 }).textContent())!;
}
export async function note(p: Page) {
  await btn(p, /^Mara Antwort notiert/).click();
  await btn(p, /^Jonte Antwort notiert/).click();
}
/** Bestätigt die Wertung einer Person. Die Auflösung davor wird übersprungen. */
export async function judge(p: Page, name: string, right: boolean) {
  await btn(p, 'Sofort auflösen').click();
  await p.getByRole('group', { name }).getByLabel(right ? 'Richtig' : 'Falsch').check();
  await btn(p, 'Gemeinsam bestätigen').click();
  await btn(p, 'Wertung übernehmen').click();
}
/** Mara ist Showmaster, Jonte fordert heraus. `mara`: 'trust' = geglaubt, sonst angezweifelt mit Ergebnis, null = Jonte gewinnt vorher. */
export async function quickRound(p: Page, jonte: boolean, mara: 'trust' | boolean | null) {
  await toThinking(p);
  await note(p);
  await btn(p, 'Auflösen').click();
  await judge(p, 'Jonte', jonte);
  if (mara === null) return;
  await phase(p, 'DOUBT');
  await btn(p, mara === 'trust' ? /^Glauben/ : /^Anzweifeln/).click();
  if (mara !== 'trust') await judge(p, 'Mara', mara);
}
/** Trägt eine Antwort in das offene Eingabefeld ein und wertet sie aus. */
export async function enter(p: Page, prompt: string, right: boolean) {
  const q = QUESTIONS.find((x) => x.prompt === prompt)!, solution = String(q.correctAnswer);
  if (q.type === 'multipleChoice') await p.locator('.pick label').filter(right ? { has: p.getByText(solution, { exact: true }) } : { hasNot: p.getByText(solution, { exact: true }) }).first().click();
  else await p.locator('#answer').fill(right ? solution : '99999');
  await btn(p, 'Auswerten').click();
  await btn(p, 'Sofort auflösen').click();
}
export const score = (p: Page, name: string) => p.getByRole('region', { name }).locator('.score b');
export const phase = (p: Page, x: string | RegExp) => expect(p.locator('.stage')).toHaveAttribute('data-phase', x);
export const next = (p: Page) => btn(p, /Nächste Frage|Ergebnis verkünden/).click();
export const overflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
