// Exakte Berechnung der Siegchancen nach acht Fragen (keine Stichprobe).
// Annahme: feste, unabhängige Trefferquoten; Risiko in den ersten bzw. letzten zwei Runden.
import { STANDARD_RULES as R } from '../src/game/rules.ts';
function odds(pT, pH, riskRounds) {
  let dist = new Map([[`${R.championStart}|${R.challengerStart}`, 1]]);
  for (let i = 0; i < R.regularRounds; i++) {
    const next = new Map();
    for (const [k, p] of dist) {
      const [t, h] = k.split('|').map(Number);
      for (const ct of [0, 1]) for (const ch of [0, 1]) {
        const w = p * (ct ? pT : 1 - pT) * (ch ? pH : 1 - pH);
        const risk = riskRounds.includes(i);
        const key = `${t + (ct ? R.pointsCorrect : 0)}|${Math.max(R.minimumScore, h + (risk ? (ch ? R.riskPointsCorrect : R.riskPointsWrong) : ch ? R.pointsCorrect : 0))}`;
        next.set(key, (next.get(key) ?? 0) + w);
      }
    }
    dist = next;
  }
  const o = { T: 0, H: 0, Gleich: 0 };
  for (const [k, p] of dist) { const [t, h] = k.split('|').map(Number); o[t > h ? 'T' : h > t ? 'H' : 'Gleich'] += p; }
  return o;
}
const pc = (x) => (x * 100).toFixed(1).replace('.', ',') + ' %';
console.log('| Trefferquote T | Trefferquote H | Risiko | Titelverteidiger | Herausforderer | Gleichstand |\n|---|---|---|---|---|---|');
for (const [a, b] of [[0.4, 0.4], [0.5, 0.5], [0.6, 0.6], [0.7, 0.7], [0.5, 0.6], [0.6, 0.5]]) for (const [name, r] of [['keins', []], ['Runde 1 und 2', [0, 1]], ['Runde 7 und 8', [6, 7]]]) {
  const o = odds(a, b, r); console.log(`| ${pc(a)} | ${pc(b)} | ${name} | ${pc(o.T)} | ${pc(o.H)} | ${pc(o.Gleich)} |`);
}
