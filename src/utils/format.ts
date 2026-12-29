import type { Question } from '../questions/types';
export const formatNumber = (n: number, year = false) => (year ? String(n) : new Intl.NumberFormat('de-DE', { maximumFractionDigits: 6 }).format(n));
/** Jahreszahlen ohne Tausenderpunkt. */
const isYear = (q: Question) => /\bJahr\b/.test(q.prompt) && !q.unit;
export function formatAnswer(q: Question): string {
  const base = typeof q.correctAnswer === 'number' ? formatNumber(q.correctAnswer, isYear(q)) : q.correctAnswer;
  return q.unit ? `${base} ${q.unit}` : base;
}
export const optionText = (q: Question) => (q.options ?? []).map((o, i) => `${'ABCDEF'[i]}: ${o.text}.`).join(' ');
/** Die Reihenfolge wird je Partie gemischt, deshalb sind Buchstabe und Antwort eigene Aufnahmen. */
export const optionParts = (q: Question) => (q.options ?? []).flatMap((o, i) => [`${'ABCDEF'[i]}.`, `${o.text}.`]);
export const formatDate = (t: number) => new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(t);
export function download(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
