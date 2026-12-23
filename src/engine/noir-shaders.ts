import * as THREE from 'three';

// Animated nocturnal rain-on-glass + distant bokeh city lights behind Venetian blinds
export function createRainWindowMaterial(initialAccentHex: number, initialSkyHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTension: { value: 0.2 },
      uAccent: { value: new THREE.Color(initialAccentHex) },
      uSky: { value: new THREE.Color(initialSkyHex) },
      uLightning: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uTension;
      uniform vec3 uAccent;
      uniform vec3 uSky;
      uniform float uLightning;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float rainStreak(vec2 uv, float speed, float scaleX, float seed) {
        vec2 st = vec2(uv.x * scaleX, uv.y * 2.2 + uTime * speed + seed);
        vec2 id = floor(st);
        vec2 f = fract(st);
        float n = hash21(id + seed);
        float dropX = 0.2 + 0.6 * n;
        float trail = smoothstep(0.06, 0.0, abs(f.x - dropX));
        float head = smoothstep(0.18, 0.0, abs(f.y - 0.12 - n * 0.4)) * smoothstep(0.14, 0.0, abs(f.x - dropX));
        float fadeY = smoothstep(0.0, 0.85, f.y) * step(0.18, fract(n * 17.3));
        return (trail * fadeY * 0.42 + head * 0.95) * step(0.48, n);
      }

      void main() {
        vec2 uv = vUv;

        // Vertical night sky gradient with moody horizon glow
        vec3 baseTop = uSky * 0.24;
        vec3 baseHor = mix(uSky * 0.48, uAccent * 0.36, 0.38 + uTension * 0.28);
        vec3 col = mix(baseHor, baseTop, smoothstep(0.08, 0.92, uv.y));

        // Distant soft cityscape silhouette band
        float cityId = floor(uv.x * 22.0);
        float bldgH = 0.16 + hash21(vec2(cityId, 3.7)) * 0.28;
        float isCity = step(uv.y, bldgH);
        col = mix(col, col * 0.32, isCity * 0.78);

        // Warm & accent bokeh windows on skyline
        vec2 winGrid = vec2(uv.x * 66.0, uv.y * 28.0);
        vec2 winId = floor(winGrid);
        vec2 winF = fract(winGrid);
        float winRnd = hash21(winId + 9.1);
        float lit = step(0.74, winRnd) * isCity;
        float winMask = smoothstep(0.28, 0.34, winF.x) * smoothstep(0.74, 0.68, winF.x)
                      * smoothstep(0.24, 0.32, winF.y) * smoothstep(0.76, 0.68, winF.y);
        float flicker = 0.85 + 0.15 * sin(uTime * 1.4 + winRnd * 40.0);
        vec3 winCol = winRnd > 0.89 ? uAccent * 1.75 : vec3(1.0, 0.84, 0.58);
        col += winCol * lit * winMask * 0.78 * flicker;

        // Soft glowing bokeh orb accents through misty glass
        float b1 = smoothstep(0.26, 0.0, length(uv - vec2(0.26 + sin(uTime * 0.12) * 0.02, 0.34)));
        float b2 = smoothstep(0.34, 0.0, length(uv - vec2(0.72 + cos(uTime * 0.1) * 0.02, 0.42)));
        col += uAccent * b1 * 0.42 + mix(uSky, uAccent, 0.45) * b2 * 0.3;

        // Layered falling rain streaks running down the pane
        float r1 = rainStreak(uv, 0.52 + uTension * 0.35, 34.0, 1.3);
        float r2 = rainStreak(uv, 0.82 + uTension * 0.42, 58.0, 7.9);
        float r3 = rainStreak(uv, 0.34 + uTension * 0.25, 22.0, 15.2);
        vec3 rainCol = mix(vec3(0.82, 0.9, 1.0), uAccent, 0.32);
        col += rainCol * (r1 * 0.44 + r2 * 0.28 + r3 * 0.34);

        // Occasional cool distant lightning burst
        col += mix(vec3(0.72, 0.86, 1.0), uAccent, 0.25) * uLightning * (0.48 + 0.55 * smoothstep(0.2, 1.0, uv.y));

        // Venetian blind horizontal slats
        float slatPhase = fract(uv.y * 14.0);
        float slatOpen = smoothstep(0.18, 0.28, slatPhase) * smoothstep(0.92, 0.82, slatPhase);
        float blindMask = mix(0.14, 1.0, slatOpen);
        col *= blindMask;

        // Vertical window frame mullions
        float mullionV = smoothstep(0.012, 0.022, abs(uv.x - 0.5));
        float frameEdge = smoothstep(0.0, 0.06, uv.x) * smoothstep(1.0, 0.94, uv.x)
                        * smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.92, uv.y);
        col *= mullionV * mix(0.2, 1.0, frameEdge);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthWrite: true,
  });
}

