export type HostMood = 'idle' | 'greet' | 'read' | 'think' | 'tension' | 'surprise' | 'approve' | 'comfort' | 'cheer' | 'farewell';
/** Wohin Margot blickt: zur Person links, zur Person rechts oder geradeaus. */
export type HostLook = 'left' | 'right' | 'front';
type Pose = 'rest' | 'cards' | 'open' | 'chin' | 'up';

const INK = '#1d2547', SUIT = '#38449c', SUIT_DARK = '#283178', SKIN = '#efb795', SKIN_DARK = '#dd9c78', HAIR = '#c8452f', HAIR_DARK = '#a23522', LIPS = '#a8303a';
const MOUTH: Record<HostMood, string> = {
  idle: 'M108 122q12 6 25-2', greet: 'M105 118q15 15 30 0z', read: 'M110 122h20', think: 'M110 124q10-5 19-1', tension: 'M109 123h22', surprise: 'M114 122a6 7 0 1012 0 6 7 0 10-12 0',
  approve: 'M105 119q16 12 31-2', comfort: 'M110 124q10-6 20 0', cheer: 'M103 115h34q-3 18-17 18t-17-18z', farewell: 'M106 119q14 11 28 0',
};
/** Halb gesenkte Lider: Sie hat schon viele Bluffs gesehen. */
const LIDDED: HostMood[] = ['idle', 'read', 'think', 'tension', 'approve', 'comfort', 'farewell'];
/** Brauen links und rechts. Die hochgezogene rechte ist ihr Markenzeichen. */
const BROWS: Record<HostMood, [string, string]> = {
  idle: ['M88 76q10-6 20-2', 'M132 71q11-8 21-1'], greet: ['M88 72q10-8 20-3', 'M132 69q11-8 21-1'], read: ['M88 77q10-4 20 0', 'M132 77q10-4 20 0'], think: ['M88 79q10-3 20 2', 'M132 69q11-8 21-1'],
  tension: ['M88 76l20 5', 'M132 80q10-8 21-9'], surprise: ['M88 69q10-9 20-3', 'M132 66q10-6 20 3'], approve: ['M88 75q10-6 20-2', 'M132 69q11-8 21-1'], comfort: ['M88 79q8-6 20-8', 'M132 71q12 2 20 8'],
  cheer: ['M88 70q10-9 20-3', 'M132 67q10-6 20 3'], farewell: ['M88 75q10-6 20-2', 'M132 73q10-4 20 2'],
};
/** [Seite links, Seite rechts], wenn sie geradeaus schaut. */
const POSE: Record<HostMood, [Pose, Pose]> = {
  idle: ['rest', 'cards'], greet: ['open', 'cards'], read: ['rest', 'cards'], think: ['rest', 'chin'], tension: ['rest', 'cards'], surprise: ['open', 'open'], approve: ['open', 'cards'], comfort: ['open', 'cards'], cheer: ['up', 'up'], farewell: ['open', 'cards'],
};

const SLEEVE: Record<Pose, string> = { rest: 'M168 194q22 30 16 76', cards: 'M168 194q26 40 14 52l-36-8', open: 'M168 194q18 46 32 38l15-28', chin: 'M168 194q26 46 8 48l-22-54', up: 'M166 196l38-32 2-40' };
const HAND: Record<Pose, [number, number, number] | null> = { rest: null, cards: [139, 236, -80], open: [220, 194, 28], chin: [150, 176, -14], up: [207, 110, 4] };

/** Ein Arm, gezeichnet für die rechte Bildseite. Die linke entsteht durch Spiegelung. */
function Arm({ pose, left = false }: { pose: Pose; left?: boolean }) {
  const h = HAND[pose];
  return (
    <g transform={left ? 'matrix(-1 0 0 1 240 0)' : undefined}>
      <g className="h-arm" key={pose} data-pose={pose}>
        {pose === 'cards' && <g><path d="M92 200l48-7 7 42-48 8z" fill="#cbc4e6" /><path d="M88 205l48-7 7 42-48 8z" fill="#fff" /><path d="M96 215l30-4M98 224l22-3" stroke="#b5add6" strokeWidth="3" strokeLinecap="round" /></g>}
        <path d={SLEEVE[pose]} stroke={SUIT_DARK} strokeWidth="25" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {h && <g transform={`translate(${h[0]} ${h[1]}) rotate(${h[2]})`}>
          <path d="M-9 13h18" stroke="#fff" strokeWidth="7" />
          <path d="M-8 8v-9q0-7 8-7t8 7v9z" fill={SKIN} />
          {pose === 'cards' ? <path d="M-6-4v-5M0-6v-5M6-4v-5" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
            : pose === 'chin' ? <path d="M-4-5l-4-13M4-4h4" stroke={SKIN} strokeWidth="6.5" strokeLinecap="round" />
              : <path d="M-6-4l-5-13M0-6l0-16M6-4l5-13M8 3l10-6" stroke={SKIN} strokeWidth="5.5" strokeLinecap="round" />}
        </g>}
      </g>
    </g>
  );
}

