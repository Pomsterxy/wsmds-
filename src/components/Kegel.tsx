export type KegelMood = 'idle' | 'greet' | 'think' | 'tension' | 'surprise' | 'approve' | 'comfort' | 'cheer' | 'farewell';
const INK = '#1d2547';
const MOUTH: Record<KegelMood, string> = {
  idle: 'M86 100q14 9 28 0', greet: 'M82 97q18 18 36 0', think: 'M90 104q10-5 18 0', tension: 'M90 103h20', surprise: 'M93 103a7 8 0 1014 0 7 8 0 10-14 0',
  approve: 'M82 97q18 18 36 0', comfort: 'M88 104q12-6 24 0', cheer: 'M80 95h40q-3 21-20 21T80 95z', farewell: 'M84 98q16 14 32 0',
};
/**
 * Kegel, der Moderator: ein Bühnenscheinwerfer im Jackett. Die Linse ist das Gesicht,
 * die Lichtklappen übernehmen die Rolle der Augenbrauen. Eigene Zeichnung.
 */
export function Kegel({ mood, speaking }: { mood: KegelMood; speaking: boolean }) {
  return (
    <svg className="kegel" data-mood={mood} data-speaking={speaking} viewBox="0 0 200 250" role="img" aria-label="Kegel, der Moderator">
      <defs><radialGradient id="lens" cx="45%" cy="38%"><stop offset="0" stopColor="#fffdf2" /><stop offset=".65" stopColor="#ffecb3" /><stop offset="1" stopColor="#ffd166" /></radialGradient></defs>
      <g className="k-body">
        <path d="M52 250c0-46 14-72 48-72s48 26 48 72z" fill="#5a63b8" />
        <path d="M84 179l16 34 16-34-16-6z" fill="#fff" />
        <path d="M84 179l16 40-13 8-15-41zM116 179l-16 40 13 8 15-41z" fill="#3a438f" />
        <path d="M100 189l-14-8v16zM100 189l14-8v16z" fill="#ef7b6c" /><circle cx="100" cy="189" r="4" fill="#cf5748" />
        <g className="k-arm k-arm-l"><path d="M60 206c-16 6-24 18-22 34" stroke="#4a53a6" strokeWidth="17" strokeLinecap="round" fill="none" /><circle cx="38" cy="240" r="11" fill="#fff" stroke={INK} strokeWidth="2.5" /></g>
        <g className="k-arm k-arm-r"><path d="M140 206c16 6 24 18 22 34" stroke="#4a53a6" strokeWidth="17" strokeLinecap="round" fill="none" /><circle cx="162" cy="240" r="11" fill="#fff" stroke={INK} strokeWidth="2.5" /></g>
      </g>
      <g className="k-head">
        <path d="M100 176v-12M44 88c0 44 20 78 56 78s56-34 56-78" stroke={INK} strokeWidth="7" fill="none" strokeLinecap="round" />
        <g className="k-flap k-flap-l"><path d="M50 60L22 44v84l28-16z" fill="#3a438f" /></g>
        <g className="k-flap k-flap-r"><path d="M150 60l28-16v84l-28-16z" fill="#3a438f" /></g>
        <g className="k-flap k-flap-t"><path d="M68 40L54 14h92l-14 26z" fill="#4a53a6" /></g>
        <circle cx="100" cy="86" r="55" fill="#2b3376" /><circle cx="100" cy="86" r="45" fill="url(#lens)" />
        <circle cx="44" cy="88" r="7" fill="#ef7b6c" /><circle cx="156" cy="88" r="7" fill="#ef7b6c" />
        <g className="k-eyes" fill={INK}><ellipse cx="82" cy="79" rx="5.5" ry="7.5" /><ellipse cx="118" cy="79" rx="5.5" ry="7.5" /></g>
        <path className="k-mouth" d={MOUTH[mood]} stroke={INK} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill={mood === 'cheer' || mood === 'surprise' ? INK : 'none'} />
        <ellipse className="k-talk" cx="100" cy="102" rx="11" ry="8" fill={INK} />
      </g>
    </svg>
  );
}
