/*
 * Musik und Effekte entstehen zur Laufzeit aus Oszillatoren und Rauschen. Aufgenommen ist nur Margots
 * Stimme, siehe moderator/recorded.ts.
 * Jeder Fehler wird abgefangen: Ohne Ton bleibt das Spiel vollständig bedienbar.
 */
export type Effect = 'intro' | 'question' | 'tick' | 'ready' | 'locked' | 'reveal' | 'correct' | 'wrong' | 'risk' | 'next' | 'win' | 'applause';
export type Bed = 'calm' | 'tension' | null;
export interface AudioLevels { on: boolean; master: number; effects: number; music: number }

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const BEDS: Record<'calm' | 'tension', { chords: number[][]; step: number; type: OscillatorType; gain: number }> = {
  calm: { chords: [[50, 57, 64, 69], [47, 54, 62, 66], [52, 59, 64, 71], [45, 57, 61, 66]], step: 4.2, type: 'sine', gain: 0.05 },
  tension: { chords: [[38, 45, 51], [38, 46, 51], [37, 45, 52], [38, 45, 53]], step: 2.4, type: 'triangle', gain: 0.055 },
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private limiter!: DynamicsCompressorNode;
  private master!: GainNode;
  private fx!: GainNode;
  private music!: GainNode;
  private duckNode!: GainNode;
  private broken = false;
  private levels: AudioLevels = { on: true, master: 0.7, effects: 0.8, music: 0.5 };
  private bed: Bed = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private nextAt = 0;
  private chord = 0;
  private bedNodes = new Set<{ osc: OscillatorNode; gain: GainNode }>();

  /** Muss aus einer Nutzeraktion heraus aufgerufen werden. */
  unlock() {
    if (this.broken) return;
    try {
      if (!this.ctx) {
        const c = new AudioContext();
        const limiter = this.limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -14; limiter.ratio.value = 12; limiter.attack.value = 0.003;
        this.master = c.createGain(); this.fx = c.createGain(); this.music = c.createGain(); this.duckNode = c.createGain();
        this.fx.connect(this.master); this.music.connect(this.duckNode); this.duckNode.connect(this.master);
        this.master.connect(limiter); limiter.connect(c.destination);
        this.ctx = c;
        this.apply();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    } catch { this.broken = true; }
  }
  /** Ausgang für Margots Stimme. Sie hängt nicht an der Lautstärke von Musik und Effekten. */
  voice(): { ctx: AudioContext; out: AudioNode } | null {
    this.unlock();
    return this.ctx && !this.broken ? { ctx: this.ctx, out: this.limiter } : null;
  }
  private safely(f: (c: AudioContext) => void) {
    if (!this.ctx || this.broken) return;
    try { f(this.ctx); } catch { /* Ton ist nie Voraussetzung für den Spielablauf. */ }
  }
  private apply() {
    this.safely((c) => {
      this.master.gain.setTargetAtTime(this.levels.on ? this.levels.master * 0.8 : 0, c.currentTime, 0.05);
      this.fx.gain.setTargetAtTime(this.levels.effects, c.currentTime, 0.05);
      this.music.gain.setTargetAtTime(this.levels.music, c.currentTime, 0.2);
    });
  }
  setLevels(l: AudioLevels) { this.levels = { ...l }; this.apply(); }
  duck(active: boolean) { this.safely((c) => this.duckNode.gain.setTargetAtTime(active ? 0.22 : 1, c.currentTime, active ? 0.08 : 0.5)); }

  private tone(f: number, at: number, dur: number, vol: number, type: OscillatorType = 'triangle', glide?: number) {
    this.safely((c) => {
      const o = c.createOscillator(); const g = c.createGain();
      const t = c.currentTime + at;
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.fx);
      o.start(t); o.stop(t + dur + 0.05);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    });
  }
  private clap(at: number, vol: number) {
    this.safely((c) => {
      const len = Math.floor(c.sampleRate * 0.035);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      const s = c.createBufferSource(); const f = c.createBiquadFilter(); const g = c.createGain();
      s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1400; f.Q.value = 0.8; g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(this.fx);
      s.start(c.currentTime + at);
      s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
    });
  }
  play(e: Effect) {
    if (!this.levels.on) return;
    const seq = (notes: number[], gap: number, dur: number, vol = 0.16, type: OscillatorType = 'triangle') => notes.forEach((n, i) => this.tone(hz(n), i * gap, dur, vol, type));
    switch (e) {
      case 'intro': seq([57, 62, 66, 73, 71], 0.17, 0.75); break;
      case 'question': seq([66, 73], 0.11, 0.4, 0.13); break;
      case 'tick': this.tone(hz(81), 0, 0.07, 0.07, 'sine'); break;
      case 'ready': this.tone(hz(69), 0, 0.18, 0.13, 'sine', hz(74)); break;
      case 'locked': seq([62, 69], 0.07, 0.3, 0.13); break;
      case 'reveal': this.tone(hz(45), 0, 1.6, 0.11, 'triangle', hz(57)); break;
      case 'correct': seq([69, 74, 78], 0.09, 0.45); break;
      case 'wrong': seq([58, 55], 0.16, 0.4, 0.11, 'sine'); break;
      case 'risk': this.tone(hz(50), 0, 0.45, 0.13, 'sawtooth', hz(62)); seq([74, 77], 0.12, 0.4, 0.1); break;
      case 'next': this.tone(hz(74), 0, 0.2, 0.08, 'sine', hz(66)); break;
      case 'win': [[62, 66, 69], [64, 67, 71], [66, 69, 74], [69, 74, 78, 81]].forEach((ch, i) => ch.forEach((n) => this.tone(hz(n), i * 0.24, i === 3 ? 1.6 : 0.34, 0.09))); break;
      case 'applause': for (let i = 0; i < 110; i++) { const t = Math.random() * 2.8; this.clap(t, 0.11 * (1 - t / 3.4)); } break;
    }
  }

  setBed(next: Bed) {
    if (this.bed === next) return;
    this.stopBed();
    this.bed = next;
    if (!next || !this.ctx) return;
    this.nextAt = this.ctx.currentTime + 0.1;
    this.chord = 0;
    const plan = () => this.safely((c) => {
      const b = BEDS[next];
      while (this.nextAt < c.currentTime + 1.5) {
        if (this.nextAt < c.currentTime) this.nextAt = c.currentTime + 0.05;
        for (const n of b.chords[this.chord % b.chords.length]!) this.bedNote(hz(n), this.nextAt, b.step * 1.25, b.gain, b.type);
        this.nextAt += b.step; this.chord += 1;
      }
    });
    plan();
    this.timer = setInterval(plan, 500);
  }
  private bedNote(f: number, t: number, dur: number, vol: number, type: OscillatorType) {
    this.safely((c) => {
      const osc = c.createOscillator(); const gain = c.createGain();
      osc.type = type; osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
      gain.gain.linearRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain); gain.connect(this.music);
      osc.start(t); osc.stop(t + dur + 0.05);
      const node = { osc, gain };
      this.bedNodes.add(node);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); this.bedNodes.delete(node); };
    });
  }
  private stopBed() {
    clearInterval(this.timer);
    this.bed = null;
    this.safely((c) => {
      for (const { osc, gain } of this.bedNodes) {
        gain.gain.cancelScheduledValues(c.currentTime);
        gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.15);
        try { osc.stop(c.currentTime + 0.8); } catch { /* bereits beendet */ }
      }
    });
  }
  /** Beendet Musik und laufende Effekte, etwa bei Pause oder beim Verlassen des Spiels. */
  silence() {
    this.stopBed();
    this.safely((c) => {
      const old = this.fx;
      old.gain.setTargetAtTime(0, c.currentTime, 0.05);
      setTimeout(() => old.disconnect(), 400);
      this.fx = c.createGain(); this.fx.gain.value = this.levels.effects; this.fx.connect(this.master);
    });
  }
  /** Für Tests und Diagnose. */
  get activeBed() { return this.bed; }
}
