import * as THREE from 'three';

/**
 * Custom GLSL volumetric light shaft shader with soft Fresnel rim fade,
 * vertical atmospheric attenuation, and animated dust-haze shimmer.
 */
export function createVolumetricBeamMaterial(colorHex: number, opacity = 0.22): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(abs(dot(vNormalView, viewDir)), 1.65);

        // Soft vertical fade from emitter tip (top vUv.y=1) down into floor fog
        float vertical = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.72, vUv.y);

        // Animated volumetric haze streaks
        float n1 = noise(vec2(vUv.x * 7.0 + uTime * 0.09, vUv.y * 3.5 - uTime * 0.16));
        float n2 = noise(vec2(vUv.x * 13.0 - uTime * 0.06, vUv.y * 6.0 - uTime * 0.22));
        float haze = 0.62 + 0.38 * (n1 * 0.6 + n2 * 0.4);

        // Subtle god-ray radial striations
        float rays = 0.78 + 0.22 * sin(vUv.x * 37.699 + uTime * 0.35);

        float alpha = uOpacity * fresnel * vertical * haze * rays;
        gl_FragColor = vec4(uColor * (1.0 + fresnel * 0.45), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Custom radial + directional velocity screen-space Motion Blur post-processing shader.
 * Activated dynamically by camera shake, line-clear blasts, bomb detonations, and rapid drag.
 */
export const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVelocity: { value: new THREE.Vector2(0, 0) },
    uRadialStrength: { value: 0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uVelocity;
    uniform float uRadialStrength;
    uniform vec2 uCenter;
    varying vec2 vUv;

    void main() {
      float speed = length(uVelocity) + uRadialStrength;
      if (speed < 0.0005) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }

      vec2 toCenter = vUv - uCenter;
      vec2 blurVec = uVelocity + toCenter * uRadialStrength;

      // Clamp max smear so high-intensity blasts feel crisp & punchy
      float maxLen = 0.045;
      float len = length(blurVec);
      if (len > maxLen) {
        blurVec = blurVec * (maxLen / len);
      }

      vec4 accum = vec4(0.0);
      float totalWeight = 0.0;
      const int SAMPLES = 9;
      for (int i = 0; i < SAMPLES; i++) {
        float t = float(i) / float(SAMPLES - 1) - 0.5;
        float w = 1.0 - abs(t) * 1.15;
        vec2 sampleUv = clamp(vUv + blurVec * t, 0.001, 0.999);
        accum += texture2D(tDiffuse, sampleUv) * w;
        totalWeight += w;
      }
      vec4 blurred = accum / totalWeight;

      // Subtle chromatic energy fringe on peak motion blur hits
      float chroma = clamp(speed * 0.14, 0.0, 0.0045);
      if (chroma > 0.0008) {
        vec2 dir = normalize(blurVec + vec2(0.0001));
        float r = texture2D(tDiffuse, clamp(vUv + dir * chroma, 0.001, 0.999)).r;
        float b = texture2D(tDiffuse, clamp(vUv - dir * chroma, 0.001, 0.999)).b;
        blurred.r = mix(blurred.r, r, 0.35);
        blurred.b = mix(blurred.b, b, 0.35);
      }

      gl_FragColor = blurred;
    }
  `,
};

/**
 * GPU-accelerated particle system ShaderMaterial with per-particle birth time,
 * velocity, size, gravity, twinkle, and additive HDR bloom response.
 */
export function createGPUParticleMaterial(spriteTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: spriteTex },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aVelocity;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aBirth;
      attribute float aLife;
      attribute float aGravity;
      attribute float aMode; // 0 = burst spark, 1 = ambient floating stardust

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        float age = uTime - aBirth;

        if (aMode > 0.5) {
          // Ambient night dust & rising embers looping smoothly in world space
          float t = mod(uTime * 0.5 + aBirth * 17.0, 12.0);
          pos.x += sin(uTime * 0.45 + aBirth * 31.0) * 0.7;
          pos.z += cos(uTime * 0.38 + aBirth * 23.0) * 0.7;
          pos.y = mod(pos.y + uTime * aVelocity.y, 12.0) - 0.8;
          float twinkle = 0.5 + 0.5 * sin(uTime * 2.6 + aBirth * 41.0);
          vAlpha = twinkle * smoothstep(-0.8, 1.0, pos.y) * smoothstep(11.2, 8.2, pos.y) * 0.75;
          vColor = aColor;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(1.0, -mvPosition.z)), 1.5, 24.0);
          gl_Position = projectionMatrix * mvPosition;
          return;
        }

        // Dynamic GPU burst particle with drag & gravity
        if (age < 0.0 || age > aLife) {
          vAlpha = 0.0;
          gl_PointSize = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        float norm = age / aLife;
        float drag = 1.0 - exp(-age * 2.2);
        pos += aVelocity * (drag * 0.48) + vec3(0.0, -0.5 * aGravity * age * age, 0.0);

        vColor = mix(vec3(1.0, 1.0, 1.0), aColor, smoothstep(0.0, 0.18, norm));
        vAlpha = pow(1.0 - norm, 1.35);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(aSize * (1.0 - norm * 0.55) * uPixelRatio * (210.0 / max(1.0, -mvPosition.z)), 1.5, 64.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a <= 0.01) discard;
        gl_FragColor = vec4(vColor * (1.15 + tex.r * 0.6), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Animated segmented neon orbital ring encircling the floating arena plinth.
 */
export function createOrbitalRingMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uOpacity: { value: 0.65 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uSpeed;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float t = vUv.x * 6.2831853 + uTime * uSpeed;
        float arc1 = smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(t * 2.0));
        float arc2 = smoothstep(0.55, 0.95, 0.5 + 0.5 * sin(t * 5.0 - uTime * 1.4));
        float pulse = 0.6 + 0.4 * sin(uTime * 3.0);
        float alpha = uOpacity * (0.28 + 0.52 * arc1 + 0.3 * arc2) * pulse;
        gl_FragColor = vec4(uColor * (1.2 + arc2 * 0.8), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Animated flowing sky aurora curtain hovering high behind the monolith skyline
 * and reflecting crisply inside the planar mirror deck.
 */
export function createAuroraRibbonMaterial(colorA: number, colorB: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uTime: { value: 0 },
      uIntensity: { value: 0.38 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(uv.y * 3.0 + uTime * 0.25 + uv.x * 6.28) * 1.4;
        p.z += cos(uv.x * 9.42 - uTime * 0.22) * 1.1;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float w1 = 0.5 + 0.5 * sin(vUv.x * 18.84 + uTime * 0.35 + sin(vUv.y * 5.0));
        float w2 = 0.5 + 0.5 * cos(vUv.x * 31.41 - uTime * 0.42);
        float vertical = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        float streak = pow(w1 * 0.65 + w2 * 0.35, 1.6);
        vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(vUv.x * 12.56 + uTime * 0.25));
        float alpha = uIntensity * vertical * streak;
        gl_FragColor = vec4(col * 1.4, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
