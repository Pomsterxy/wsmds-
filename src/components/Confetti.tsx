import { useEffect, useRef } from 'react';
/** Einmaliger Konfettiregen, der sich nach wenigen Sekunden selbst beendet. */
export function Confetti({ colors, amount }: { colors: string[]; amount: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, g = c?.getContext('2d');
    if (!c || !g || !amount) return;
    const w = (c.width = innerWidth), h = (c.height = innerHeight);
    const bits = Array.from({ length: amount }, (_, i) => ({ x: Math.random() * w, y: -Math.random() * h * 0.7 - 20, s: 5 + Math.random() * 8, v: 2.2 + Math.random() * 3, a: Math.random() * 6, r: (Math.random() - 0.5) * 0.16, c: colors[i % colors.length]!, round: i % 4 === 0 }));
    let raf = 0; const t0 = performance.now(); let last = t0;
    const draw = (t: number) => {
      const dt = Math.min(3, (t - last) / 16.7); last = t;
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.max(0, Math.min(1, (6500 - (t - t0)) / 1200));
      for (const b of bits) {
        b.y += b.v * dt; b.x += Math.sin(b.a) * 0.9 * dt; b.a += b.r * dt;
        g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c;
        if (b.round) { g.beginPath(); g.arc(0, 0, b.s / 2, 0, 7); g.fill(); } else g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
        g.restore();
      }
      if (t - t0 < 6500) raf = requestAnimationFrame(draw); else g.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
