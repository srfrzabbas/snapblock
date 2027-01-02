import { memo, useEffect, useRef } from 'react';
import type { ThemeId } from '../game/types';
import heroBackdropImg from '../assets/images/hero_backdrop_midnight.webp';

interface AmbientBackdropProps {
  themeId: ThemeId;
  isFever: boolean;
  combo: number;
  isLight: boolean;
}

interface Orb {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  hue: string;
}

const BACKDROP_IMG = heroBackdropImg;

const THEME_ORB_COLORS: Record<ThemeId, string[]> = {
  midnight: ['#38BDF8', '#FBBF24', '#818CF8', '#FFFFFF'],
  emerald: ['#34D399', '#FCD34D', '#5EEAD4', '#FFFFFF'],
  obsidian: ['#F59E0B', '#E4E4E7', '#38BDF8', '#FFFFFF'],
  daylight: ['#0EA5E9', '#F59E0B', '#10B981', '#FFFFFF'],
};

/**
 * Layered atmospheric backdrop combining bespoke volumetric backdrop artwork,
 * theme-matched scrim grading, and 60fps floating luminous bokeh orbs + star glints.
 */
export const AmbientBackdrop = memo(function AmbientBackdrop({
  themeId,
  isFever,
  combo,
  isLight,
}: AmbientBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const feverRef = useRef(isFever);
  const comboRef = useRef(combo);
  const themeRef = useRef(themeId);
  const lightRef = useRef(isLight);

  feverRef.current = isFever;
  comboRef.current = combo;
  themeRef.current = themeId;
  lightRef.current = isLight;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const count = 26;
    const orbs: Orb[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 2 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 0.012,
      vy: -(0.008 + Math.random() * 0.02),
      alpha: 0.14 + Math.random() * 0.34,
      phase: (i * Math.PI * 2) / count,
      hue: THEME_ORB_COLORS[themeRef.current][i % 4],
    }));

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const fever = feverRef.current;
      const boost = fever ? 2.1 : 1 + Math.min(0.9, comboRef.current * 0.16);
      const palette = THEME_ORB_COLORS[themeRef.current];
      const light = lightRef.current;

      orbs.forEach((orb, idx) => {
        orb.x += orb.vx * dt * boost;
        orb.y += orb.vy * dt * boost;
        orb.phase += dt * (fever ? 3.4 : 1.5);

        if (orb.y < -0.06) {
          orb.y = 1.06;
          orb.x = Math.random();
        }
        if (orb.x < -0.06) orb.x = 1.06;
        if (orb.x > 1.06) orb.x = -0.06;

        const px = orb.x * cw;
        const py = orb.y * ch;
        const twinkle = 0.55 + 0.45 * Math.sin(orb.phase);
        const col = fever ? (idx % 2 === 0 ? '#FEF08A' : '#F59E0B') : palette[idx % palette.length];
        const alpha = orb.alpha * twinkle * (light ? 0.35 : fever ? 0.95 : 0.72);

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        if (!light) ctx.globalCompositeOperation = 'lighter';

        if (orb.r < 5) {
          // Crisp tiny 4-point star glint
          ctx.fillStyle = col;
          ctx.translate(px, py);
          ctx.beginPath();
          ctx.ellipse(0, 0, orb.r * 1.4, orb.r * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.ellipse(0, 0, orb.r * 1.4, orb.r * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Soft luminous bokeh orb
          const grad = ctx.createRadialGradient(px, py, 0, px, py, orb.r * 1.8);
          grad.addColorStop(0, col);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, orb.r * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Custom volumetric atmospheric artwork */}
      {!isLight && (
        <img
          src={BACKDROP_IMG}
          alt=""
          width={768}
          height={429}
          decoding="async"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
          style={{
            opacity: themeId === 'midnight' ? 0.56 : themeId === 'emerald' ? 0.34 : 0.28,
            filter:
              themeId === 'emerald'
                ? 'hue-rotate(-32deg) saturate(1.15)'
                : themeId === 'obsidian'
                  ? 'grayscale(0.75) contrast(1.05)'
                  : undefined,
          }}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      )}

      {/* Fever warm golden vignette wash */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: isFever ? 1 : 0,
          background:
            'radial-gradient(circle at 50% 48%, rgba(251,191,36,0.16) 0%, rgba(245,158,11,0.08) 48%, rgba(15,23,39,0) 82%)',
        }}
      />

      {/* Subtle floating luminous orbs and twinkling star glints */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Fine geometric grid mesh */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `radial-gradient(${isLight ? '#475569' : '#cbd5e1'} 1px, transparent 1px)`,
          backgroundSize: '28px 28px',
        }}
      />
    </div>
  );
});
