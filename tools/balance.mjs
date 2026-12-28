// Exakte Siegchancen im Finale (keine Stichprobe). Annahme: feste, unabhängige Trefferquoten.
// Der Herausforderer entscheidet nach der Auflösung bestmöglich, kennt aber nur die Trefferquote des Showmasters.
import { STANDARD_RULES as R } from '../src/game/rules.ts';
const T = R.targetPoints;
function odds(pS, pH, coins, play) {
  const memo = new Map();
  const V = (s, h, c) => { // Wahrscheinlichkeit, dass der Herausforderer gewinnt
    if (h >= T) return 1; if (s >= T || c === 0) return 0;
    const k = `${s}|${h}|${c}`; if (memo.has(k)) return memo.get(k);
    // x: Rückkehr zum selben Stand (falsch geantwortet, richtig gezweifelt). Danach zählt derselbe Wert erneut.
    const right = h + 1 >= T ? 1 : (() => { const trust = V(s + 1, h + 1, c), doubt = pS * V(s + 1, h + 1, c - 1) + (1 - pS) * V(s, h + 1, c); return play === 'nie' ? trust : play === 'immer' ? doubt : Math.max(trust, doubt); })();
    const trust = pH * right + (1 - pH) * V(s + 1, h, c);
    const doubt = (pH * right + (1 - pH) * pS * V(s + 1, h, c - 1)) / (1 - (1 - pH) * (1 - pS));
    const v = play === 'nie' ? trust : play === 'immer' ? doubt : Math.max(trust, doubt);
    memo.set(k, v); return v;
  };
  return V(0, 0, coins);
}
const pc = (x) => (x * 100).toFixed(0) + ' %';
console.log('| Trefferquote Showmaster | Trefferquote Herausforderer | 1 Münze | 2 Münzen | 3 Münzen |\n|---|---|---|---|---|');
for (const [a, b] of [[0.4, 0.4], [0.5, 0.5], [0.6, 0.6], [0.7, 0.7], [0.5, 0.6], [0.6, 0.5]]) console.log(`| ${pc(a)} | ${pc(b)} | ${[1, 2, 3].map((c) => pc(odds(a, b, c, 'best'))).join(' | ')} |`);
