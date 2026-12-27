/**
 * Zero-dependency Web Audio API sound effects, upbeat puzzle background music
 * with dynamic Fever energy layer, and Android haptic vibration helper.
 */

let audioCtx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicMasterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

let soundEnabled = true;
let musicEnabled = true;
let hapticsEnabled = true;

let musicWanted = false;
let musicTimerId: number | null = null;
let musicStep = 0;
let musicDucked = false;
let musicFever = false;

const COMBO_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

const CHORD_PROGRESSION = [
  { bass: 130.81, arp: [261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63] },
  { bass: 110.0, arp: [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63] },
  { bass: 87.31, arp: [174.61, 220.0, 261.63, 329.63, 349.23, 329.63, 261.63, 220.0] },
  { bass: 98.0, arp: [196.0, 246.94, 293.66, 329.63, 392.0, 329.63, 293.66, 246.94] },
];

const MELODY_PATTERN: Record<number, number> = {
  2: 659.25,
  6: 783.99,
  10: 523.25,
  14: 659.25,
  18: 698.46,
  21: 659.25,
  24: 587.33,
  28: 783.99,
  30: 659.25,
};

const STEP_MS = Math.round((60 / 112 / 2) * 1000);

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtxCtor) return null;
    audioCtx = new AudioCtxCtor();

    sfxGain = audioCtx.createGain();
    sfxGain.gain.value = 1;
    sfxGain.connect(audioCtx.destination);

    musicMasterGain = audioCtx.createGain();
    musicMasterGain.gain.value = musicEnabled && musicWanted ? (musicDucked ? 0.14 : 0.4) : 0;
    musicMasterGain.connect(audioCtx.destination);

    const length = Math.floor(audioCtx.sampleRate * 0.45);
    noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function syncMusicGain(): void {
  if (!audioCtx || !musicMasterGain) return;
  const now = audioCtx.currentTime;
  const target =
    musicEnabled && musicWanted
      ? musicDucked
        ? 0.12
        : musicFever
          ? 0.48
          : 0.38
      : 0;
  musicMasterGain.gain.cancelScheduledValues(now);
  musicMasterGain.gain.setTargetAtTime(target, now, 0.14);
}

function playMusicStep(): void {
  if (!musicEnabled || !musicWanted) return;
  const ctx = getAudioContext();
  if (!ctx || !musicMasterGain || ctx.state !== 'running') return;

  const now = ctx.currentTime + 0.015;
  const stepInLoop = musicStep % 32;
  const barIdx = Math.floor(stepInLoop / 8);
  const beatIdx = stepInLoop % 8;
  const chord = CHORD_PROGRESSION[barIdx];

  // Shift pitch gently upward in Fever for bright exhilarating lift
  const feverMult = musicFever ? 1.0 : 1.0;

  // Warm marimba-like arpeggio note
  const arpFreq = chord.arp[beatIdx] * feverMult;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = musicFever ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(arpFreq, now);
  const peak = beatIdx % 2 === 0 ? 0.12 : 0.075;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(peak, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
  osc.connect(g);
  g.connect(musicMasterGain);
  osc.start(now);
  osc.stop(now + 0.26);

  // Extra sparkling upper-octave harmonic layer during Fever mode
  if (musicFever && beatIdx % 2 === 1) {
    const hiOsc = ctx.createOscillator();
    const hiGain = ctx.createGain();
    hiOsc.type = 'sine';
    hiOsc.frequency.setValueAtTime(arpFreq * 2, now);
    hiGain.gain.setValueAtTime(0.0001, now);
    hiGain.gain.linearRampToValueAtTime(0.06, now + 0.01);
    hiGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    hiOsc.connect(hiGain);
    hiGain.connect(musicMasterGain);
    hiOsc.start(now);
    hiOsc.stop(now + 0.22);
  }

  // Soft bass pulse
  if (beatIdx === 0 || beatIdx === 4 || (musicFever && beatIdx === 6)) {
    const bassOsc = ctx.createOscillator();
    const bassFilter = ctx.createBiquadFilter();
    const bassGain = ctx.createGain();
    bassOsc.type = 'triangle';
    bassOsc.frequency.setValueAtTime(chord.bass, now);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(musicFever ? 460 : 340, now);
    const bPeak = beatIdx === 0 ? 0.18 : 0.12;
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(bPeak, now + 0.02);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    bassOsc.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(musicMasterGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.55);
  }

  // Light plucked melody sparkle
  const leadFreq = MELODY_PATTERN[stepInLoop];
  if (leadFreq) {
    const lOsc = ctx.createOscillator();
    const lGain = ctx.createGain();
    lOsc.type = 'triangle';
    lOsc.frequency.setValueAtTime(leadFreq, now);
    lGain.gain.setValueAtTime(0.0001, now);
    lGain.gain.linearRampToValueAtTime(musicFever ? 0.12 : 0.095, now + 0.014);
    lGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    lOsc.connect(lGain);
    lGain.connect(musicMasterGain);
    lOsc.start(now);
    lOsc.stop(now + 0.36);
  }

  // Soft brushed shaker (double-time during Fever!)
  if (noiseBuffer && (musicFever ? beatIdx % 2 === 0 : beatIdx === 2 || beatIdx === 6)) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6200, now);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.0001, now);
    sGain.gain.linearRampToValueAtTime(musicFever ? 0.042 : 0.032, now + 0.006);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    src.connect(hp);
    hp.connect(sGain);
    sGain.connect(musicMasterGain);
    src.start(now);
    src.stop(now + 0.06);
  }

  musicStep = (musicStep + 1) % 32;
}

