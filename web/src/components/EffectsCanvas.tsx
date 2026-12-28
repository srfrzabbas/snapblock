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
  shape: 'rect' | 'confetti' | 'spark';
}

interface FlashBurst {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ScreenFlash {
  color: string;
  peakAlpha: number;
  life: number;
  maxLife: number;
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

interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  seed: number;
}

export interface EffectsHandle {
  spawnCellShatter: (x: number, y: number, color: string, size: number) => void;
  spawnFlashExplosion: (
    x: number,
    y: number,
    color: string,
    size: number,
    intensity?: number,
  ) => void;
  spawnLightningArc: (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color?: string,
  ) => void;
  spawnScreenFlash: (peakAlpha?: number, color?: string) => void;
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
  spawnFeverEmbers: () => void;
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
 * flash explosions, lightning arcs, spark streaks, block shatters, line beams,
 * shockwaves, confetti, and floating score popups.
 */
export const EffectsCanvas = forwardRef<EffectsHandle>(function EffectsCanvas(
  _props,
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const flashesRef = useRef<FlashBurst[]>([]);
  const arcsRef = useRef<LightningArc[]>([]);
  const screenFlashRef = useRef<ScreenFlash | null>(null);
  const beamsRef = useRef<Beam[]>([]);
  const ringsRef = useRef<Ring[]>([]);
  const textsRef = useRef<FloatingText[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const spriteCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());

  const getGlowSprite = (color: string): HTMLCanvasElement => {
    const cache = spriteCacheRef.current;
    const existing = cache.get(color);
    if (existing) return existing;
    const size = 128;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (octx) {
      const grad = octx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.28, '#FFF7CC');
      grad.addColorStop(0.58, color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      octx.fillStyle = grad;
      octx.fillRect(0, 0, size, size);
    }
    if (cache.size < 24) cache.set(color, off);
    return off;
  };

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

      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const dpr = cw < 768 ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
      const targetW = Math.round(cw * dpr);
      const targetH = Math.round(ch * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      // Subtle screen bloom flash on explosions / multi-line clears
      if (screenFlashRef.current) {
        const sf = screenFlashRef.current;
        sf.life += dt;
        const p = sf.life / sf.maxLife;
        if (p >= 1) {
          screenFlashRef.current = null;
        } else {
          const alpha = sf.peakAlpha * Math.pow(1 - p, 2);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sf.color;
          ctx.fillRect(0, 0, cw, ch);
          ctx.restore();
        }
      }

      // Draw line beams
      beamsRef.current = beamsRef.current.filter((b) => {
        b.life += dt;
        const p = b.life / b.maxLife;
        if (p >= 1) return false;
        const alpha = (1 - p) * 0.8;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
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

      // Draw bright radial flash explosions (additive blend for fiery punch)
      flashesRef.current = flashesRef.current.filter((f) => {
        f.life += dt;
        const p = f.life / f.maxLife;
        if (p >= 1) return false;
        const eased = 1 - Math.pow(1 - p, 3);
        const radius = Math.max(4, f.maxRadius * (0.28 + eased * 0.95));
        const alpha = Math.pow(1 - p, 1.5);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        const sprite = getGlowSprite(f.color);
        ctx.drawImage(sprite, f.x - radius, f.y - radius, radius * 2, radius * 2);

        // Crisp 4-point starburst flare during initial peak
        if (p < 0.65) {
          const flareAlpha = (1 - p / 0.65) * 0.92;
          const flareLen = radius * (1.25 - p * 0.45);
          const flareW = Math.max(2, radius * 0.14 * (1 - p * 0.5));
          ctx.globalAlpha = flareAlpha;
          ctx.fillStyle = '#FFFFFF';
          ctx.translate(f.x, f.y);
          for (let i = 0; i < 2; i++) {
            ctx.beginPath();
            ctx.ellipse(0, 0, flareLen, flareW, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.rotate(Math.PI / 2);
          }
        }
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
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(1.5, 7 * (1 - p));
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });

      // Draw shattered block shards, fiery spark streaks & confetti
      particlesRef.current = particlesRef.current.filter((pt) => {
        pt.life += dt;
        const p = pt.life / pt.maxLife;
        if (p >= 1) return false;
        pt.vy += pt.gravity * dt;
        pt.vx *= pt.shape === 'spark' ? 0.93 : 0.985;
        if (pt.shape === 'spark') pt.vy *= 0.93;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.vRot * dt;
        pt.alpha = p < 0.48 ? 1 : 1 - (p - 0.48) / 0.52;

        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        if (pt.shape === 'spark') {
          ctx.globalCompositeOperation = 'lighter';
          const angle = Math.atan2(pt.vy, pt.vx);
          const speed = Math.hypot(pt.vx, pt.vy);
          const len = Math.max(5, Math.min(26, speed * 0.058));
          ctx.translate(pt.x, pt.y);
          ctx.rotate(angle);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-len, -pt.size * 0.5, len, pt.size);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-len * 0.45, -pt.size * 0.3, len * 0.45, pt.size * 0.6);
        } else if (pt.shape === 'confetti') {
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rotation);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-pt.size * 0.6, -pt.size * 0.28, pt.size * 1.2, pt.size * 0.56);
        } else {
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rotation);
          const s = pt.size * (1 - p * 0.32);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-s / 2, -s / 2, s, s);
          ctx.fillStyle = 'rgba(255,255,255,0.34)';
          ctx.fillRect(-s / 2, -s / 2, s, s * 0.3);
        }
        ctx.restore();
        return true;
      });

