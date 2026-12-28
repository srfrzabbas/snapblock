import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BLOCK_PALETTES } from '../game/shapes';
import {
  createArenaPlinthGroup,
  createGemGeometry,
  createHighPolyBlockGeometry,
  createIceShellGeometry,
  createLaserCoreGeometry,
  createSocketGeometry,
  createStarGeometry,
} from '../game/three/geometries';
import {
  createAuroraRibbonMaterial,
  createGPUParticleMaterial,
  createOrbitalRingMaterial,
  createVolumetricBeamMaterial,
  MotionBlurShader,
} from '../game/three/shaders';
import {
  createBlockTextures,
  createFloorTextures,
  createGlowSpriteTexture,
  createNightHDRI,
} from '../game/three/textures';
import {
  BOARD_SIZE,
  type BlockColor,
  type Board,
  type GameState,
  type ThemeId,
} from '../game/types';

export type ThreeCameraPreset = 'top' | 'tilt' | 'cinema';

export interface ThreeStageHandle {
  burstAtCell: (row: number, col: number, colorHex: string, intensity?: number) => void;
  burstLine: (isRow: boolean, index: number, colorHex: string) => void;
  burstShockwave: (colorHex: string, strength?: number) => void;
  fireLaserBeam: (axis: 'h' | 'v', index: number, colorHex: string) => void;
  setDragVelocity: (vx: number, vy: number) => void;
}

export interface ThreeGhostCell {
  r: number;
  c: number;
  color: BlockColor;
  valid: boolean;
}

export interface ThreeStageProps {
  board: Board;
  themeId: ThemeId;
  gameState: GameState;
  isFever: boolean;
  combo: number;
  cameraPreset: ThreeCameraPreset;
  ghostCells: ThreeGhostCell[];
  previewClearRows: number[];
  previewClearCols: number[];
  hintCells: string[];
  bombHover: { r: number; c: number } | null;
  boardRectRef: React.RefObject<HTMLDivElement | null>;
}

const CELL_STEP = 1.0;
const BOARD_SPAN = BOARD_SIZE * CELL_STEP; // 8.0 world units
const BLOCK_BASE_Y = 0.02;
const FLOOR_Y = -0.62;
const AMBIENT_PARTICLES = 420;
const BURST_PARTICLES = 1280;
const TOTAL_PARTICLES = AMBIENT_PARTICLES + BURST_PARTICLES;

// Reusable module-scoped scratch math objects (zero GC in render loop)
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _emissiveColor = new THREE.Color();

function cellToWorld(r: number, c: number): [number, number] {
  const x = (c - (BOARD_SIZE - 1) / 2) * CELL_STEP;
  const z = (r - (BOARD_SIZE - 1) / 2) * CELL_STEP;
  return [x, z];
}

function getThemeColors(themeId: ThemeId) {
  switch (themeId) {
    case 'emerald':
      return {
        fog: 0x051612,
        frame: 0x0d2b24,
        bed: 0x071a15,
        socket: 0x10332a,
        accent: 0x34d399,
        beamA: 0x34d399,
        beamB: 0xfcd34d,
        glass: 0x04120e,
        reflector: 0x5c8578,
        hemiSky: 0x6ee7b7,
        hemiGround: 0x04100d,
        monolith: 0x0a251f,
      };
    case 'obsidian':
      return {
        fog: 0x09090d,
        frame: 0x1c1c23,
        bed: 0x0e0e12,
        socket: 0x1e1e26,
        accent: 0xf59e0b,
        beamA: 0xf59e0b,
        beamB: 0x94a3b8,
        glass: 0x07070a,
        reflector: 0x70707a,
        hemiSky: 0xd4d4d8,
        hemiGround: 0x08080a,
        monolith: 0x18181f,
      };
    case 'daylight':
      return {
        fog: 0xcbdcf0,
        frame: 0x64748b,
        bed: 0xd8e2ee,
        socket: 0xe6edf5,
        accent: 0x0ea5e9,
        beamA: 0x7dd3fc,
        beamB: 0xfde047,
        glass: 0x94a3b8,
        reflector: 0x9fb0c4,
        hemiSky: 0xffffff,
        hemiGround: 0x94a3b8,
        monolith: 0x9fb2c9,
      };
    default:
      return {
        fog: 0x070f20,
        frame: 0x18253f,
        bed: 0x0a1326,
        socket: 0x15223b,
        accent: 0x38bdf8,
        beamA: 0x38bdf8,
        beamB: 0xfbbf24,
        glass: 0x050b18,
        reflector: 0x5c7399,
        hemiSky: 0x7dd3fc,
        hemiGround: 0x0a1020,
        monolith: 0x121e36,
      };
  }
}

