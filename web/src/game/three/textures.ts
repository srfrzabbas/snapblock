import * as THREE from 'three';
import type { ThemeId } from '../types';

export interface BlockTextureSet {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface FloorTextureSet {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/**
 * Generates a Sobel tangent-space normal map from a grayscale height canvas.
 */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const size = heightCanvas.width;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, size, size).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = size;
  outCanvas.height = size;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(size, size);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return src[(wy * size + wx) * 4] / 255;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const i = (y * size + x) * 4;
      dst[i] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Generates high-detail procedural PBR texture maps (albedo, normal, roughness, emissive)
 * shared by the GPU-instanced jewel block meshes.
 */
export function createBlockTextures(maxAnisotropy: number): BlockTextureSet {
  const size = 256;

  // 1. Albedo (grayscale multiplier tinted by per-instance color)
  const [albedoCanvas, aCtx] = makeCanvas(size);
  const baseGrad = aCtx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#FFFFFF');
  baseGrad.addColorStop(0.45, '#ECEFF4');
  baseGrad.addColorStop(1, '#CBD5E1');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, size, size);

  // Subtle brushed crystalline micro-grain
  for (let i = 0; i < 620; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    const alpha = 0.025 + (i % 5) * 0.008;
    aCtx.strokeStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha})`;
    aCtx.lineWidth = 1;
    aCtx.beginPath();
    aCtx.moveTo(px - 10, py - 10);
    aCtx.lineTo(px + 10, py + 10);
    aCtx.stroke();
  }

  // Inner chamfered facet diamond pattern
  aCtx.strokeStyle = 'rgba(255,255,255,0.42)';
  aCtx.lineWidth = 4;
  aCtx.strokeRect(24, 24, size - 48, size - 48);

  const facetGrad = aCtx.createRadialGradient(size * 0.36, size * 0.32, 8, size * 0.5, size * 0.5, size * 0.44);
  facetGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
  facetGrad.addColorStop(0.6, 'rgba(255,255,255,0.04)');
  facetGrad.addColorStop(1, 'rgba(0,0,0,0.12)');
  aCtx.fillStyle = facetGrad;
  aCtx.fillRect(28, 28, size - 56, size - 56);

  // Diagonal prismatic sheen ridges
  aCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  aCtx.lineWidth = 2;
  aCtx.beginPath();
  aCtx.moveTo(24, 24);
  aCtx.lineTo(size - 24, size - 24);
  aCtx.moveTo(size - 24, 24);
  aCtx.lineTo(24, size - 24);
  aCtx.stroke();

  // 2. Height map -> Tangent-space normal map
  const [heightCanvas, hCtx] = makeCanvas(size);
  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 0, size, size);

  // Raised beveled outer plateau
  const rimGrad = hCtx.createLinearGradient(0, 0, 0, size);
  rimGrad.addColorStop(0, '#D0D0D0');
  rimGrad.addColorStop(0.5, '#E4E4E4');
  rimGrad.addColorStop(1, '#C4C4C4');
  hCtx.fillStyle = rimGrad;
  hCtx.beginPath();
  hCtx.roundRect(14, 14, size - 28, size - 28, 28);
  hCtx.fill();

  // Recessed precision groove
  hCtx.strokeStyle = '#1C1C1C';
  hCtx.lineWidth = 6;
  hCtx.beginPath();
  hCtx.roundRect(36, 36, size - 72, size - 72, 18);
  hCtx.stroke();

  // Faceted central crown dome
  const crownGrad = hCtx.createRadialGradient(size * 0.5, size * 0.5, 10, size * 0.5, size * 0.5, size * 0.32);
  crownGrad.addColorStop(0, '#FFFFFF');
  crownGrad.addColorStop(0.75, '#DADADA');
  crownGrad.addColorStop(1, '#9A9A9A');
  hCtx.fillStyle = crownGrad;
  hCtx.beginPath();
  hCtx.roundRect(42, 42, size - 84, size - 84, 14);
  hCtx.fill();

  // Crisp jewel cross facets
  hCtx.strokeStyle = '#B8B8B8';
  hCtx.lineWidth = 2;
  hCtx.beginPath();
  hCtx.moveTo(42, 42);
  hCtx.lineTo(size - 42, size - 42);
  hCtx.moveTo(size - 42, 42);
  hCtx.lineTo(42, size - 42);
  hCtx.stroke();

  // Fine surface micro-grain
  for (let i = 0; i < 900; i++) {
    const px = (Math.abs(Math.sin(i * 41.23)) * size) | 0;
    const py = (Math.abs(Math.cos(i * 19.77)) * size) | 0;
    hCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    hCtx.fillRect(px, py, 2, 2);
  }

  const normalCanvas = heightToNormalCanvas(heightCanvas, 3.0);

  // 3. Roughness map (dark = mirror glossy crown, lighter = satin groove/edge)
  const [roughCanvas, rCtx] = makeCanvas(size);
  rCtx.fillStyle = '#525252'; // ~0.32 bevel satin
  rCtx.fillRect(0, 0, size, size);

  // Glossy inner crystal face (~0.09 roughness)
  rCtx.fillStyle = '#191919';
  rCtx.beginPath();
  rCtx.roundRect(44, 44, size - 88, size - 88, 16);
  rCtx.fill();

  // Matte precision groove (~0.62)
  rCtx.strokeStyle = '#9E9E9E';
  rCtx.lineWidth = 6;
  rCtx.beginPath();
  rCtx.roundRect(36, 36, size - 72, size - 72, 18);
  rCtx.stroke();

  // Soft glossy ridge lines
  rCtx.strokeStyle = '#2B2B2B';
  rCtx.lineWidth = 4;
  rCtx.beginPath();
  rCtx.roundRect(16, 16, size - 32, size - 32, 26);
  rCtx.stroke();

  // 4. Emissive map (inner light circuit + glowing faceted core)
  const [emCanvas, eCtx] = makeCanvas(size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Glowing inner seam circuit
  eCtx.shadowColor = '#FFFFFF';
  eCtx.shadowBlur = 10;
  eCtx.strokeStyle = '#E2E8F0';
  eCtx.lineWidth = 5;
  eCtx.beginPath();
  eCtx.roundRect(34, 34, size - 68, size - 68, 18);
  eCtx.stroke();

  // Soft radiant internal crystal core
  eCtx.shadowBlur = 0;
  const coreGrad = eCtx.createRadialGradient(size * 0.5, size * 0.5, 4, size * 0.5, size * 0.5, size * 0.34);
  coreGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
  coreGrad.addColorStop(0.32, 'rgba(255,255,255,0.42)');
  coreGrad.addColorStop(0.75, 'rgba(255,255,255,0.08)');
  coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
  eCtx.fillStyle = coreGrad;
  eCtx.beginPath();
  eCtx.roundRect(40, 40, size - 80, size - 80, 14);
  eCtx.fill();

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = maxAnisotropy;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    emissiveMap,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      emissiveMap.dispose();
    },
  };
}

/**
 * Generates dark architectural obsidian tile PBR maps layered semi-transparently
 * over the real planar Reflector mirror so reflections look like smoked glass.
 */
export function createFloorTextures(maxAnisotropy: number): FloorTextureSet {
  const size = 512;

  const [albedoCanvas, aCtx] = makeCanvas(size);
  aCtx.fillStyle = '#0D1322';
  aCtx.fillRect(0, 0, size, size);

  // Subtle tile checker tone shift
  const tile = size / 2;
  aCtx.fillStyle = 'rgba(255,255,255,0.028)';
  aCtx.fillRect(0, 0, tile, tile);
  aCtx.fillRect(tile, tile, tile, tile);

  // Fine architectural grout seams
  aCtx.strokeStyle = 'rgba(148,163,184,0.22)';
  aCtx.lineWidth = 3;
  aCtx.strokeRect(1.5, 1.5, size - 3, size - 3);
  aCtx.beginPath();
  aCtx.moveTo(tile, 0);
  aCtx.lineTo(tile, size);
  aCtx.moveTo(0, tile);
  aCtx.lineTo(size, tile);
  aCtx.stroke();

  // Micro mineral speckles
  for (let i = 0; i < 1200; i++) {
    const px = (Math.abs(Math.sin(i * 91.7)) * size) | 0;
    const py = (Math.abs(Math.cos(i * 53.3)) * size) | 0;
    aCtx.fillStyle = i % 3 === 0 ? 'rgba(148,163,184,0.05)' : 'rgba(0,0,0,0.08)';
    aCtx.fillRect(px, py, 2, 2);
  }

  // Height map for beveled obsidian tiles
  const [heightCanvas, hCtx] = makeCanvas(size);
  hCtx.fillStyle = '#D8D8D8';
  hCtx.fillRect(0, 0, size, size);
  hCtx.strokeStyle = '#202020';
  hCtx.lineWidth = 6;
  hCtx.strokeRect(0, 0, size, size);
  hCtx.beginPath();
  hCtx.moveTo(tile, 0);
  hCtx.lineTo(tile, size);
  hCtx.moveTo(0, tile);
  hCtx.lineTo(size, tile);
  hCtx.stroke();

  const normalCanvas = heightToNormalCanvas(heightCanvas, 1.8);

  // Roughness: polished center tiles with matte grout
  const [roughCanvas, rCtx] = makeCanvas(size);
  rCtx.fillStyle = '#202020';
  rCtx.fillRect(0, 0, size, size);
  rCtx.strokeStyle = '#B8B8B8';
  rCtx.lineWidth = 6;
  rCtx.strokeRect(0, 0, size, size);
  rCtx.beginPath();
  rCtx.moveTo(tile, 0);
  rCtx.lineTo(tile, size);
  rCtx.moveTo(0, tile);
  rCtx.lineTo(size, tile);
  rCtx.stroke();

  const configure = (tex: THREE.CanvasTexture, isSrgb: boolean) => {
    if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const albedoMap = configure(new THREE.CanvasTexture(albedoCanvas), true);
  const normalMap = configure(new THREE.CanvasTexture(normalCanvas), false);
  const roughnessMap = configure(new THREE.CanvasTexture(roughCanvas), false);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates a soft procedural equirectangular Night HDRI environment map (linear Float/HalfFloat
 * equivalent radiance via PMREMGenerator) with moonlit zenith, aurora curtains, twinkling stars,
 * warm horizon glow, and crisp studio softboxes for razor-sharp PBR bevel reflections.
 */
export function createNightHDRI(
  renderer: THREE.WebGLRenderer,
  themeId: ThemeId,
): { envMap: THREE.Texture; backgroundTex: THREE.CanvasTexture; dispose: () => void } {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Theme sky palette
  const palette =
    themeId === 'emerald'
      ? {
          zenith: '#020C0A',
          mid: '#062620',
          horizon: '#0D4A3B',
          ground: '#030B09',
          auroraA: 'rgba(52, 211, 153, 0.36)',
          auroraB: 'rgba(45, 212, 191, 0.25)',
          moon: '#E0FFF4',
          warmRim: 'rgba(251, 191, 36, 0.24)',
        }
      : themeId === 'obsidian'
        ? {
            zenith: '#040406',
            mid: '#111118',
            horizon: '#24222D',
            ground: '#050507',
            auroraA: 'rgba(245, 158, 11, 0.22)',
            auroraB: 'rgba(148, 163, 184, 0.18)',
            moon: '#FFF7E0',
            warmRim: 'rgba(245, 158, 11, 0.28)',
          }
        : themeId === 'daylight'
          ? {
              zenith: '#1E3A5F',
              mid: '#4C7FB2',
              horizon: '#CBDFF2',
              ground: '#8AA0B8',
              auroraA: 'rgba(255, 255, 255, 0.28)',
              auroraB: 'rgba(125, 211, 252, 0.24)',
              moon: '#FFFFFF',
              warmRim: 'rgba(253, 224, 71, 0.3)',
            }
          : {
              zenith: '#020612',
              mid: '#091632',
              horizon: '#17305A',
              ground: '#050A14',
              auroraA: 'rgba(56, 189, 248, 0.34)',
              auroraB: 'rgba(129, 140, 248, 0.28)',
              moon: '#F0F9FF',
              warmRim: 'rgba(251, 191, 36, 0.30)',
            };

  // Vertical sky dome gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0.0, palette.zenith);
  skyGrad.addColorStop(0.32, palette.mid);
  skyGrad.addColorStop(0.5, palette.horizon);
  skyGrad.addColorStop(0.62, palette.ground);
  skyGrad.addColorStop(1.0, palette.zenith);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Warm city/horizon atmospheric rim glow
  const rimGrad = ctx.createRadialGradient(width * 0.5, height * 0.5, 20, width * 0.5, height * 0.5, width * 0.42);
  rimGrad.addColorStop(0, palette.warmRim);
  rimGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, height * 0.32, width, height * 0.36);

  // Flowing night aurora ribbons across upper sky
  ctx.save();
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    const baseY = height * (0.2 + band * 0.06);
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= width; x += 24) {
      const wave =
        Math.sin((x / width) * Math.PI * (2 + band) + band * 1.4) * 24 +
        Math.cos((x / width) * Math.PI * 5 - band) * 10;
      ctx.lineTo(x, baseY + wave);
    }
    ctx.lineWidth = 42 - band * 8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = band % 2 === 0 ? palette.auroraA : palette.auroraB;
    ctx.filter = 'blur(18px)';
    ctx.stroke();
  }
  ctx.restore();

  // Studio softbox reflection panels (high-luminance strips for metallic/clearcoat specular highlights)
  const softboxes = [
    { x: width * 0.24, y: height * 0.16, w: 130, h: 36, color: 'rgba(255,250,240,0.92)' },
    { x: width * 0.72, y: height * 0.2, w: 150, h: 28, color: 'rgba(186,230,253,0.88)' },
    { x: width * 0.48, y: height * 0.09, w: 220, h: 22, color: 'rgba(255,255,255,0.85)' },
  ];
  ctx.save();
  ctx.filter = 'blur(8px)';
  for (const box of softboxes) {
    ctx.fillStyle = box.color;
    ctx.beginPath();
    ctx.roundRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, 12);
    ctx.fill();
  }
  ctx.restore();

  // Crisp glowing Moon / key HDR orb
  const moonX = width * 0.62;
  const moonY = height * 0.22;
  const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 110);
  moonHalo.addColorStop(0, '#FFFFFF');
  moonHalo.addColorStop(0.18, palette.moon);
  moonHalo.addColorStop(0.45, 'rgba(186,230,253,0.22)');
  moonHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = moonHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 110, 0, Math.PI * 2);
  ctx.fill();

  // Starfield across upper hemisphere (skipped strong density for daylight)
  const starCount = themeId === 'daylight' ? 40 : 420;
  for (let i = 0; i < starCount; i++) {
    const sx = (Math.abs(Math.sin(i * 127.1)) * width);
    const sy = Math.abs(Math.cos(i * 311.7)) * height * 0.48;
    const sr = (i % 19 === 0 ? 2.1 : i % 7 === 0 ? 1.3 : 0.75);
    const alpha = 0.4 + (i % 6) * 0.1;
    ctx.fillStyle = i % 11 === 0 ? `rgba(254,240,138,${alpha})` : `rgba(241,245,249,${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint distant skyline silhouette along the horizon for grounded planar reflections
  ctx.fillStyle = themeId === 'daylight' ? 'rgba(71, 85, 105, 0.22)' : 'rgba(2, 6, 18, 0.85)';
  let bx = 0;
  while (bx < width) {
    const bw = 14 + ((bx * 7) % 28);
    const bh = 8 + (Math.abs(Math.sin(bx * 0.11)) * 34);
    ctx.fillRect(bx, height * 0.515 - bh, bw - 2, bh + 20);
    // Tiny warm distant window lights
    if (themeId !== 'daylight' && bw > 20) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.42)';
      for (let wy = 4; wy < bh - 4; wy += 7) {
        if ((bx + wy) % 3 === 0) {
          ctx.fillRect(bx + 4, height * 0.515 - bh + wy, 2, 2);
          ctx.fillRect(bx + 10, height * 0.515 - bh + wy, 2, 2);
        }
      }
      ctx.fillStyle = 'rgba(2, 6, 18, 0.85)';
    }
    bx += bw;
  }

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  equirect.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirect);
  pmrem.dispose();

  return {
    envMap: envRT.texture,
    backgroundTex: equirect,
    dispose: () => {
      envRT.dispose();
      equirect.dispose();
    },
  };
}

/**
 * Generates a radial glowing particle sprite texture for the GPU particle system.
 */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
