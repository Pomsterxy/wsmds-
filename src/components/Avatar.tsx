import type { ReactNode } from 'react';

export type AvatarMood = 'neutral' | 'focus' | 'happy' | 'sad' | 'cheer';
const INK = '#1d2547';
interface Shape { name: string; body: (c: string) => ReactNode; face: [number, number]; ink?: string }

/** Zwölf eigene Figuren aus einfachen Formen. Die Spielerfarbe färbt den Körper. */
export const AVATARS: Record<string, Shape> = {
  wolke: { name: 'Wolke', face: [60, 66], body: (c) => <><path d="M30 92a21 21 0 01-3-41 25 25 0 0146-15 22 22 0 0125 20 18 18 0 01-5 36z" fill={c} /><path d="M42 101l-4 9M60 101l-4 9M78 101l-4 9" stroke={INK} strokeWidth="4" strokeLinecap="round" /></> },
  kaktus: { name: 'Kaktus', face: [60, 56], body: (c) => <><path d="M38 88V44a22 22 0 0144 0v44z" fill={c} /><path d="M38 70H28a9 9 0 01-9-9v-8M82 62h9a9 9 0 009-9v-8" stroke={c} strokeWidth="13" strokeLinecap="round" fill="none" /><path d="M34 86h52l-6 25H40z" fill={INK} /><circle cx="60" cy="19" r="6" fill="#fff" stroke={INK} strokeWidth="3" /></> },
  pilz: { name: 'Pilz', face: [60, 82], body: (c) => <><path d="M41 58h38l5 44a9 9 0 01-9 9H45a9 9 0 01-9-9z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M10 64a50 47 0 01100 0c0 6-100 6-100 0z" fill={c} /><circle cx="38" cy="42" r="7" fill="#fff" /><circle cx="66" cy="30" r="8" fill="#fff" /><circle cx="88" cy="50" r="6" fill="#fff" /></> },
  geist: { name: 'Gespenst', face: [60, 52], body: (c) => <path d="M22 108V54a38 38 0 0176 0v54l-13-10-12 10-13-10-13 10-12-10z" fill={c} /> },
  stern: { name: 'Stern', face: [60, 63], body: (c) => <path d="M60 10l15 31 34 5-25 24 6 34-30-16-30 16 6-34L11 46l34-5z" fill={c} stroke={c} strokeWidth="8" strokeLinejoin="round" /> },
  robo: { name: 'Roboter', face: [60, 62], body: (c) => <><path d="M60 28V14" stroke={INK} strokeWidth="4" /><circle cx="60" cy="12" r="6" fill={INK} /><rect x="22" y="28" width="76" height="66" rx="12" fill={c} /><rect x="32" y="42" width="56" height="38" rx="8" fill="#fff" /><path d="M14 52v20M106 52v20M44 94v14M76 94v14" stroke={INK} strokeWidth="7" strokeLinecap="round" /></> },
  tropfen: { name: 'Tropfen', face: [60, 74], body: (c) => <><path d="M60 8c12 22 36 38 36 64a36 36 0 01-72 0c0-26 24-42 36-64z" fill={c} /><path d="M37 60c2-8 6-14 11-19" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" /></> },
  berg: { name: 'Berg', face: [58, 78], body: (c) => <><path d="M8 106L46 30l14 20 14-22 38 78z" fill={c} stroke={c} strokeWidth="6" strokeLinejoin="round" /><path d="M34 54l12-24 9 13-7 9-6-5zM66 42l8-14 11 23-8 1-4-7z" fill="#fff" /></> },
  eule: { name: 'Eule', face: [60, 50], body: (c) => <><path d="M24 24l18 9a50 50 0 0136 0l18-9-2 46a34 38 0 01-68 0z" fill={c} /><circle cx="46" cy="49" r="15" fill="#fff" /><circle cx="74" cy="49" r="15" fill="#fff" /><path d="M46 88c8 6 20 6 28 0" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" /></> },
  kanne: { name: 'Kanne', face: [58, 70], body: (c) => <><path d="M88 54c22-4 24 34-2 36" fill="none" stroke={c} strokeWidth="9" /><path d="M26 74C12 70 14 52 4 48" fill="none" stroke={c} strokeWidth="11" strokeLinecap="round" /><rect x="22" y="42" width="70" height="62" rx="26" fill={c} /><path d="M36 40h42" stroke={INK} strokeWidth="7" strokeLinecap="round" /><circle cx="57" cy="29" r="6" fill={INK} /></> },
  planet: { name: 'Planet', face: [60, 56], body: (c) => <><circle cx="60" cy="60" r="38" fill={c} /><path d="M24 74C2 84 4 94 34 88s72-32 78-46c3-8-8-8-18-5" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" /></> },
  fisch: { name: 'Fisch', face: [50, 58], body: (c) => <><path d="M84 60l28-24v48z" fill={c} stroke={c} strokeWidth="6" strokeLinejoin="round" /><ellipse cx="54" cy="60" rx="44" ry="33" fill={c} /><path d="M44 28c6-12 20-14 30-8l-6 14z" fill={INK} /></> },
};
export const AVATAR_IDS = Object.keys(AVATARS);
export const PLAYER_COLORS: readonly (readonly [string, string])[] = [
  ['#8db8f5', 'Himmelblau'], ['#f6a6ba', 'Rosa'], ['#7fd1b0', 'Mint'], ['#f8b878', 'Aprikose'], ['#bda8f3', 'Lavendel'], ['#a9cf6e', 'Lindgrün'], ['#f29480', 'Koralle'], ['#78cfdd', 'Türkis'],
];
const MOUTH: Record<AvatarMood, string> = { neutral: 'M-7 13q7 5 14 0', focus: 'M-5 15h10', happy: 'M-10 11q10 12 20 0', sad: 'M-8 18q8-8 16 0', cheer: 'M-10 10h20q-2 14-10 14t-10-14z' };

export function Avatar({ id, color, mood = 'neutral', size = 96 }: { id: string; color: string; mood?: AvatarMood; size?: number | string }) {
  const a = AVATARS[id] ?? AVATARS.wolke!;
  const eye = mood === 'cheer' || mood === 'happy';
  return (
    <svg className="avatar" data-mood={mood} viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
      <g className="avatar-body">
        {a.body(color)}
        <g transform={`translate(${a.face[0]} ${a.face[1]})`} stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
          {eye ? <path d="M-18 2q4-7 8 0M10 2q4-7 8 0" /> : <g className="avatar-eyes" fill={INK} stroke="none"><circle cx="-14" cy={mood === 'sad' ? 2 : 0} r="4.6" /><circle cx="14" cy={mood === 'sad' ? 2 : 0} r="4.6" /></g>}
          {mood === 'focus' && <path d="M-20-10l10 3M20-10l-10 3" strokeWidth="3.5" />}
          <path d={MOUTH[mood]} fill={mood === 'cheer' ? INK : 'none'} />
        </g>
      </g>
    </svg>
  );
}
