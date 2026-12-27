import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'rect' | 'confetti';
}

interface Beam {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Ring {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface EffectsHandle {
  spawnCellShatter: (x: number, y: number, color: string, size: number) => void;
  spawnLineBeam: (x: number, y: number, w: number, h: number, color: string) => void;
  spawnShockwave: (x: number, y: number, maxRadius: number, color: string) => void;
  spawnText: (
    x: number,
    y: number,
    text: string,
    color?: string,
    scale?: number,
    subtext?: string,
  ) => void;
  spawnCelebration: (centerX: number, centerY: number) => void;
  clear: () => void;
}

const CONFETTI_COLORS = [
  '#FF7576',
  '#FBBF24',
  '#34D399',
  '#38BDF8',
  '#7398FF',
  '#E879F9',
  '#FFFFFF',
];

/**
 * Full-screen non-blocking HTML5 Canvas overlay running at 60fps for juicy
 * block shatters, row/column light sweeps, shockwaves, confetti, and score popups.
 */
export const EffectsCanvas = forwardRef<EffectsHandle>(function EffectsCanvas(
  _props,
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const beamsRef = useRef<Beam[]>([]);
  const ringsRef = useRef<Ring[]>([]);
  const textsRef = useRef<FloatingText[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const ensureLoop = () => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = null;
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      // Draw line beams
      beamsRef.current = beamsRef.current.filter((b) => {
        b.life += dt;
        const p = b.life / b.maxLife;
        if (p >= 1) return false;
        const alpha = (1 - p) * 0.65;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        const rx = b.w > b.h ? b.h * 0.25 : b.w * 0.25;
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(b.x, b.y, b.w, b.h, rx);
        } else {
          ctx.rect(b.x, b.y, b.w, b.h);
        }
        ctx.fill();
        ctx.restore();
        return true;
      });

      // Draw shockwave rings
      ringsRef.current = ringsRef.current.filter((r) => {
        r.life += dt;
        const p = r.life / r.maxLife;
        if (p >= 1) return false;
        const eased = 1 - Math.pow(1 - p, 3);
        const rad = r.maxRadius * eased;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.78;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });

      // Draw shattered block shards & confetti
      particlesRef.current = particlesRef.current.filter((pt) => {
        pt.life += dt;
        const p = pt.life / pt.maxLife;
        if (p >= 1) return false;
        pt.vy += pt.gravity * dt;
        pt.vx *= 0.985;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.vRot * dt;
        pt.alpha = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4;

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation);
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        if (pt.shape === 'confetti') {
          ctx.fillRect(-pt.size * 0.6, -pt.size * 0.28, pt.size * 1.2, pt.size * 0.56);
        } else {
          const s = pt.size * (1 - p * 0.35);
          ctx.fillRect(-s / 2, -s / 2, s, s);
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(-s / 2, -s / 2, s, s * 0.28);
        }
        ctx.restore();
        return true;
      });

      // Draw floating score & combo popups
      textsRef.current = textsRef.current.filter((t) => {
        t.life += dt;
        const p = t.life / t.maxLife;
        if (p >= 1) return false;
        t.y += t.vy * dt;
        t.vy *= 0.94;

        const popScale =
          p < 0.16 ? 0.6 + (p / 0.16) * 0.58 : p < 0.3 ? 1.18 - ((p - 0.16) / 0.14) * 0.18 : 1;
        const alpha = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;

        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.scale(t.scale * popScale, t.scale * popScale);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 28px "Outfit", system-ui, sans-serif';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(12, 18, 32, 0.88)';
        ctx.strokeText(t.text, 0, 0);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, 0, 0);

        if (t.subtext) {
          ctx.font = '700 13px "Outfit", system-ui, sans-serif';
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(12, 18, 32, 0.85)';
          ctx.strokeText(t.subtext, 0, -24);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(t.subtext, 0, -24);
        }

        ctx.restore();
        return true;
      });

      if (
        particlesRef.current.length > 0 ||
        beamsRef.current.length > 0 ||
        ringsRef.current.length > 0 ||
        textsRef.current.length > 0
      ) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useImperativeHandle(ref, () => ({
    spawnCellShatter(x, y, color, size) {
      const count = 6;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.7;
        const speed = 110 + Math.random() * 190;
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * size * 0.45,
          y: y + (Math.random() - 0.5) * size * 0.45,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 90,
          size: Math.max(5, size * (0.22 + Math.random() * 0.16)),
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 14,
          color,
          alpha: 1,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.24,
          gravity: 560,
          shape: 'rect',
        });
      }
      ensureLoop();
    },

    spawnLineBeam(x, y, w, h, color) {
      beamsRef.current.push({
        x,
        y,
        w,
        h,
        color,
        life: 0,
        maxLife: 0.28,
      });
      ensureLoop();
    },

    spawnShockwave(x, y, maxRadius, color) {
      ringsRef.current.push({
        x,
        y,
        radius: 0,
        maxRadius,
        color,
        life: 0,
        maxLife: 0.36,
      });
      ensureLoop();
    },

    spawnText(x, y, text, color = '#FFFFFF', scale = 1, subtext) {
      textsRef.current.push({
        x,
        y,
        vy: -95,
        text,
        subtext,
        color,
        life: 0,
        maxLife: 0.96,
        scale,
      });
      ensureLoop();
    },

    spawnCelebration(centerX, centerY) {
      for (let i = 0; i < 42; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
        const speed = 220 + Math.random() * 340;
        particlesRef.current.push({
          x: centerX + (Math.random() - 0.5) * 80,
          y: centerY + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 8 + Math.random() * 6,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 16,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          alpha: 1,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.65,
          gravity: 480,
          shape: 'confetti',
        });
      }
      ensureLoop();
    },

    clear() {
      particlesRef.current = [];
      beamsRef.current = [];
      ringsRef.current = [];
      textsRef.current = [];
    },
  }));

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-50"
      aria-hidden="true"
    />
  );
});