export const ThreeStage = forwardRef<ThreeStageHandle, ThreeStageProps>(
  function ThreeStage(props, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const propsRef = useRef(props);
    propsRef.current = props;

    // Refs to trigger GPU particle bursts, shockwaves, lasers & motion blur from imperative handle
    const fxApiRef = useRef<{
      spawnBurst: (x: number, y: number, z: number, colorHex: string, count: number, speed: number) => void;
      addBlurImpulse: (vx: number, vy: number, radial: number) => void;
      addCameraKick: (amount: number) => void;
      addBloomBoost: (amount: number) => void;
      pulseEnergy: (amount: number) => void;
      triggerShockwave: (colorHex: string, strength: number) => void;
      triggerLaser: (axis: 'h' | 'v', index: number, colorHex: string) => void;
      setDragVel: (vx: number, vy: number) => void;
    } | null>(null);

    const prevThemeRef = useRef<ThemeId>(props.themeId);

    useImperativeHandle(
      ref,
      () => ({
        burstAtCell(row, col, colorHex, intensity = 1) {
          const [wx, wz] = cellToWorld(row, col);
          fxApiRef.current?.spawnBurst(
            wx,
            BLOCK_BASE_Y + 0.42,
            wz,
            colorHex,
            Math.round(28 * intensity),
            4.8 * Math.sqrt(intensity),
          );
          fxApiRef.current?.addBlurImpulse(0, 0, 0.016 * intensity);
          fxApiRef.current?.addBloomBoost(0.28 * intensity);
          fxApiRef.current?.addCameraKick(0.14 * intensity);
        },
        burstLine(isRow, index, colorHex) {
          for (let i = 0; i < BOARD_SIZE; i++) {
            const [wx, wz] = isRow ? cellToWorld(index, i) : cellToWorld(i, index);
            fxApiRef.current?.spawnBurst(wx, BLOCK_BASE_Y + 0.46, wz, colorHex, 14, 5.6);
          }
          if (isRow) {
            fxApiRef.current?.addBlurImpulse(0.026, 0, 0.018);
          } else {
            fxApiRef.current?.addBlurImpulse(0, 0.026, 0.018);
          }
          fxApiRef.current?.addBloomBoost(0.45);
          fxApiRef.current?.addCameraKick(0.22);
          fxApiRef.current?.pulseEnergy(0.75);
        },
        burstShockwave(colorHex, strength = 1) {
          for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2;
            fxApiRef.current?.spawnBurst(
              Math.cos(angle) * 1.4,
              BLOCK_BASE_Y + 0.5,
              Math.sin(angle) * 1.4,
              colorHex,
              24,
              7.2 * strength,
            );
          }
          fxApiRef.current?.addBlurImpulse(0, 0, 0.032 * strength);
          fxApiRef.current?.addBloomBoost(0.65 * strength);
          fxApiRef.current?.addCameraKick(0.32 * strength);
          fxApiRef.current?.pulseEnergy(1.2 * strength);
          fxApiRef.current?.triggerShockwave(colorHex, strength);
        },
        fireLaserBeam(axis, index, colorHex) {
          fxApiRef.current?.triggerLaser(axis, index, colorHex);
          fxApiRef.current?.pulseEnergy(1.4);
          fxApiRef.current?.addBloomBoost(0.72);
          fxApiRef.current?.addCameraKick(0.36);
          if (axis === 'h') {
            fxApiRef.current?.addBlurImpulse(0.038, 0, 0.024);
          } else {
            fxApiRef.current?.addBlurImpulse(0, 0.038, 0.024);
          }
        },
        setDragVelocity(vx, vy) {
          fxApiRef.current?.setDragVel(vx, vy);
        },
      }),
      [],
    );

    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      // Detect software WebGL (SwiftShader/llvmpipe/etc.) strictly for rendering cost guards
      const isSoftwareGl = (() => {
        try {
          const probe = document.createElement('canvas');
          const gl = probe.getContext('webgl2') || probe.getContext('webgl');
          if (!gl) return true;
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param) || '');
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        } catch {
          return true;
        }
      })();

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      const isMobileOrLight =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches ||
          (navigator.hardwareConcurrency ?? 8) <= 4);
      const targetDpr = isSoftwareGl
        ? 1
        : isMobileOrLight
          ? 1
          : Math.min(window.devicePixelRatio || 1, 1.35);
      renderer.setPixelRatio(targetDpr);
      renderer.shadowMap.enabled = !isSoftwareGl && !isMobileOrLight;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = !isSoftwareGl && !isMobileOrLight;
      renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
      mount.appendChild(renderer.domElement);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      // Scene & atmospheric depth fog
      const initColors = getThemeColors(propsRef.current.themeId);
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(initColors.fog, 0.022);

      // Night HDRI equirectangular environment
      let hdri = createNightHDRI(renderer, propsRef.current.themeId);
      scene.environment = hdri.envMap;
      scene.background = hdri.backgroundTex;
      scene.backgroundBlurriness = 0;

      const camera = new THREE.PerspectiveCamera(
        40,
        (mount.clientWidth || window.innerWidth) / Math.max(1, mount.clientHeight || window.innerHeight),
        0.5,
        140,
      );
      camera.position.set(0, 12.5, 11.5);
      camera.lookAt(0, 0, 0);

      // Balanced 3-point lighting rig (warm key + cool hemisphere + rim/accent)
      const hemiLight = new THREE.HemisphereLight(initColors.hemiSky, initColors.hemiGround, 1.05);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.35);
      keyLight.position.set(9, 18, 10);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -9;
      keyLight.shadow.camera.right = 9;
      keyLight.shadow.camera.top = 9;
      keyLight.shadow.camera.bottom = -9;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
      rimLight.position.set(-10, 10, -10);
      scene.add(rimLight);

      const centerGlowLight = new THREE.PointLight(0xfbbf24, 3.2, 22, 1.4);
      centerGlowLight.position.set(0, 4.2, 0);
      scene.add(centerGlowLight);

      // Procedural PBR texture suites
      const blockTex = createBlockTextures(maxAniso);
      const floorTex = createFloorTextures(maxAniso);
      const glowSprite = createGlowSpriteTexture();

      // Arena group (centered at origin so reflections align cleanly around FLOOR_Y)
      const arenaGroup = new THREE.Group();
      scene.add(arenaGroup);

      // Multi-part precision machined 8x8 arena plinth
      const plinth = createArenaPlinthGroup(
        BOARD_SPAN,
        initColors.frame,
        initColors.accent,
        initColors.bed,
      );
      arenaGroup.add(plinth.group);

      // GPU-instanced recessed board sockets (64 instances, 1 draw call)
      const socketGeo = createSocketGeometry(0.92);
      const socketMat = new THREE.MeshStandardMaterial({
        color: initColors.socket,
        roughness: 0.42,
        metalness: 0.45,
      });
      const socketInst = new THREE.InstancedMesh(socketGeo, socketMat, 64);
      socketInst.receiveShadow = true;
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const [wx, wz] = cellToWorld(r, c);
          _pos.set(wx, -0.025, wz);
          _quat.identity();
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          socketInst.setMatrixAt(r * BOARD_SIZE + c, _mat4);
        }
      }
      socketInst.instanceMatrix.needsUpdate = true;
      socketInst.computeBoundingSphere();
      arenaGroup.add(socketInst);

      // High-poly GPU-instanced jewel block mesh (64 instances, 1 draw call)
      const blockGeo = createHighPolyBlockGeometry(0.88);
      const blockMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: blockTex.albedoMap,
        normalMap: blockTex.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: blockTex.roughnessMap,
        roughness: 0.24,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: blockTex.emissiveMap,
        emissiveIntensity: 0.65,
        envMapIntensity: 1.45,
      });

      // Custom per-instance emissive color attribute so every block radiates its own colored neon core
      const emissiveAttrArray = new Float32Array(64 * 3);
      const emissiveAttr = new THREE.InstancedBufferAttribute(emissiveAttrArray, 3);
      blockGeo.setAttribute('aInstanceEmissive', emissiveAttr);

      blockMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            attribute vec3 aInstanceEmissive;
            varying vec3 vInstanceEmissive;`,
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vInstanceEmissive = aInstanceEmissive;`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            varying vec3 vInstanceEmissive;`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#ifdef USE_EMISSIVEMAP
              vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
              totalEmissiveRadiance *= emissiveColor.rgb * vInstanceEmissive;
            #endif`,
          );
      };

      const blocksInst = new THREE.InstancedMesh(blockGeo, blockMat, 64);
      blocksInst.castShadow = !isSoftwareGl;
      blocksInst.receiveShadow = true;
      blocksInst.frustumCulled = false;
      arenaGroup.add(blocksInst);

      // GPU-instanced ghost preview blocks (up to 16 cells)
      const ghostMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
        roughness: 0.16,
        metalness: 0.1,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.9,
        depthWrite: false,
      });
      const ghostInst = new THREE.InstancedMesh(blockGeo, ghostMat, 16);
      ghostInst.frustumCulled = false;
      arenaGroup.add(ghostInst);

      // GPU-instanced high-poly octahedral target gems
      const gemGeo = createGemGeometry(0.24);
      const gemMat = new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.4,
        metalness: 0.15,
        roughness: 0.05,
        clearcoat: 1.0,
        ior: 2.1,
      });
      const gemsInst = new THREE.InstancedMesh(gemGeo, gemMat, 64);
      gemsInst.frustumCulled = false;
      arenaGroup.add(gemsInst);

      // GPU-instanced high-poly 5-pointed beveled golden stars
      const starGeo = createStarGeometry(0.27, 0.12);
      const starMat = new THREE.MeshPhysicalMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.55,
        metalness: 0.88,
        roughness: 0.16,
        clearcoat: 1.0,
      });
      const starsInst = new THREE.InstancedMesh(starGeo, starMat, 64);
      starsInst.frustumCulled = false;
      arenaGroup.add(starsInst);

      // GPU-instanced double-headed Plasma Laser Core emitters
      const laserCoreGeo = createLaserCoreGeometry(0.72);
      const laserCoreMat = new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        emissive: 0x22d3ee,
        emissiveIntensity: 2.35,
        metalness: 0.35,
        roughness: 0.08,
        clearcoat: 1.0,
      });
      const lasersInst = new THREE.InstancedMesh(laserCoreGeo, laserCoreMat, 64);
      lasersInst.frustumCulled = false;
      arenaGroup.add(lasersInst);

      // GPU-instanced transmissive/crystalline ice shell for 2-hit frozen cells
      const iceGeo = createIceShellGeometry(0.95);
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.56,
        roughness: 0.12,
        metalness: 0.1,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.45,
        depthWrite: false,
      });
      const iceInst = new THREE.InstancedMesh(iceGeo, iceMat, 64);
      iceInst.renderOrder = 2;
      iceInst.frustumCulled = false;
      arenaGroup.add(iceInst);

      // Planar Reflection Deck directly below the arena plinth
      const mirrorGeo = new THREE.CircleGeometry(30, 36);
      let reflector: Reflector | null = null;
      if (!isSoftwareGl && !isMobileOrLight) {
        reflector = new Reflector(mirrorGeo, {
          clipBias: 0.004,
          textureWidth: Math.min(512, Math.max(256, Math.floor((mount.clientWidth || 800) * 0.5))),
          textureHeight: Math.min(512, Math.max(256, Math.floor((mount.clientHeight || 600) * 0.5))),
          color: initColors.reflector,
        });
        reflector.rotation.x = -Math.PI / 2;
        reflector.position.y = FLOOR_Y;
        scene.add(reflector);
      }

      // Smoked obsidian PBR glass overlay (sits +0.015 above reflector to avoid Z-fighting)
      const floorOverlayGeo = new THREE.PlaneGeometry(60, 60);
      const floorOverlayMat = new THREE.MeshStandardMaterial({
        color: initColors.glass,
        map: floorTex.albedoMap,
        normalMap: floorTex.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughnessMap: floorTex.roughnessMap,
        roughness: isSoftwareGl || isMobileOrLight ? 0.16 : 0.24,
        metalness: 0.68,
        transparent: !isSoftwareGl && !isMobileOrLight,
        opacity: isSoftwareGl || isMobileOrLight ? 1.0 : 0.62,
        envMapIntensity: 1.5,
      });
      const floorOverlay = new THREE.Mesh(floorOverlayGeo, floorOverlayMat);
      floorOverlay.rotation.x = -Math.PI / 2;
      floorOverlay.position.y = FLOOR_Y + 0.018;
      floorOverlay.receiveShadow = true;
      scene.add(floorOverlay);

      // GPU-instanced distant architectural crystal monolith skyline (for planar reflections & depth)
      const monolithCount = 34;
      const monolithGeo = new THREE.CylinderGeometry(0.55, 0.9, 1, 6);
      const monolithMat = new THREE.MeshStandardMaterial({
        color: initColors.monolith,
        metalness: 0.72,
        roughness: 0.28,
      });
      const monolithInst = new THREE.InstancedMesh(monolithGeo, monolithMat, monolithCount);
      for (let i = 0; i < monolithCount; i++) {
        const angle = (i / monolithCount) * Math.PI * 2 + (i % 2) * 0.08;
        const radius = 15.5 + (i % 5) * 2.8;
        const h = 3.2 + Math.abs(Math.sin(i * 2.7)) * 10.5;
        const w = 0.75 + (i % 3) * 0.35;
        _pos.set(Math.cos(angle) * radius, FLOOR_Y + h * 0.5, Math.sin(angle) * radius);
        _quat.setFromEuler(_euler.set(0, angle, 0));
        _scale.set(w, h, w);
        _mat4.compose(_pos, _quat, _scale);
        monolithInst.setMatrixAt(i, _mat4);
      }
      monolithInst.instanceMatrix.needsUpdate = true;
      monolithInst.computeBoundingSphere();
      scene.add(monolithInst);

      // Volumetric light cones sweeping across the jewel board
      const beamGeo = new THREE.ConeGeometry(6.2, 22, 20, 1, true);
      beamGeo.translate(0, -11, 0);
      const beamMatA = createVolumetricBeamMaterial(initColors.beamA, 0.16);
      const beamMatB = createVolumetricBeamMaterial(initColors.beamB, 0.13);

      const beamA = new THREE.Mesh(beamGeo, beamMatA);
      beamA.position.set(-5.8, 16.5, -4.5);
      beamA.rotation.set(0.28, 0, -0.34);
      scene.add(beamA);

      const beamB = new THREE.Mesh(beamGeo, beamMatB);
      beamB.position.set(6.2, 17.5, -3.5);
      beamB.rotation.set(0.24, 0, 0.32);
      scene.add(beamB);

      const beamC = new THREE.Mesh(beamGeo, beamMatA);
      beamC.position.set(0, 18.0, 2.5);
      beamC.rotation.set(-0.18, 0, 0);
      beamC.scale.set(1.2, 1.0, 1.2);
      scene.add(beamC);

      // Twin counter-rotating orbital energy rings encircling the floating arena plinth
      const outerRingGeo = new THREE.TorusGeometry(6.35, 0.055, 10, 64);
      outerRingGeo.rotateX(Math.PI / 2);
      const outerRingMat = createOrbitalRingMaterial(initColors.accent);
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.position.y = 0.05;
      scene.add(outerRing);

      const innerRingGeo = new THREE.TorusGeometry(5.55, 0.04, 10, 56);
      innerRingGeo.rotateX(Math.PI / 2);
      const innerRingMat = createOrbitalRingMaterial(initColors.beamB);
      innerRingMat.uniforms.uSpeed.value = -1.5;
      const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
      innerRing.position.y = 0.35;
      scene.add(innerRing);

      // 16 combo-reactive equalizer prism pillars around the 4 flanks of the plinth
      const eqCount = 16;
      const eqGeo = new THREE.CylinderGeometry(0.14, 0.2, 1, 6);
      eqGeo.translate(0, 0.5, 0);
      const eqMat = new THREE.MeshStandardMaterial({
        color: initColors.accent,
        emissive: initColors.accent,
        emissiveIntensity: 1.4,
        metalness: 0.45,
        roughness: 0.16,
      });
      const eqInst = new THREE.InstancedMesh(eqGeo, eqMat, eqCount);
      eqInst.frustumCulled = false;
      scene.add(eqInst);

      // Flowing night aurora curtain encircling the upper horizon
      const auroraGeo = new THREE.CylinderGeometry(27, 30, 12, 36, 4, true);
      const auroraMat = createAuroraRibbonMaterial(initColors.beamA, initColors.beamB);
      const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
      auroraMesh.position.y = 8.5;
      scene.add(auroraMesh);

      // Expanding 3D shockwave torus ring gliding across the planar mirror deck on big clears
      const shockGeo = new THREE.TorusGeometry(1, 0.09, 10, 64);
      shockGeo.rotateX(Math.PI / 2);
      const shockMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const shockMesh = new THREE.Mesh(shockGeo, shockMat);
      shockMesh.position.y = FLOOR_Y + 0.08;
      scene.add(shockMesh);

      // Pool of 6 volumetric 3D plasma laser beam meshes for chain-reaction line slices
      const laserBeamGeo = new THREE.CylinderGeometry(0.22, 0.22, BOARD_SPAN + 4.4, 10, 1, false);
      laserBeamGeo.rotateZ(Math.PI / 2);
      const laserBeams3D = Array.from({ length: 6 }, () => {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(laserBeamGeo, mat);
        mesh.visible = false;
        arenaGroup.add(mesh);
        return { mesh, mat, life: 0, maxLife: 0.42 };
      });
      let laserBeamCursor = 0;

      // GPU Particle System (ambient floating night stardust + 1,280 burst shatter particles)
      const pGeo = new THREE.BufferGeometry();
      const pPos = new Float32Array(TOTAL_PARTICLES * 3);
      const pVel = new Float32Array(TOTAL_PARTICLES * 3);
      const pCol = new Float32Array(TOTAL_PARTICLES * 3);
      const pSize = new Float32Array(TOTAL_PARTICLES);
      const pBirth = new Float32Array(TOTAL_PARTICLES);
      const pLife = new Float32Array(TOTAL_PARTICLES);
      const pGrav = new Float32Array(TOTAL_PARTICLES);
      const pMode = new Float32Array(TOTAL_PARTICLES);

      for (let i = 0; i < AMBIENT_PARTICLES; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 2 + Math.random() * 18;
        pPos[i * 3] = Math.cos(ang) * rad;
        pPos[i * 3 + 1] = Math.random() * 11;
        pPos[i * 3 + 2] = Math.sin(ang) * rad;
        pVel[i * 3] = 0;
        pVel[i * 3 + 1] = 0.25 + Math.random() * 0.55;
        pVel[i * 3 + 2] = 0;
        const isGold = i % 3 === 0;
        pCol[i * 3] = isGold ? 1.0 : 0.48;
        pCol[i * 3 + 1] = isGold ? 0.84 : 0.82;
        pCol[i * 3 + 2] = isGold ? 0.38 : 1.0;
        pSize[i] = 0.22 + Math.random() * 0.55;
        pBirth[i] = Math.random() * 10;
        pLife[i] = 999;
        pGrav[i] = 0;
        pMode[i] = 1;
      }

      for (let i = AMBIENT_PARTICLES; i < TOTAL_PARTICLES; i++) {
        pBirth[i] = -999;
        pLife[i] = 1;
        pMode[i] = 0;
      }

      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute('aVelocity', new THREE.BufferAttribute(pVel, 3));
      pGeo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));
      pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
      pGeo.setAttribute('aBirth', new THREE.BufferAttribute(pBirth, 1));
      pGeo.setAttribute('aLife', new THREE.BufferAttribute(pLife, 1));
      pGeo.setAttribute('aGravity', new THREE.BufferAttribute(pGrav, 1));
      pGeo.setAttribute('aMode', new THREE.BufferAttribute(pMode, 1));

      const pMat = createGPUParticleMaterial(glowSprite);
      const particles = new THREE.Points(pGeo, pMat);
      particles.frustumCulled = false;
      scene.add(particles);

      // Ring-buffer particle spawner
      let burstCursor = AMBIENT_PARTICLES;
      let elapsedTime = 0;

      // Dynamic post-processing: UnrealBloomPass + Velocity/Radial MotionBlurShader + OutputPass
      let composer: EffectComposer | null = null;
      let bloomPass: UnrealBloomPass | null = null;
      let motionBlurPass: ShaderPass | null = null;

      if (!isSoftwareGl) {
        const initW = mount.clientWidth || window.innerWidth;
        const initH = Math.max(1, mount.clientHeight || window.innerHeight);
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(Math.max(1, Math.floor(initW * 0.5)), Math.max(1, Math.floor(initH * 0.5))),
          0.36,
          0.52,
          0.76,
        );
        composer.addPass(bloomPass);
        motionBlurPass = new ShaderPass(MotionBlurShader);
        motionBlurPass.enabled = false;
        composer.addPass(motionBlurPass);
        composer.addPass(new OutputPass());
      }

      // Live animation state (damped impulses, zero GC)
      let blurVx = 0;
      let blurVy = 0;
      let blurRadial = 0;
      let dragVx = 0;
      let dragVy = 0;
      let cameraKick = 0;
      let bloomBoost = 0;
      let energyPulse = 0;
      let shockLife = 0;
      let shockMaxLife = 0.65;
      let shockScaleMax = 9.5;
      let pointerNdcX = 0;
      let pointerNdcY = 0;

      // Per-cell pop spring animation memory
      const cellAnimScale = new Float32Array(64).fill(1);
      const prevStamp = new Int32Array(64).fill(-1);

      fxApiRef.current = {
        spawnBurst(x, y, z, colorHex, count, speed) {
          _color.set(colorHex);
          const posAttr = pGeo.attributes.position as THREE.BufferAttribute;
          const velAttr = pGeo.attributes.aVelocity as THREE.BufferAttribute;
          const colAttr = pGeo.attributes.aColor as THREE.BufferAttribute;
          const sizeAttr = pGeo.attributes.aSize as THREE.BufferAttribute;
          const birthAttr = pGeo.attributes.aBirth as THREE.BufferAttribute;
          const lifeAttr = pGeo.attributes.aLife as THREE.BufferAttribute;
          const gravAttr = pGeo.attributes.aGravity as THREE.BufferAttribute;

          for (let n = 0; n < count; n++) {
            const idx = burstCursor++;
            if (burstCursor >= TOTAL_PARTICLES) burstCursor = AMBIENT_PARTICLES;

            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI * 0.65;
            const spd = speed * (0.45 + Math.random() * 0.9);
            posAttr.setXYZ(idx, x + (Math.random() - 0.5) * 0.45, y + (Math.random() - 0.5) * 0.2, z + (Math.random() - 0.5) * 0.45);
            velAttr.setXYZ(
              idx,
              Math.sin(phi) * Math.cos(theta) * spd,
              Math.cos(phi) * spd * 1.15 + 1.8,
              Math.sin(phi) * Math.sin(theta) * spd,
            );
            colAttr.setXYZ(idx, _color.r, _color.g, _color.b);
            sizeAttr.setX(idx, 0.55 + Math.random() * 0.95);
            birthAttr.setX(idx, elapsedTime);
            lifeAttr.setX(idx, 0.55 + Math.random() * 0.65);
            gravAttr.setX(idx, 6.5 + Math.random() * 4.5);
          }

          posAttr.needsUpdate = true;
          velAttr.needsUpdate = true;
          colAttr.needsUpdate = true;
          sizeAttr.needsUpdate = true;
          birthAttr.needsUpdate = true;
          lifeAttr.needsUpdate = true;
          gravAttr.needsUpdate = true;
        },
        addBlurImpulse(vx, vy, radial) {
          blurVx += vx;
          blurVy += vy;
          blurRadial = Math.min(0.055, blurRadial + radial);
        },
        addCameraKick(amount) {
          cameraKick = Math.min(0.55, cameraKick + amount);
        },
        addBloomBoost(amount) {
          bloomBoost = Math.min(0.85, bloomBoost + amount);
        },
        pulseEnergy(amount) {
          energyPulse = Math.min(2.2, energyPulse + amount);
        },
        triggerShockwave(colorHex, strength) {
          shockMat.color.set(colorHex);
          shockLife = shockMaxLife;
          shockScaleMax = 7.5 + strength * 4.5;
        },
        triggerLaser(axis, index, colorHex) {
          const slot = laserBeams3D[laserBeamCursor++ % laserBeams3D.length];
          const [wx, wz] = axis === 'h' ? cellToWorld(index, 3.5) : cellToWorld(3.5, index);
          slot.mesh.position.set(axis === 'h' ? 0 : wx, BLOCK_BASE_Y + 0.45, axis === 'h' ? wz : 0);
          slot.mesh.rotation.set(0, axis === 'h' ? 0 : Math.PI / 2, 0);
          slot.mesh.scale.set(1, 1.4, 1.4);
          slot.mat.color.set(colorHex);
          slot.mat.opacity = 1;
          slot.mesh.visible = true;
          slot.life = slot.maxLife;
        },
        setDragVel(vx, vy) {
          dragVx = vx;
          dragVy = vy;
        },
      };

      const onPointerMove = (e: PointerEvent) => {
        pointerNdcX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        pointerNdcY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      };
      window.addEventListener('pointermove', onPointerMove, { passive: true });

      let cachedBoardRect: DOMRect | null = null;
      let boardRectDirty = true;
      let cachedViewportW = mount.clientWidth || window.innerWidth;
      let cachedViewportH = Math.max(1, mount.clientHeight || window.innerHeight);
      const invalidateBoardRect = () => {
        boardRectDirty = true;
      };

      const onResize = () => {
        const w = mount.clientWidth || window.innerWidth;
        const h = Math.max(1, mount.clientHeight || window.innerHeight);
        cachedViewportW = w;
        cachedViewportH = h;
        boardRectDirty = true;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (composer) {
          composer.setSize(w, h);
          if (bloomPass) {
            bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.42)), Math.max(1, Math.floor(h * 0.42)));
          }
        }
        pMat.uniforms.uPixelRatio.value = isSoftwareGl
          ? 1
          : isMobileOrLight
            ? 1
            : Math.min(window.devicePixelRatio || 1, 1.35);
      };
      window.addEventListener('resize', onResize);
      window.addEventListener('scroll', invalidateBoardRect, { passive: true });

      const resizeObserver =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => {
              boardRectDirty = true;
            })
          : null;
      if (propsRef.current.boardRectRef.current && resizeObserver) {
        resizeObserver.observe(propsRef.current.boardRectRef.current);
      }

      // Pause rendering when browser tab is hidden
      let pageHidden = typeof document !== 'undefined' ? document.hidden : false;
      const onVisibilityChange = () => {
        pageHidden = document.hidden;
        if (!pageHidden) {
          lastTime = performance.now();
          boardRectDirty = true;
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      // Pre-warm shaders on real GPUs
      if (!isSoftwareGl) {
        try {
          renderer.compile(scene, camera);
        } catch {
          // ignore
        }
      }

      // Software WebGL frame pacing (per threejs skill §2.3)
      let frameId = 0;
      let disposed = false;
      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || !gl.fenceSync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      // Camera damping targets
      let camX = 0;
      let camY = 12;
      let camZ = 11.5;
      let lookX = 0;
      let lookY = 0;
      let lookZ = 0;
      let lastTime = performance.now();
      let lastGameState: GameState = propsRef.current.gameState;
      let lastObservedBoardEl: HTMLDivElement | null = propsRef.current.boardRectRef.current;

      // Pre-allocated zero-GC masks updated only when prop references change
      const previewRowMask = new Uint8Array(BOARD_SIZE);
      const previewColMask = new Uint8Array(BOARD_SIZE);
      const hintMask = new Uint8Array(BOARD_SIZE * BOARD_SIZE);
      let lastPreviewRowsRef: number[] | null = null;
      let lastPreviewColsRef: number[] | null = null;
      let lastHintCellsRef: string[] | null = null;
      let lastGhostRef: ThreeGhostCell[] | null = null;
      let lastBoardRef: Board | null = null;
      let lastBombHoverRef: { r: number; c: number } | null = null;
      let lastFeverState = propsRef.current.isFever;
      let lastGhostCount = 0;
      let blocksAnimating = true;
      let lastBlockCount = 0;
      let lastGemCount = 0;
      let lastStarCount = 0;
      let lastLaserCoreCount = 0;
      let lastIceCount = 0;

      // Adaptive performance guard — mobile/light devices start in fast Tier 1 right away
      let slowFrameCount = 0;
      let perfTier = isMobileOrLight ? 1 : 0; // 0 = full, 1 = no reflector/shadows, 2 = direct render (no composer)
      let lastFrameStart = performance.now();

      const updateThemeResources = (nextTheme: ThemeId) => {
        const tc = getThemeColors(nextTheme);
        (scene.fog as THREE.FogExp2).color.setHex(tc.fog);
        const oldHdri = hdri;
        hdri = createNightHDRI(renderer, nextTheme);
        scene.environment = hdri.envMap;
        scene.background = hdri.backgroundTex;
        oldHdri.dispose();

        plinth.frameMat.color.setHex(tc.frame);
        plinth.bedMat.color.setHex(tc.bed);
        socketMat.color.setHex(tc.socket);
        plinth.emissiveRailMat.color.setHex(tc.accent);
        plinth.emissiveRailMat.emissive.setHex(tc.accent);
        beamMatA.uniforms.uColor.value.setHex(tc.beamA);
        beamMatB.uniforms.uColor.value.setHex(tc.beamB);
        floorOverlayMat.color.setHex(tc.glass);
        hemiLight.color.setHex(tc.hemiSky);
        hemiLight.groundColor.setHex(tc.hemiGround);
        monolithMat.color.setHex(tc.monolith);
        if (reflector && reflector.material instanceof THREE.ShaderMaterial) {
          reflector.material.uniforms.color?.value?.setHex(tc.reflector);
        }
      };

      const tick = () => {
        if (disposed) return;
        if (pageHidden) {
          if (isSoftwareGl) frameId = window.setTimeout(tick, 250);
          else frameId = requestAnimationFrame(tick);
          return;
        }
        const now = performance.now();
        const rawDtMs = now - lastFrameStart;
        lastFrameStart = now;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsedTime += dt;

        // Fast adaptive quality step-down so frames stay locked near 60fps
        if (!isSoftwareGl && perfTier < 2 && rawDtMs > 0 && rawDtMs < 200) {
          if (rawDtMs > 22) {
            slowFrameCount++;
            if (slowFrameCount > 24) {
              slowFrameCount = 0;
              if (perfTier === 0) {
                perfTier = 1;
                if (reflector) reflector.visible = false;
                renderer.shadowMap.enabled = false;
                keyLight.castShadow = false;
              } else if (perfTier === 1) {
                perfTier = 2;
                renderer.setPixelRatio(1);
                if (composer) {
                  composer = null;
                }
                floorOverlayMat.transparent = false;
                floorOverlayMat.opacity = 1.0;
                renderer.shadowMap.enabled = false;
                keyLight.castShadow = false;
              }
            }
          } else if (slowFrameCount > 0) {
            slowFrameCount = Math.max(0, slowFrameCount - 1);
          }
        }

        const p = propsRef.current;

        // Skip expensive full-scene planar Reflector pass during overhead 'top' play (not visible behind plinth)
        if (reflector) {
          const showReflector =
            perfTier === 0 && (p.gameState === 'TITLE_MENU' || p.cameraPreset !== 'top');
          if (reflector.visible !== showReflector) {
            reflector.visible = showReflector;
            floorOverlayMat.transparent = showReflector;
            floorOverlayMat.opacity = showReflector ? 0.62 : 1.0;
          }
        }

        if (p.boardRectRef.current !== lastObservedBoardEl) {
          if (lastObservedBoardEl && resizeObserver) resizeObserver.unobserve(lastObservedBoardEl);
          lastObservedBoardEl = p.boardRectRef.current;
          if (lastObservedBoardEl && resizeObserver) resizeObserver.observe(lastObservedBoardEl);
          boardRectDirty = true;
        }
        if (p.gameState !== lastGameState) {
          lastGameState = p.gameState;
          boardRectDirty = true;
        }

        // Swap HDRI & theme colors smoothly when user switches theme
        if (p.themeId !== prevThemeRef.current) {
          prevThemeRef.current = p.themeId;
          updateThemeResources(p.themeId);
        }

        // Update animated uniforms
        beamMatA.uniforms.uTime.value = elapsedTime;
        beamMatB.uniforms.uTime.value = elapsedTime;
        pMat.uniforms.uTime.value = elapsedTime;
        outerRingMat.uniforms.uTime.value = elapsedTime;
        innerRingMat.uniforms.uTime.value = elapsedTime;
        auroraMat.uniforms.uTime.value = elapsedTime;

        // Fever lighting & volumetric shaft mood shift
        const tc = getThemeColors(p.themeId);
        const railTargetColor = p.isFever ? 0xfbbf24 : tc.accent;
        _color.setHex(railTargetColor);
        plinth.emissiveRailMat.color.lerp(_color, Math.min(1, dt * 6));
        plinth.emissiveRailMat.emissive.lerp(_color, Math.min(1, dt * 6));
        plinth.emissiveRailMat.emissiveIntensity = THREE.MathUtils.damp(
          plinth.emissiveRailMat.emissiveIntensity,
          p.isFever ? 2.4 + Math.sin(elapsedTime * 7) * 0.5 : 1.0 + Math.min(1.0, p.combo * 0.25),
          6,
          dt,
        );

        _color.setHex(p.isFever ? 0xfde047 : tc.beamA);
        beamMatA.uniforms.uColor.value.lerp(_color, Math.min(1, dt * 5));
        beamMatA.uniforms.uOpacity.value = THREE.MathUtils.damp(
          beamMatA.uniforms.uOpacity.value,
          p.isFever ? 0.24 : p.gameState === 'TITLE_MENU' ? 0.19 : 0.11,
          4,
          dt,
        );
        beamMatB.uniforms.uOpacity.value = THREE.MathUtils.damp(
          beamMatB.uniforms.uOpacity.value,
          p.isFever ? 0.22 : p.gameState === 'TITLE_MENU' ? 0.16 : 0.08,
          4,
          dt,
        );
        centerGlowLight.color.lerp(_color.setHex(p.isFever ? 0xfbbf24 : tc.accent), Math.min(1, dt * 5));
        centerGlowLight.intensity = THREE.MathUtils.damp(
          centerGlowLight.intensity,
          p.isFever ? 5.2 + Math.sin(elapsedTime * 6) * 1.1 : 2.8 + p.combo * 0.45,
          6,
          dt,
        );

        // Animate orbital energy rings, equalizer prism pillars, aurora intensity, shockwave & laser beams
        energyPulse = THREE.MathUtils.damp(energyPulse, 0, 3.6, dt);
        const speedMult = p.isFever ? 2.4 : 1 + Math.min(1.2, p.combo * 0.28) + energyPulse * 0.6;
        outerRingMat.uniforms.uSpeed.value = speedMult * 0.85;
        outerRingMat.uniforms.uColor.value.lerp(_color.setHex(p.isFever ? 0xfbbf24 : tc.accent), Math.min(1, dt * 5));
        innerRingMat.uniforms.uSpeed.value = -speedMult * 1.45;
        const ringTiltScale = p.gameState === 'PLAYING' && p.cameraPreset !== 'cinema' ? 0.35 : 1.0;
        outerRing.rotation.z = Math.sin(elapsedTime * 0.35) * 0.08 * ringTiltScale;
        innerRing.rotation.x = Math.cos(elapsedTime * 0.42) * 0.1 * ringTiltScale;

        auroraMat.uniforms.uIntensity.value = p.themeId === 'daylight'
          ? 0.06
          : p.isFever
            ? 0.56
            : 0.28 + Math.min(0.18, p.combo * 0.04);
        auroraMat.uniforms.uColorA.value.lerp(_color.setHex(p.isFever ? 0xfbbf24 : tc.beamA), Math.min(1, dt * 3));
        auroraMat.uniforms.uColorB.value.lerp(_color.setHex(p.isFever ? 0xf97316 : tc.beamB), Math.min(1, dt * 3));

        // Update 16 equalizer prism pillars ringing the arena flanks
        const eqColorHex = p.isFever ? 0xfde047 : tc.accent;
        eqMat.color.lerp(_color.setHex(eqColorHex), Math.min(1, dt * 6));
        eqMat.emissive.lerp(_color.setHex(eqColorHex), Math.min(1, dt * 6));
        eqMat.emissiveIntensity = 1.2 + (p.isFever ? 0.9 : 0) + energyPulse * 0.85;
        for (let i = 0; i < eqCount; i++) {
          const side = Math.floor(i / 4);
          const slot = (i % 4) - 1.5;
          const dist = 5.15;
          let ex = 0;
          let ez = 0;
          if (side === 0) {
            ex = slot * 1.7;
            ez = -dist;
          } else if (side === 1) {
            ex = dist;
            ez = slot * 1.7;
          } else if (side === 2) {
            ex = slot * 1.7;
            ez = dist;
          } else {
            ex = -dist;
            ez = slot * 1.7;
          }
          const wave = 0.5 + 0.5 * Math.sin(elapsedTime * (3.2 + (p.isFever ? 2.8 : 0)) + i * 0.9);
          const h = 0.35 + wave * (0.55 + Math.min(0.95, p.combo * 0.22) + (p.isFever ? 0.65 : 0)) + energyPulse * 0.95;
          _pos.set(ex, FLOOR_Y + 0.02, ez);
          _quat.identity();
          _scale.set(1, h, 1);
          _mat4.compose(_pos, _quat, _scale);
          eqInst.setMatrixAt(i, _mat4);
        }
        eqInst.instanceMatrix.needsUpdate = true;

        // Expanding 3D shockwave ring animation
        if (shockLife > 0) {
          shockLife = Math.max(0, shockLife - dt);
          const progress = 1 - shockLife / shockMaxLife;
          const eased = 1 - Math.pow(1 - progress, 3);
          const r = 1.2 + eased * shockScaleMax;
          shockMesh.scale.set(r, 1, r);
          shockMat.opacity = (1 - progress) * 0.85;
          shockMesh.visible = true;
        } else {
          shockMesh.visible = false;
        }

        // 3D volumetric laser beam pool update
        for (const slot of laserBeams3D) {
          if (slot.life > 0) {
            slot.life = Math.max(0, slot.life - dt);
            const t = slot.life / slot.maxLife;
            slot.mat.opacity = t * 0.95;
            const s = 0.4 + t * 1.8;
            slot.mesh.scale.set(1, s, s);
            slot.mesh.visible = true;
          } else {
            slot.mesh.visible = false;
          }
        }

        // Camera choreography:
        // - TITLE_MENU or 'cinema': lush orbiting 3/4 hero stage highlighting planar reflections & volumetric rays
        // - 'tilt': angled 3D showcase perspective
        // - 'top': calibrated overhead perspective aligned tightly to boardRef
        const isTitle = p.gameState === 'TITLE_MENU';
        let targetX = 0;
        let targetY = 12;
        let targetZ = 10.5;
        let targetLookX = 0;
        let targetLookY = 0;
        let targetLookZ = 0;

        if (isTitle || p.cameraPreset === 'cinema') {
          const orbitAngle = elapsedTime * (isTitle ? 0.22 : 0.36) + pointerNdcX * 0.28;
          const orbitR = isTitle ? 13.8 : 12.2;
          targetX = Math.sin(orbitAngle) * orbitR;
          targetY = (isTitle ? 6.2 : 5.4) + pointerNdcY * -0.9 + Math.sin(elapsedTime * 0.45) * 0.45;
          targetZ = Math.cos(orbitAngle) * orbitR;
          targetLookX = isTitle && window.innerWidth >= 1024 ? 2.4 : 0;
          targetLookY = -0.35;
          targetLookZ = 0;
        } else if (p.cameraPreset === 'tilt') {
          const ang = Math.sin(elapsedTime * 0.2) * 0.08 + pointerNdcX * 0.12;
          targetX = Math.sin(ang) * 6.2;
          targetY = 10.6 - pointerNdcY * 0.25;
          targetZ = Math.cos(ang) * 6.2;
          targetLookX = 0;
          targetLookY = -0.1;
          targetLookZ = 0;
        } else {
          // Exact pixel-aligned overhead camera matched to cached boardRef bounding rect
          if (boardRectDirty || !cachedBoardRect) {
            cachedBoardRect = p.boardRectRef.current?.getBoundingClientRect() ?? null;
            if (cachedBoardRect && cachedBoardRect.width > 40) {
              boardRectDirty = false;
            }
          }
          const rect = cachedBoardRect;
          const vw = cachedViewportW;
          const vh = cachedViewportH;
          if (rect && rect.width > 40 && rect.height > 40) {
            const innerBoardPx = Math.max(40, rect.width - 20);
            const fovRad = THREE.MathUtils.degToRad(camera.fov);
            const visibleWorldH = BOARD_SPAN * (vh / innerBoardPx);
            const dist = (visibleWorldH * 0.5) / Math.tan(fovRad * 0.5);
            // Adjust for the board block crown height so top faces align right under hit-targets
            targetY = dist + 0.32;

            const rectCenterX = rect.left + rect.width * 0.5;
            const rectCenterY = rect.top + rect.height * 0.5;
            const worldPerPx = visibleWorldH / vh;
            targetLookX = -(rectCenterX - vw * 0.5) * worldPerPx;
            targetLookZ = -(rectCenterY - vh * 0.5) * worldPerPx;
            // Subtle fixed forward offset keeps 3D cube bevels visible without heavy podium tilt or drag wobble
            targetX = targetLookX + pointerNdcX * 0.04;
            targetZ = targetLookZ + 0.72 + pointerNdcY * 0.03;
          }
        }

        // Apply kinetic camera kick on blasts
        cameraKick = THREE.MathUtils.damp(cameraKick, 0, 10, dt);
        const kickY = Math.sin(elapsedTime * 68) * cameraKick * 0.35;
        const kickX = Math.cos(elapsedTime * 57) * cameraKick * 0.25;

        const dampRate = isTitle || p.cameraPreset === 'cinema' ? 3.5 : p.cameraPreset === 'tilt' ? 4.8 : 14;
        camX = THREE.MathUtils.damp(camX, targetX, dampRate, dt);
        camY = THREE.MathUtils.damp(camY, targetY, dampRate, dt);
        camZ = THREE.MathUtils.damp(camZ, targetZ, dampRate, dt);
        lookX = THREE.MathUtils.damp(lookX, targetLookX, dampRate, dt);
        lookY = THREE.MathUtils.damp(lookY, targetLookY, dampRate, dt);
        lookZ = THREE.MathUtils.damp(lookZ, targetLookZ, dampRate, dt);

        camera.position.set(camX + kickX, camY + kickY, camZ);
        camera.lookAt(lookX, lookY, lookZ);

        const previewRowsChanged = p.previewClearRows !== lastPreviewRowsRef;
        if (previewRowsChanged) {
          lastPreviewRowsRef = p.previewClearRows;
          previewRowMask.fill(0);
          for (let i = 0; i < p.previewClearRows.length; i++) {
            const r = p.previewClearRows[i];
            if (r >= 0 && r < BOARD_SIZE) previewRowMask[r] = 1;
          }
        }
        const previewColsChanged = p.previewClearCols !== lastPreviewColsRef;
        if (previewColsChanged) {
          lastPreviewColsRef = p.previewClearCols;
          previewColMask.fill(0);
          for (let i = 0; i < p.previewClearCols.length; i++) {
            const c = p.previewClearCols[i];
            if (c >= 0 && c < BOARD_SIZE) previewColMask[c] = 1;
          }
        }
        const hintChanged = p.hintCells !== lastHintCellsRef;
        if (hintChanged) {
          lastHintCellsRef = p.hintCells;
          hintMask.fill(0);
          for (let i = 0; i < p.hintCells.length; i++) {
            const key = p.hintCells[i];
            const comma = key.indexOf(',');
            if (comma > 0) {
              const hr = key.charCodeAt(0) - 48;
              const hc = key.charCodeAt(comma + 1) - 48;
              if (hr >= 0 && hr < BOARD_SIZE && hc >= 0 && hc < BOARD_SIZE) {
                hintMask[hr * BOARD_SIZE + hc] = 1;
              }
            }
          }
        }

        const boardChanged = p.board !== lastBoardRef;
        if (boardChanged) {
          lastBoardRef = p.board;
          if (!isSoftwareGl && perfTier === 0) {
            renderer.shadowMap.needsUpdate = true;
          }
        }
        const bombChanged = p.bombHover !== lastBombHoverRef;
        if (bombChanged) lastBombHoverRef = p.bombHover;
        const feverChanged = p.isFever !== lastFeverState;
        if (feverChanged) lastFeverState = p.isFever;

        const hasLiveFx =
          p.isFever ||
          p.previewClearRows.length > 0 ||
          p.previewClearCols.length > 0 ||
          lastGemCount > 0 ||
          lastStarCount > 0 ||
          lastLaserCoreCount > 0;
        const blocksDirty =
          boardChanged ||
          previewRowsChanged ||
          previewColsChanged ||
          hintChanged ||
          bombChanged ||
          feverChanged ||
          blocksAnimating ||
          hasLiveFx;

        if (blocksDirty) {
          let blockCount = 0;
          let gemCount = 0;
          let starCount = 0;
          let laserCoreCount = 0;
          let iceCount = 0;
          let stillAnimating = false;

          for (let r = 0; r < BOARD_SIZE; r++) {
            const rowWillClear = previewRowMask[r] === 1;
            for (let c = 0; c < BOARD_SIZE; c++) {
              const idx = r * BOARD_SIZE + c;
              const cell = p.board[r]?.[c];
              if (!cell) {
                prevStamp[idx] = -1;
                cellAnimScale[idx] = 1;
                continue;
              }

              if (cell.stamp !== undefined && cell.stamp !== prevStamp[idx]) {
                prevStamp[idx] = cell.stamp;
                cellAnimScale[idx] = 1.24;
                stillAnimating = true;
              } else if (cellAnimScale[idx] > 1.002) {
                cellAnimScale[idx] = THREE.MathUtils.damp(cellAnimScale[idx], 1.0, 14, dt);
                stillAnimating = true;
              } else {
                cellAnimScale[idx] = 1;
              }

              const [wx, wz] = cellToWorld(r, c);
              const willClear = rowWillClear || previewColMask[c] === 1;
              const inBomb =
                p.bombHover !== null &&
                Math.abs(r - p.bombHover.r) <= 1 &&
                Math.abs(c - p.bombHover.c) <= 1;
              const isHint = hintMask[idx] === 1;

              const lift = willClear ? 0.14 + Math.sin(elapsedTime * 14) * 0.05 : inBomb ? 0.1 : 0;
              const sc = cellAnimScale[idx];
              const hScale = cell.ice === 2 ? 0.85 : 1.0;

              _pos.set(wx, BLOCK_BASE_Y + lift, wz);
              _quat.identity();
              _scale.set(sc, sc * hScale, sc);
              _mat4.compose(_pos, _quat, _scale);
              blocksInst.setMatrixAt(blockCount, _mat4);

              const pal = BLOCK_PALETTES[cell.color];
              _color.set(pal.base);
              if (willClear) {
                _color.lerp(_emissiveColor.set(0xfef08a), 0.55);
              } else if (inBomb) {
                _color.lerp(_emissiveColor.set(0xfb923c), 0.45);
              }
              blocksInst.setColorAt(blockCount, _color);

              const emBoost = p.isFever
                ? 1.9 + Math.sin(elapsedTime * 8 + idx) * 0.35
                : willClear
                  ? 2.2
                  : isHint
                    ? 1.8
                    : inBomb
                      ? 1.75
                      : 0.92;
              _emissiveColor.set(pal.light).multiplyScalar(emBoost);
              emissiveAttrArray[blockCount * 3] = _emissiveColor.r;
              emissiveAttrArray[blockCount * 3 + 1] = _emissiveColor.g;
              emissiveAttrArray[blockCount * 3 + 2] = _emissiveColor.b;
              blockCount++;

              if (cell.gem) {
                _pos.set(wx, BLOCK_BASE_Y + 0.96 + Math.sin(elapsedTime * 3.4 + idx) * 0.08, wz);
                _quat.setFromEuler(_euler.set(0, elapsedTime * 1.9 + idx, 0));
                _scale.set(1, 1, 1);
                _mat4.compose(_pos, _quat, _scale);
                gemsInst.setMatrixAt(gemCount++, _mat4);
              }

              if (cell.star) {
                _pos.set(wx, BLOCK_BASE_Y + 0.94 + Math.sin(elapsedTime * 3.8 + idx) * 0.07, wz);
                _quat.setFromEuler(_euler.set(Math.PI * 0.25, elapsedTime * 2.2 + idx, 0));
                _scale.set(1, 1, 1);
                _mat4.compose(_pos, _quat, _scale);
                starsInst.setMatrixAt(starCount++, _mat4);
              }

              if (cell.laser) {
                _pos.set(wx, BLOCK_BASE_Y + lift + 0.84 + Math.sin(elapsedTime * 5.2 + idx) * 0.04, wz);
                _quat.setFromEuler(_euler.set(0, cell.laser === 'v' ? Math.PI / 2 : 0, 0));
                const pulseSc = 0.94 + Math.sin(elapsedTime * 8.0 + idx) * 0.1;
                _scale.set(pulseSc, pulseSc, pulseSc);
                _mat4.compose(_pos, _quat, _scale);
                lasersInst.setMatrixAt(laserCoreCount++, _mat4);
              }

              if (cell.ice && cell.ice > 0) {
                _pos.set(wx, BLOCK_BASE_Y + lift, wz);
                _quat.identity();
                _scale.set(cell.ice === 2 ? 1.02 : 0.96, cell.ice === 2 ? 1.06 : 0.72, cell.ice === 2 ? 1.02 : 0.96);
                _mat4.compose(_pos, _quat, _scale);
                iceInst.setMatrixAt(iceCount++, _mat4);
              }
            }
          }

          blocksAnimating = stillAnimating;
          lastBlockCount = blockCount;
          lastGemCount = gemCount;
          lastStarCount = starCount;
          lastLaserCoreCount = laserCoreCount;
          lastIceCount = iceCount;

          blocksInst.count = blockCount;
          if (blockCount > 0) {
            blocksInst.instanceMatrix.needsUpdate = true;
            if (blocksInst.instanceColor) blocksInst.instanceColor.needsUpdate = true;
            emissiveAttr.needsUpdate = true;
          }

          gemsInst.count = gemCount;
          if (gemCount > 0) gemsInst.instanceMatrix.needsUpdate = true;

          starsInst.count = starCount;
          if (starCount > 0) starsInst.instanceMatrix.needsUpdate = true;

          lasersInst.count = laserCoreCount;
          if (laserCoreCount > 0) lasersInst.instanceMatrix.needsUpdate = true;

          iceInst.count = iceCount;
          if (iceCount > 0 && (boardChanged || previewRowsChanged || previewColsChanged || bombChanged)) {
            iceInst.instanceMatrix.needsUpdate = true;
          }
        }
        blocksInst.count = lastBlockCount;
        gemsInst.count = lastGemCount;
        starsInst.count = lastStarCount;
        lasersInst.count = lastLaserCoreCount;
        iceInst.count = lastIceCount;

        // Ghost preview instances (only upload GPU buffers when ghostCells actually change)
        if (p.ghostCells !== lastGhostRef) {
          lastGhostRef = p.ghostCells;
          let ghostCount = 0;
          if (!isTitle) {
            for (const g of p.ghostCells) {
              if (ghostCount >= 16) break;
              const [wx, wz] = cellToWorld(g.r, g.c);
              _pos.set(wx, BLOCK_BASE_Y + 0.06, wz);
              _quat.identity();
              _scale.set(0.95, 0.85, 0.95);
              _mat4.compose(_pos, _quat, _scale);
              ghostInst.setMatrixAt(ghostCount, _mat4);
              _color.set(g.valid ? BLOCK_PALETTES[g.color].light : '#ef4444');
              ghostInst.setColorAt(ghostCount, _color);
              ghostCount++;
            }
          }
          lastGhostCount = ghostCount;
          if (ghostCount > 0) {
            ghostInst.instanceMatrix.needsUpdate = true;
            if (ghostInst.instanceColor) ghostInst.instanceColor.needsUpdate = true;
          }
        }
        ghostInst.count = isTitle ? 0 : lastGhostCount;

        // Post-processing dynamic bloom & conditional motion blur decay
        bloomBoost = THREE.MathUtils.damp(bloomBoost, 0, 5.5, dt);
        blurVx = THREE.MathUtils.damp(blurVx, dragVx * 0.00022, 9, dt);
        blurVy = THREE.MathUtils.damp(blurVy, -dragVy * 0.00022, 9, dt);
        blurRadial = THREE.MathUtils.damp(blurRadial, 0, 7, dt);
        dragVx = THREE.MathUtils.damp(dragVx, 0, 12, dt);
        dragVy = THREE.MathUtils.damp(dragVy, 0, 12, dt);

        if (bloomPass) {
          bloomPass.strength = (p.isFever ? 0.52 : 0.34) + bloomBoost;
        }
        if (motionBlurPass) {
          const blurMag = Math.abs(blurVx) + Math.abs(blurVy) + blurRadial;
          if (blurMag > 0.0006) {
            motionBlurPass.enabled = true;
            motionBlurPass.uniforms.uVelocity.value.set(blurVx, blurVy);
            motionBlurPass.uniforms.uRadialStrength.value = blurRadial;
          } else {
            motionBlurPass.enabled = false;
          }
        }

        // Render via composer on real GPUs, or direct + afterDraw pacing on software WebGL
        if (composer && !isSoftwareGl) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        window.removeEventListener('scroll', invalidateBoardRect);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        resizeObserver?.disconnect();

        hdri.dispose();
        blockTex.dispose();
        floorTex.dispose();
        glowSprite.dispose();
        plinth.dispose();
        socketGeo.dispose();
        socketMat.dispose();
        blockGeo.dispose();
        blockMat.dispose();
        ghostMat.dispose();
        gemGeo.dispose();
        gemMat.dispose();
        starGeo.dispose();
        starMat.dispose();
        laserCoreGeo.dispose();
        laserCoreMat.dispose();
        iceGeo.dispose();
        iceMat.dispose();
        mirrorGeo.dispose();
        floorOverlayGeo.dispose();
        floorOverlayMat.dispose();
        monolithGeo.dispose();
        monolithMat.dispose();
        beamGeo.dispose();
        beamMatA.dispose();
        beamMatB.dispose();
        outerRingGeo.dispose();
        outerRingMat.dispose();
        innerRingGeo.dispose();
        innerRingMat.dispose();
        eqGeo.dispose();
        eqMat.dispose();
        auroraGeo.dispose();
        auroraMat.dispose();
        shockGeo.dispose();
        shockMat.dispose();
        laserBeamGeo.dispose();
        laserBeams3D.forEach((slot) => slot.mat.dispose());
        pGeo.dispose();
        pMat.dispose();
        composer?.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
      };
    }, []);

    return (
      <div
        ref={mountRef}
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      />
    );
  },
);