// Fresnel-softened volumetric light cone under the banker's brass lamp
export function createVolumetricConeMaterial(initialHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(initialHex) },
      uIntensity: { value: 0.24 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        // Soft edge fade (thickest in center, zero at silhouette edges)
        float facing = abs(dot(n, v));
        float edge = pow(facing, 1.85);
        // Strong near bulb (top vUv.y = 1), softly dissipating onto desk (vUv.y = 0)
        float vertical = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        float wisp = 0.86 + 0.14 * sin(vUv.x * 18.84 + uTime * 0.55) * cos(vUv.y * 8.0 - uTime * 0.4);
        float alpha = edge * vertical * uIntensity * wisp;
        gl_FragColor = vec4(uColor * (0.9 + 0.4 * vUv.y), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Rising coffee / cigarette smoke wisps above the noir desk
export function createSmokePlumeMaterial(initialHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(initialHex) },
      uOpacity: { value: 0.24 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uTime * 0.9 + p.y * 2.8) * 0.08 * uv.y;
        float curl = cos(uTime * 0.55 + p.y * 4.2) * 0.05 * uv.y;
        p.x += sway;
        p.z += curl;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      float wave(vec2 p) {
        return sin(p.x * 5.0 + uTime * 0.6) * cos(p.y * 6.0 - uTime * 1.15);
      }

      void main() {
        float center = 1.0 - smoothstep(0.0, 0.48, abs(vUv.x - 0.5 + wave(vUv) * 0.08 * vUv.y));
        float vertical = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float tuft = 0.6 + 0.4 * sin(vUv.y * 14.0 - uTime * 2.4 + vUv.x * 6.0);
        float a = center * vertical * tuft * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Soft diagonal Venetian-blinds gobo light cast across the leather blotter from the rain window
export function createBlindsGoboMaterial(initialHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(initialHex) },
      uIntensity: { value: 0.14 },
      uTime: { value: 0 },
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
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        // Diagonal slats angled away from the left rain window
        float diag = vUv.y * 8.5 + vUv.x * 2.2 + sin(uTime * 0.25) * 0.04;
        float slat = smoothstep(0.24, 0.42, fract(diag)) * smoothstep(0.92, 0.72, fract(diag));
        // Elliptical soft falloff toward blotter edges
        vec2 c = (vUv - 0.5) * vec2(1.9, 2.0);
        float radial = smoothstep(1.05, 0.18, length(c));
        // Stronger toward the window side (left / far edge)
        float windowBias = smoothstep(1.0, 0.12, vUv.x * 0.75 + vUv.y * 0.25);
        float alpha = slat * radial * (0.45 + 0.55 * windowBias) * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Custom GPU post-processing pass: subtle film grain, anamorphic vignette, and tension-reactive chromatic fringe
export const NoirFilmGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTension: { value: 0.2 },
    uFlash: { value: 0 },
    uTint: { value: new THREE.Color(0xd97706) },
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
    uniform float uTime;
    uniform float uTension;
    uniform float uFlash;
    uniform vec3 uTint;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);

      // Tension-driven subtle chromatic aberration near lens edges
      float chroma = (0.0008 + uTension * 0.0018 + uFlash * 0.003) * dist * 2.0;
      float r = texture2D(tDiffuse, vUv + centered * chroma).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - centered * chroma).b;
      vec3 col = vec3(r, g, b);

      // Soft split-tone grade (cool indigo shadows, warm/accented mid-highs)
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = vec3(0.03, 0.04, 0.06);
      col = mix(col + shadowTint * (1.0 - luma) * 0.5, col, smoothstep(0.0, 0.35, luma));
      col += uTint * smoothstep(0.45, 1.0, luma) * 0.04;

      // Subtle 35mm organic grain
      float grain = (rand(vUv + vec2(fract(uTime * 1.7), fract(uTime * 3.1))) - 0.5) * (0.028 + uTension * 0.015);
      col += grain;

      // One-shot impact flash
      col += uTint * uFlash * 0.14;

      // Anamorphic vignette framing the noir desk
      float vig = smoothstep(0.95, 0.28, dist * 1.15);
      col *= mix(0.56, 1.0, vig);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
