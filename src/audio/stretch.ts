/** Ändert das Sprechtempo ohne die Tonhöhe: überlappende Fenster, jeweils dort angesetzt, wo die Welle am besten passt (WSOLA). */
export function stretchSamples(x: Float32Array, rate: number, sampleRate: number): Float32Array<ArrayBuffer> {
  const win = Math.round(sampleRate * 0.03) & ~1, hop = win / 2, seek = Math.round(sampleRate * 0.008);
  const out = new Float32Array(Math.ceil(x.length / rate) + win);
  const fade = Float32Array.from({ length: win }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win));
  let last = 0;
  for (let k = 0; k * hop < x.length / rate; k++) {
    const want = Math.round(k * hop * rate);
    let best = want;
    if (k > 0) {
      let top = -Infinity;
      const natural = last + hop;
      for (let p = Math.max(0, want - seek); p <= want + seek; p += 2) {
        let sum = 0;
        for (let i = 0; i < hop; i += 4) sum += (x[p + i] ?? 0) * (x[natural + i] ?? 0);
        if (sum > top) { top = sum; best = p; }
      }
    }
    for (let i = 0; i < win; i++) out[k * hop + i]! += (x[best + i] ?? 0) * (k === 0 && i < hop ? 1 : fade[i]!);
    last = best;
  }
  return out.slice(0, Math.ceil(x.length / rate));
}
export function stretch(ctx: AudioContext, b: AudioBuffer, rate: number): AudioBuffer {
  const y = stretchSamples(b.getChannelData(0), rate, b.sampleRate);
  const r = ctx.createBuffer(1, y.length, b.sampleRate);
  r.copyToChannel(y, 0);
  return r;
}