export function startMusic(): void {
  musicWanted = true;
  musicDucked = false;
  getAudioContext();
  syncMusicGain();
  if (musicTimerId === null && musicEnabled) {
    playMusicStep();
    musicTimerId = window.setInterval(playMusicStep, STEP_MS);
  }
}

export function stopMusic(): void {
  musicWanted = false;
  syncMusicGain();
  if (musicTimerId !== null) {
    window.clearInterval(musicTimerId);
    musicTimerId = null;
  }
  musicStep = 0;
}

export function setMusicDucked(ducked: boolean): void {
  musicDucked = ducked;
  syncMusicGain();
}

export function setMusicFever(active: boolean): void {
  musicFever = active;
  syncMusicGain();
}

export function setSoundEnabled(val: boolean): void {
  soundEnabled = val;
}

export function setMusicEnabled(val: boolean): void {
  musicEnabled = val;
  if (!val) {
    if (musicTimerId !== null) {
      window.clearInterval(musicTimerId);
      musicTimerId = null;
    }
    syncMusicGain();
  } else if (musicWanted) {
    getAudioContext();
    syncMusicGain();
    if (musicTimerId === null) {
      playMusicStep();
      musicTimerId = window.setInterval(playMusicStep, STEP_MS);
    }
  }
}

export function setHapticsEnabled(val: boolean): void {
  hapticsEnabled = val;
}

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  if (musicEnabled && musicWanted && musicTimerId === null) {
    playMusicStep();
    musicTimerId = window.setInterval(playMusicStep, STEP_MS);
  }
  syncMusicGain();
}

export type HapticLevel = 'soft' | 'mild' | 'hard';

export function vibrate(pattern: number | number[]): void {
  if (!hapticsEnabled || typeof navigator === 'undefined') return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Ignore unsupported platforms
  }
}

/** Light crisp tap for UI interactions, piece pickup, rotation, hint, and snap ticks */
export function vibrateSoft(): void {
  vibrate(9);
}

/** Medium tactile punch for placements, single clears, ice cracks, and rewards */
export function vibrateMild(): void {
  vibrate([18, 16, 22]);
}

/** Heavy seismic rumble for multi-clears, combos, lasers, bombs, Fever, and victories */
export function vibrateHard(): void {
  vibrate([38, 20, 56, 18, 42]);
}

export function vibrateTier(level: HapticLevel): void {
  if (level === 'soft') vibrateSoft();
  else if (level === 'mild') vibrateMild();
  else vibrateHard();
}

function ensureSfxCtx(): AudioContext | null {
  if (!soundEnabled) return null;
  return getAudioContext();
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
  const dest = sfxGain ?? ctx.destination;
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
  gain.connect(dest);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  duration: number,
  gainPeak: number,
  filterFreq = 1800,
  filterType: BiquadFilterType = 'bandpass',
): void {
  if (!noiseBuffer) return;
  const dest = sfxGain ?? ctx.destination;
  const start = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(220, filterFreq * 0.25), start + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(start);
  src.stop(start + duration + 0.02);
}

export function sfxPickup(): void {
  vibrateSoft();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 360, 0.065, 'sine', 0.08, 0, 520);
}

export function sfxRotate(): void {
  vibrateSoft();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 420, 0.075, 'sine', 0.09, 0, 620);
}

export function sfxRefresh(): void {
  vibrateMild();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 392, 0.09, 'triangle', 0.1, 0);
  playTone(ctx, 523.25, 0.11, 'triangle', 0.1, 0.055);
  playTone(ctx, 659.25, 0.14, 'sine', 0.1, 0.11);
}

export function sfxPlace(): void {
  vibrateMild();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 220, 0.09, 'triangle', 0.14, 0, 145);
  playTone(ctx, 440, 0.05, 'sine', 0.05, 0.005, 320);
}

export function sfxInvalid(): void {
  vibrateSoft();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 165, 0.12, 'triangle', 0.1, 0, 115);
}

export function sfxIceCrack(): void {
  vibrateMild();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playNoiseBurst(ctx, 0.1, 0.14, 4800, 'highpass');
  playTone(ctx, 1760, 0.12, 'sine', 0.08, 0, 1200);
}

export function sfxStarBonus(): void {
  vibrateMild();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 880, 0.16, 'sine', 0.12, 0);
  playTone(ctx, 1174.66, 0.2, 'triangle', 0.11, 0.06);
  playTone(ctx, 1567.98, 0.28, 'sine', 0.11, 0.12);
}