/**
 * Margot, die Moderatorin: rostroter Bob, runde Brille, Moderationskarten. Eigene Zeichnung ohne reales Vorbild.
 * Ihre Haltung hat eine Aufgabe: Blick und offene Hand gehen zu der Person, die gerade dran ist.
 */
export function Host({ mood, look = 'front', speaking }: { mood: HostMood; look?: HostLook; speaking: boolean }) {
  let [l, r] = POSE[mood];
  if (look !== 'front' && mood !== 'cheer') [l, r] = look === 'left' ? ['open', 'cards'] : ['cards', 'open'];
  const open = mood === 'cheer' || mood === 'surprise' || mood === 'greet';
  return (
    <svg className="host-figure" data-mood={mood} data-look={look} data-speaking={speaking} viewBox="0 0 240 260" role="img" aria-label="Margot, die Moderatorin">
      <g className="h-body">
        {l === 'rest' && <Arm pose={l} left />}{r === 'rest' && <Arm pose={r} />}
        <path d="M52 262c-2-54 8-78 46-86h44c38 8 48 32 46 86z" fill={SUIT} />
        <path d="M100 172h40l-6 26-14 40-14-40z" fill="#fff" /><path d="M103 160h34v16q-17 9-34 0z" fill="#fff" />
        <path d="M100 174l20 74-10 14-28-62 10-3-7-12zM140 174l-20 74 10 14 28-62-10-3 7-12z" fill={SUIT_DARK} />
      </g>
      <g className="h-head">
        <path d="M66 98C58 44 82 20 122 20s62 26 54 80l5 42q-16 8-32 2H92q-18 6-32-3z" fill={HAIR_DARK} />
        <path d="M106 126h28v38q-14 9-28 0z" fill={SKIN_DARK} />
        <path d="M80 84q0-42 40-42t40 42v14c0 26-20 47-40 47S80 124 80 98z" fill={SKIN} />
        <path d="M70 118C58 58 78 26 122 24c44 2 58 36 50 94q-10-14-12-40-24-2-40-22-14 22-39 26-1 22-11 36z" fill={HAIR} />
        <path d="M92 44q12-10 28-11" stroke="#e36a4f" strokeWidth="5" strokeLinecap="round" fill="none" />
        <g className="h-face">
          <path d={BROWS[mood][0]} className="h-brow" stroke={HAIR_DARK} strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path d={BROWS[mood][1]} className="h-brow" stroke={HAIR_DARK} strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <circle cx="99" cy="92" r="14.5" fill="#fff" stroke={INK} strokeWidth="4" /><circle cx="141" cy="92" r="14.5" fill="#fff" stroke={INK} strokeWidth="4" /><path d="M113.500 90q6.500-4 13 0" stroke={INK} strokeWidth="4" fill="none" />
          <g className="h-eyes">{mood === 'cheer' ? <path d="M92 95q7-8 14 0M134 95q7-8 14 0" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" /> : <g className="h-pupils" fill={INK}><circle cx="99" cy="92" r="5.500" /><circle cx="141" cy="92" r="5.500" /></g>}</g>
          {LIDDED.includes(mood) && <path d="M88 86.500a12.500 12.500 0 0122 0zM130 86.500a12.500 12.500 0 0122 0z" fill={SKIN_DARK} />}
          <path d="M121 98l4 9-5 1" stroke={SKIN_DARK} strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path className="h-mouth" d={MOUTH[mood]} stroke={LIPS} strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" fill={open ? LIPS : 'none'} />
          <ellipse className="h-talk" cx="120" cy="122" rx="10" ry="7" fill={LIPS} />
        </g>
        <circle cx="75" cy="124" r="5" fill="#fff" /><circle cx="167" cy="124" r="5" fill="#fff" />
      </g>
      {l !== 'rest' && <Arm pose={l} left />}{r !== 'rest' && <Arm pose={r} />}
    </svg>
  );
}