      // Draw crisp additive lightning energy arcs
      arcsRef.current = arcsRef.current.filter((arc) => {
        arc.life += dt;
        const p = arc.life / arc.maxLife;
        if (p >= 1) return false;
        const segs = 7;
        const dx = arc.x2 - arc.x1;
        const dy = arc.y2 - arc.y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const jitter = Math.min(22, len * 0.08) * (1 - p * 0.6);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - p) * 0.92;
        ctx.beginPath();
        ctx.moveTo(arc.x1, arc.y1);
        for (let i = 1; i < segs; i++) {
          const t = i / segs;
          const hash = Math.sin(arc.seed * 13.7 + i * 7.3 + arc.life * 65);
          const off = hash * jitter;
          ctx.lineTo(arc.x1 + dx * t + nx * off, arc.y1 + dy * t + ny * off);
        }
        ctx.lineTo(arc.x2, arc.y2);
        ctx.strokeStyle = arc.color;
        ctx.lineWidth = Math.max(1.5, 6 * (1 - p));
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(0.8, 2.2 * (1 - p));
        ctx.stroke();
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
        flashesRef.current.length > 0 ||
        arcsRef.current.length > 0 ||
        screenFlashRef.current !== null ||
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
        const speed = 130 + Math.random() * 210;
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * size * 0.4,
          y: y + (Math.random() - 0.5) * size * 0.4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 95,
          size: Math.max(5, size * (0.22 + Math.random() * 0.16)),
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 15,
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

    spawnFlashExplosion(x, y, color, size, intensity = 1) {
      // Bright white-hot starburst core flash
      flashesRef.current.push({
        x,
        y,
        maxRadius: size * (1.28 + intensity * 0.35),
        color,
        life: 0,
        maxLife: 0.26 + Math.min(0.14, intensity * 0.05),
      });

      // Crisp shockwave ring around busted brick
      ringsRef.current.push({
        x,
        y,
        radius: 0,
        maxRadius: size * (1.15 + intensity * 0.45),
        color: '#FFFBEB',
        life: 0,
        maxLife: 0.28,
      });

      // Outward radial light spark streaks
      const sparkCount = Math.round(5 + intensity * 4);
      for (let i = 0; i < sparkCount; i++) {
        const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.45;
        const speed = (220 + Math.random() * 240) * (0.85 + intensity * 0.25);
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: Math.max(2.5, size * 0.075),
          rotation: 0,
          vRot: 0,
          color: i % 2 === 0 ? '#FEF08A' : color,
          alpha: 1,
          life: 0,
          maxLife: 0.26 + Math.random() * 0.16,
          gravity: 80,
          shape: 'spark',
        });
      }
      ensureLoop();
    },

    spawnLightningArc(x1, y1, x2, y2, color = '#FEF08A') {
      arcsRef.current.push({
        x1,
        y1,
        x2,
        y2,
        color,
        life: 0,
        maxLife: 0.24,
        seed: Math.random() * 100,
      });
      ensureLoop();
    },

    spawnScreenFlash(peakAlpha = 0.22, color = '#FFFBEB') {
      screenFlashRef.current = {
        color,
        peakAlpha: Math.min(0.42, Math.max(0.08, peakAlpha)),
        life: 0,
        maxLife: 0.24,
      };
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

    spawnFeverEmbers() {
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      for (let i = 0; i < 18; i++) {
        particlesRef.current.push({
          x: Math.random() * cw,
          y: ch - Math.random() * 120,
          vx: (Math.random() - 0.5) * 45,
          vy: -(90 + Math.random() * 150),
          size: 3 + Math.random() * 3.5,
          rotation: 0,
          vRot: 0,
          color: i % 2 === 0 ? '#FEF08A' : '#F59E0B',
          alpha: 1,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.7,
          gravity: -25,
          shape: 'spark',
        });
      }
      ensureLoop();
    },

    clear() {
      particlesRef.current = [];
      flashesRef.current = [];
      arcsRef.current = [];
      screenFlashRef.current = null;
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
