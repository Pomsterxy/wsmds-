import type { ReactNode } from 'react';

const INK = '#1d2547', W = '#fff', L = '#c9c1f3', C = '#f08a72', M = '#7fd1b0', S = '#8db8f5', LAMP = '#ffd166';
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
/** Eigene Zeichnungen für die Themen des Grundpools. Eigene Kategorien bekommen den gefalteten Zettel. */
const ART: Record<string, ReactNode> = {
  Wissenschaft: <><path d="M62 22h36M68 24v40L34 126q-7 16 11 16h70q18 0 11-16L92 64V24" fill={W} stroke={INK} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" /><path d="M54 98h52l16 30q3 9-7 9H45q-10 0-7-9z" fill={M} /><circle cx="70" cy="116" r="7" fill={W} /><circle cx="92" cy="124" r="5" fill={W} /><circle cx="84" cy="84" r="6" fill={M} /><circle cx="76" cy="50" r="4" fill={M} /></>,
  Geografie: <><path d="M116 22a62 62 0 01-74 98" {...line} stroke={L} strokeWidth="8" /><path d="M80 128v14M52 144h56" {...line} stroke={L} strokeWidth="9" /><circle cx="76" cy="68" r="46" fill={S} /><path d="M50 34q20-12 28 0t-8 20-4 20-18 6-16-14 18-32zM92 58q18-8 27-2 4 26-14 44-16 4-14-14t1-28z" fill={M} /></>,
  Geschichte: <><path d="M28 50L80 18l52 32z" fill={C} /><path d="M26 50h108v14H26zM22 126h116v16H22z" fill={W} /><path d="M38 64h18v62H38zM71 64h18v62H71zM104 64h18v62h-18z" fill={L} /><path d="M47 70v50M80 70v50M113 70v50" stroke={W} strokeWidth="4" /></>,
  Natur: <><path d="M80 144V74" {...line} stroke={W} strokeWidth="8" /><path d="M80 96C40 98 24 76 22 44c36-2 58 14 58 52z" fill={M} /><path d="M80 76c-2-34 16-54 56-56 4 36-14 58-56 56z" fill={C} /><path d="M40 60l38 34M118 38L84 72" {...line} stroke={W} strokeWidth="4" /><path d="M36 144h88" {...line} stroke={L} strokeWidth="9" /></>,
  Kultur: <><path d="M56 40L80 16l24 24" {...line} stroke={L} strokeWidth="5" /><rect x="20" y="38" width="120" height="100" rx="6" fill={W} /><rect x="34" y="52" width="92" height="72" fill={S} /><path d="M34 124v-18l28-28 22 24 14-12 28 26v8z" fill={M} /><circle cx="102" cy="72" r="10" fill={C} /></>,
  Sport: <><circle cx="80" cy="80" r="60" fill={C} /><path d="M80 20v120M20 80h120M38 38q34 42 0 84M122 38q-34 42 0 84" {...line} stroke={INK} strokeWidth="6" /></>,
  Allgemeinwissen: <><path d="M80 18a42 42 0 00-24 76q8 7 8 16h32q0-9 8-16a42 42 0 00-24-76z" fill={LAMP} /><path d="M66 68l10 10v28M94 68L84 78" {...line} stroke={INK} strokeWidth="5" /><path d="M66 122h28M70 136h20" {...line} stroke={W} strokeWidth="9" /><path d="M20 58H10M150 58h-10M32 20l-7-7M128 20l7-7" {...line} stroke={L} strokeWidth="6" /></>,
  Musik: <><path d="M58 116V38l66-16v78" {...line} stroke={W} strokeWidth="10" /><path d="M58 56l66-16V22L58 38z" fill={W} /><ellipse cx="43" cy="118" rx="20" ry="15" transform="rotate(-18 43 118)" fill={C} /><ellipse cx="109" cy="102" rx="20" ry="15" transform="rotate(-18 109 102)" fill={S} /></>,
  Technik: <><path d="M80 14v132M14 80h132M33 33l94 94M127 33l-94 94" stroke={L} strokeWidth="24" strokeLinecap="round" /><circle cx="80" cy="80" r="50" fill={L} /><circle cx="80" cy="80" r="34" fill={W} /><path d="M86 58L68 84h12l-6 20 20-28H82z" fill={C} stroke={C} strokeWidth="3" strokeLinejoin="round" /></>,
  Gesellschaft: <><circle cx="38" cy="58" r="17" fill={M} /><path d="M10 124q0-42 28-42t28 42z" fill={M} /><circle cx="122" cy="58" r="17" fill={S} /><path d="M94 124q0-42 28-42t28 42z" fill={S} /><circle cx="80" cy="46" r="22" fill={W} /><path d="M42 138q0-60 38-60t38 60z" fill={W} /></>,
  Sprache: <><path d="M20 24h74q10 0 10 10v40q0 10-10 10H50L30 102V84H20q-10 0-10-10V34q0-10 10-10z" fill={W} /><path d="M66 70h74q10 0 10 10v40q0 10-10 10h-6v18l-20-18H66q-10 0-10-10V80q0-10 10-10z" fill={C} /><path d="M28 44h50M28 58h22" {...line} stroke={INK} strokeWidth="6" /><path d="M76 92h54M76 108h32" {...line} stroke={W} strokeWidth="6" /></>,
};
const OTHER = <g transform="rotate(-6 80 80)"><path d="M28 24h84l22 22v92H28z" fill={W} /><path d="M112 24v22h22z" fill={L} /><path d="M62 66c0-26 38-26 38-2 0 16-19 14-19 30" {...line} stroke={INK} strokeWidth="12" /><circle cx="81" cy="114" r="8" fill={INK} /></g>;

export function TopicArt({ topic }: { topic: string }) {
  return <svg className="topic-art" viewBox="0 0 160 160" aria-hidden="true">{ART[topic] ?? OTHER}</svg>;
}
