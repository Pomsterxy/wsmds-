const PATHS = {
  pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z', back: 'M14 6l-6 6 6 6', close: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4.5 4.5L19 7',
  sound: 'M4 10v4h3l5 4V6L7 10zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11', mute: 'M4 10v4h3l5 4V6L7 10zM16 10l5 5M21 10l-5 5',
  mic: 'M12 4a2.5 2.5 0 00-2.5 2.5v5a2.5 2.5 0 005 0v-5A2.5 2.5 0 0012 4zM6 11a6 6 0 0012 0M12 17v3', replay: 'M5 12a7 7 0 107-7H8M11 2L8 5l3 3',
  crown: 'M4 18h16M4.5 15L3.5 7l5 4L12 5l3.5 6 5-4-1 8z', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', pen: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3', swap: 'M7 7h12l-3-3M17 17H5l3 3',
  book: 'M5 19V6a2 2 0 012-2h12v13H7a2 2 0 00-2 2zm0 0a2 2 0 002 2h12v-4', cards: 'M9 8h10v12H9zM5 16V4h10', clock: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4l3 2', sliders: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 6v4M9 14v4',
} as const;
export type IconName = keyof typeof PATHS;
/** Eigener Satz schlichter Liniensymbole. Rein dekorativ, Beschriftung steht immer daneben oder im aria-label. */
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
