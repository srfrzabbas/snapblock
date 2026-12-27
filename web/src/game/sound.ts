/**
 * Zero-dependency Web Audio API sound effects + Android haptic helper.
 * Tuned to sound crisp, warm, and wooden/marimba-like without harsh beeps.
 */

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let hapticsEnabled = true;

// Pentatonic C-major scale frequencies for satisfying escalating combo chimes
const COMBO_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

function ensureCtx(): AudioContext | null {
  if (!soundEnabled || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtxCtor) return null;
    audioCtx = new AudioCtxCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundEnabled(val: boolean): void {
  soundEnabled = val;
}

export function setHapticsEnabled(val: boolean): void {
  hapticsEnabled = val;
}

export function vibrate(pattern: number | number[]): void {
  if (!hapticsEnabled || typeof navigator === 'undefined') return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Ignore unsupported platforms
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.14,
  delay = 0,
  endFreq?: number,
): void {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function sfxPickup(): void {
  vibrate(8);
  const ctx = ensureCtx();
  if (!ctx) return;
  playTone(ctx, 360, 0.065, 'sine', 0.08, 0, 520);
}

export function sfxPlace(): void {
  vibrate(14);
  const ctx = ensureCtx();
  if (!ctx) return;
  playTone(ctx, 220, 0.09, 'triangle', 0.14, 0, 145);
  playTone(ctx, 440, 0.05, 'sine', 0.05, 0.005, 320);
}

export function sfxInvalid(): void {
  vibrate([12, 24, 12]);
  const ctx = ensureCtx();
  if (!ctx) return;
  playTone(ctx, 165, 0.12, 'triangle', 0.1, 0, 115);
}

export function sfxClear(linesCount: number, combo: number): void {
  vibrate(linesCount > 1 ? [20, 30, 35] : 22);
  const ctx = ensureCtx();
  if (!ctx) return;

  const baseIdx = Math.min(COMBO_SCALE.length - 1, Math.max(0, combo - 1));
  const root = COMBO_SCALE[baseIdx];

  playTone(ctx, root, 0.28, 'triangle', 0.16, 0);
  playTone(ctx, root * 1.25, 0.3, 'sine', 0.11, 0.045);

  if (linesCount >= 2 || combo >= 2) {
    playTone(ctx, root * 1.5, 0.36, 'sine', 0.12, 0.09);
  }
  if (linesCount >= 3 || combo >= 4) {
    playTone(ctx, root * 2.0, 0.44, 'triangle', 0.11, 0.135);
  }
}

export function sfxBomb(): void {
  vibrate([30, 20, 45]);
  const ctx = ensureCtx();
  if (!ctx) return;
  playTone(ctx, 140, 0.32, 'sawtooth', 0.11, 0, 48);
  playTone(ctx, 280, 0.2, 'triangle', 0.12, 0.02, 70);
  playTone(ctx, 640, 0.16, 'sine', 0.08, 0.06, 260);
}

export function sfxAllClear(): void {
  vibrate([25, 30, 30, 30, 50]);
  const ctx = ensureCtx();
  if (!ctx) return;
  const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  chord.forEach((freq, i) => {
    playTone(ctx, freq, 0.45, 'triangle', 0.12, i * 0.055);
  });
}

export function sfxStageClear(): void {
  vibrate([25, 35, 25, 35, 60]);
  const ctx = ensureCtx();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    playTone(ctx, freq, 0.38, 'triangle', 0.13, i * 0.075);
    playTone(ctx, freq * 2, 0.25, 'sine', 0.05, i * 0.075 + 0.02);
  });
}

export function sfxGameOver(): void {
  vibrate([40, 40, 60]);
  const ctx = ensureCtx();
  if (!ctx) return;
  playTone(ctx, 392.0, 0.25, 'triangle', 0.11, 0, 349.23);
  playTone(ctx, 329.63, 0.28, 'triangle', 0.11, 0.14, 293.66);
  playTone(ctx, 261.63, 0.5, 'triangle', 0.13, 0.28, 220.0);
}