export function sfxFeverIgnite(): void {
  vibrateHard();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  const chord = [440, 554.37, 659.25, 880, 1108.73];
  chord.forEach((f, i) => playTone(ctx, f, 0.34, 'triangle', 0.11, i * 0.045));
}

export function sfxAchievement(): void {
  vibrateMild();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 659.25, 0.18, 'triangle', 0.1, 0);
  playTone(ctx, 987.77, 0.26, 'sine', 0.11, 0.08);
}

export function sfxClear(linesCount: number, combo: number): void {
  if (linesCount >= 2 || combo >= 3) vibrateHard();
  else vibrateMild();
  const ctx = ensureSfxCtx();
  if (!ctx) return;

  playNoiseBurst(ctx, linesCount > 1 ? 0.26 : 0.16, linesCount > 1 ? 0.22 : 0.14, 2400, 'lowpass');

  const baseIdx = Math.min(COMBO_SCALE.length - 1, Math.max(0, combo - 1));
  const root = COMBO_SCALE[baseIdx];

  playTone(ctx, root, 0.3, 'triangle', 0.16, 0);
  playTone(ctx, root * 1.25, 0.32, 'sine', 0.11, 0.045);

  if (linesCount >= 2 || combo >= 2) {
    playTone(ctx, root * 1.5, 0.36, 'sine', 0.12, 0.09);
  }
  if (linesCount >= 3 || combo >= 4) {
    playTone(ctx, root * 2.0, 0.44, 'triangle', 0.11, 0.135);
  }
}

export function sfxBomb(): void {
  vibrateHard();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playNoiseBurst(ctx, 0.36, 0.32, 1200, 'lowpass');
  playTone(ctx, 140, 0.34, 'sawtooth', 0.12, 0, 44);
  playTone(ctx, 280, 0.22, 'triangle', 0.13, 0.02, 65);
  playTone(ctx, 640, 0.16, 'sine', 0.08, 0.06, 260);
}

export function sfxAllClear(): void {
  vibrateHard();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playNoiseBurst(ctx, 0.32, 0.22, 3200, 'lowpass');
  const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  chord.forEach((freq, i) => {
    playTone(ctx, freq, 0.45, 'triangle', 0.12, i * 0.055);
  });
}

export function sfxStageClear(): void {
  vibrateHard();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    playTone(ctx, freq, 0.38, 'triangle', 0.13, i * 0.075);
    playTone(ctx, freq * 2, 0.25, 'sine', 0.05, i * 0.075 + 0.02);
  });
}

export function sfxGameOver(): void {
  vibrateMild();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 392.0, 0.25, 'triangle', 0.11, 0, 349.23);
  playTone(ctx, 329.63, 0.28, 'triangle', 0.11, 0.14, 293.66);
  playTone(ctx, 261.63, 0.5, 'triangle', 0.13, 0.28, 220.0);
}

export function sfxHint(): void {
  vibrateSoft();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 783.99, 0.14, 'sine', 0.08, 0, 1046.5);
}

export function sfxUndo(): void {
  vibrateSoft();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 440, 0.1, 'triangle', 0.09, 0, 293.66);
}

export function sfxMissionComplete(): void {
  vibrateMild();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 587.33, 0.14, 'triangle', 0.11, 0);
  playTone(ctx, 783.99, 0.18, 'triangle', 0.11, 0.06);
  playTone(ctx, 1174.66, 0.28, 'sine', 0.11, 0.12);
}

export function sfxLevelUp(): void {
  vibrateHard();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  fanfare.forEach((f, i) => playTone(ctx, f, 0.34, 'triangle', 0.12, i * 0.06));
}

export function sfxNewBest(): void {
  vibrateHard();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playTone(ctx, 659.25, 0.2, 'triangle', 0.12, 0);
  playTone(ctx, 880.0, 0.22, 'triangle', 0.12, 0.07);
  playTone(ctx, 1318.51, 0.42, 'sine', 0.13, 0.14);
}

export function sfxRevive(): void {
  vibrateHard();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playNoiseBurst(ctx, 0.3, 0.25, 1600, 'lowpass');
  playTone(ctx, 220, 0.25, 'triangle', 0.12, 0, 587.33);
  playTone(ctx, 587.33, 0.3, 'sine', 0.12, 0.1, 880);
  playTone(ctx, 1046.5, 0.38, 'triangle', 0.12, 0.18);
}

export function sfxLaserChain(): void {
  vibrateHard();
  const ctx = ensureSfxCtx();
  if (!ctx) return;
  playNoiseBurst(ctx, 0.24, 0.22, 3200, 'bandpass');
  playTone(ctx, 1480, 0.18, 'sawtooth', 0.08, 0, 260);
  playTone(ctx, 987.77, 0.22, 'triangle', 0.1, 0.04, 196);
  playTone(ctx, 2093, 0.16, 'sine', 0.07, 0.02, 520);
}
