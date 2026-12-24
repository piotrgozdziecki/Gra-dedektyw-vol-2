'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import heroDeskFallback from '@/src/assets/images/hero_noir_desk_1798042280390.jpg';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildNoirDeskProps } from '@/src/engine/noir-props';
import {
  computeResponsiveCameraOffset,
  createFpsGuard,
} from '@/src/engine/noir-adaptive';
import {
  emitNoirPropClick,
  ensureInitialRenderQuality,
  setRenderEngineQuality,
  subscribeActiveInspectedProp,
  subscribeNoirPulse,
  subscribePropAction,
  subscribeRenderEngineQuality,
  type NoirPropId,
  type PropActionKind,
  type RenderEngineQuality,
} from '@/src/engine/noir-engine-bus';
import {
  createBlindsGoboMaterial,
  createRainWindowMaterial,
  NoirFilmGradeShader,
} from '@/src/engine/noir-shaders';
import {
  createClockDialTexture,
  createContactShadowTexture,
  createCorkMaps,
  createDossierPaperTexture,
  createLeatherBlotterMaps,
  createVuMeterTexture,
  createWalnutWoodMaps,
} from '@/src/engine/noir-textures';
import {
  computeTensionLighting,
  getCameraPreset,
  getThemeScenePalette,
  type NoirCameraStage,
} from '@/src/lib/noir-scene-config';
import type { ThemeSlug } from '@/src/types/game';

interface NoirDesk3DProps {
  theme: ThemeSlug;
  tension?: number;
  stage?: NoirCameraStage;
  reducedMotion?: boolean;
  /** When true, hides heavy scrim logic from parent and boosts interactive pointer orbit range */
  inspectMode?: boolean;
}

// Reusable scratch math objects (zero GC in render loop)
const _targetPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0.35, 0.92, -0.55);
const _scratchColor = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.08);
const _deskHit = new THREE.Vector3();
const _hoverBox = new THREE.Box3();
const _hoverCenter = new THREE.Vector3();

function createBokehDustTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,244,214,0.85)');
    grad.addColorStop(0.28, 'rgba(255,214,150,0.42)');
    grad.addColorStop(0.68, 'rgba(255,190,110,0.08)');
    grad.addColorStop(1, 'rgba(255,180,90,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function NoirDesk3D({
  theme,
  tension = 22,
  stage = 'home',
  reducedMotion = false,
  inspectMode = false,
}: NoirDesk3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ theme, tension, stage, reducedMotion, inspectMode });
  const [contextLost, setContextLost] = useState(false);
  const [activeQualityLabel, setActiveQualityLabel] = useState<RenderEngineQuality>('cinematic');

  useEffect(() => {
    stateRef.current = { theme, tension, stage, reducedMotion, inspectMode };
  }, [theme, tension, stage, reducedMotion, inspectMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;

    const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobileDevice =
      window.innerWidth <= 820 ||
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent);
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();
    const useSafeDirectPath = isSoftwareGl || isMobileDevice;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      queueMicrotask(() => setContextLost(true));
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const initialPalette = getThemeScenePalette(stateRef.current.theme);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialPalette.bgHex);
    scene.fog = new THREE.FogExp2(initialPalette.fogHex, 0.036);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const initialCam = getCameraPreset(stateRef.current.stage);
    const camera = new THREE.PerspectiveCamera(initialCam.fov, width / height, 0.1, 48);
    camera.position.set(...initialCam.pos);
    _currentLook.set(...initialCam.target);
    camera.lookAt(_currentLook);

    // 3-point noir cinema lighting rig + warm banker spotlight + cool rain window rim
    const hemi = new THREE.HemisphereLight(initialPalette.fillSkyHex, initialPalette.fillGroundHex, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(initialPalette.keyHex, 2.35);
    keyLight.position.set(3.4, 6.2, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialPalette.rimHex, 1.55);
    rimLight.position.set(-4.6, 3.8, -4.2);
    scene.add(rimLight);

    const lampSpot = new THREE.SpotLight(initialPalette.lampSpotHex, 12.2, 12, Math.PI * 0.3, 0.62, 1.45);
    lampSpot.position.set(-0.05, 2.25, -0.58);
    lampSpot.target.position.set(0.85, 0.0, 0.35);
    scene.add(lampSpot);
    scene.add(lampSpot.target);

    const windowFill = new THREE.PointLight(initialPalette.rimHex, 3.4, 9.5, 1.5);
    windowFill.position.set(-3.2, 2.4, -2.1);
    scene.add(windowFill);

    let studioSoftbox: THREE.RectAreaLight | null = null;
    if (!useSafeDirectPath) {
      RectAreaLightUniformsLib.init();
      studioSoftbox = new THREE.RectAreaLight(initialPalette.keyHex, 2.2, 3.4, 1.6);
      studioSoftbox.position.set(1.8, 3.0, 2.2);
      studioSoftbox.lookAt(0.6, 0.1, 0);
      scene.add(studioSoftbox);
    }

    const disposables: Array<{ dispose: () => void }> = [envTex];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const walnut = createWalnutWoodMaps(maxAniso);
    const leather = createLeatherBlotterMaps(maxAniso);
    const cork = createCorkMaps(maxAniso);
    const paperTex = createDossierPaperTexture(maxAniso, '#b91c1c');
    const contactTex = createContactShadowTexture();
    const clockDialTex = createClockDialTexture(maxAniso);
    const vuMeterTex = createVuMeterTexture(maxAniso);
    disposables.push(
      walnut.map,
      walnut.bumpMap,
      leather.map,
      leather.bumpMap,
      cork.map,
      cork.bumpMap,
      paperTex,
      contactTex,
      clockDialTex,
      vuMeterTex
    );

    const deskMat = track(
      new THREE.MeshStandardMaterial({
        color: initialPalette.deskHex,
        map: walnut.map,
        bumpMap: walnut.bumpMap,
        bumpScale: 0.02,
        roughness: 0.56,
        metalness: 0.12,
      })
    );
    const blotterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: leather.map,
        bumpMap: leather.bumpMap,
        bumpScale: 0.015,
        roughness: 0.82,
        metalness: 0.08,
      })
    );
    const corkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd0b898,
        map: cork.map,
        bumpMap: cork.bumpMap,
        bumpScale: 0.03,
        roughness: 0.94,
        metalness: 0.02,
      })
    );
    const brassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdcb357,
        metalness: 0.94,
        roughness: 0.18,
        clearcoat: 0.55,
      })
    );
    const darkMetalMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1c1f24, metalness: 0.78, roughness: 0.36 })
    );
    const paperMat = track(
      new THREE.MeshStandardMaterial({ color: 0xded3be, map: paperTex, roughness: 0.9, metalness: 0 })
    );
    const folderMat = track(
      new THREE.MeshStandardMaterial({ color: 0x94754b, roughness: 0.86, metalness: 0.02 })
    );
    const crimsonMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.32,
        metalness: 0.16,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.55,
      })
    );
    const porcelainMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xded6c8,
        roughness: 0.14,
        metalness: 0.02,
        clearcoat: 1.0,
      })
    );
    const lensMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdceeff,
        roughness: 0.05,
        metalness: 0.0,
        transmission: isSoftwareGl ? 0 : 0.88,
        transparent: true,
        opacity: isSoftwareGl ? 0.36 : 1.0,
        ior: 1.52,
        thickness: 0.16,
        clearcoat: 1.0,
        depthWrite: false,
      })
    );
    const clockDialMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: clockDialTex,
        roughness: 0.55,
        metalness: 0.12,
      })
    );
    const vuMeterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: vuMeterTex,
        emissive: 0xd99b42,
        emissiveMap: vuMeterTex,
        emissiveIntensity: 0.42,
        roughness: 0.45,
        metalness: 0.05,
      })
    );

    // Desk slab & raised stitched saddle-leather blotter
    const desk = new THREE.Mesh(track(new THREE.BoxGeometry(13.5, 0.36, 6.4)), deskMat);
    desk.position.set(0.4, -0.18, 0);
    desk.receiveShadow = true;
    scene.add(desk);

    const blotter = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.032, 3.0)), blotterMat);
    blotter.position.set(0.65, 0.016, 0.22);
    blotter.receiveShadow = true;
    scene.add(blotter);

    // Subtle Venetian-blinds gobo light projection angled from the rain window across the blotter
    const blindsGoboMat = track(createBlindsGoboMaterial(initialPalette.rimHex));
    const blindsGobo = new THREE.Mesh(track(new THREE.PlaneGeometry(7.8, 4.4)), blindsGoboMat);
    blindsGobo.rotation.x = -Math.PI / 2;
    blindsGobo.position.set(0.1, 0.041, 0.12);
    blindsGobo.renderOrder = 2;
    scene.add(blindsGobo);

    // Studio plaster back wall with subtle vertical architectural wainscoting ribs
    const backWallMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f0e13,
        roughness: 0.96,
        metalness: 0.04,
      })
    );
    const backWall = new THREE.Mesh(track(new THREE.PlaneGeometry(22, 10)), backWallMat);
    backWall.position.set(0, 3.7, -2.92);
    scene.add(backWall);

    // Beveled walnut desk edge trim & architectural wall dado rail (removes flat grey horizon gap)
    const backTrim = new THREE.Mesh(track(new THREE.BoxGeometry(13.5, 0.14, 0.16)), deskMat);
    backTrim.position.set(0.4, 0.04, -2.84);
    scene.add(backTrim);
    const dadoRail = new THREE.Mesh(track(new THREE.BoxGeometry(22, 0.14, 0.12)), deskMat);
    dadoRail.position.set(0, 0.58, -2.88);
    scene.add(dadoRail);
    const brassStrip = new THREE.Mesh(track(new THREE.BoxGeometry(22, 0.028, 0.13)), brassMat);
    brassStrip.position.set(0, 0.655, -2.875);
    scene.add(brassStrip);

    const ribGeo = track(new THREE.BoxGeometry(0.08, 7.6, 0.06));
    const ribMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1a1518,
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    for (let rx = -6.4; rx <= 6.8; rx += 1.1) {
      if (rx > -5.5 && rx < -1.1) continue; // leave rain window unobstructed
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(rx, 3.6, -2.89);
      scene.add(rib);
    }

    // Animated GLSL Rain-Streaked Noir Window with Venetian Blinds on the left-center horizon
    const rainWindowMat = track(
      createRainWindowMaterial(initialPalette.rimHex, initialPalette.fillSkyHex)
    );
    const rainWindow = new THREE.Mesh(track(new THREE.PlaneGeometry(4.4, 3.8)), rainWindowMat);
    rainWindow.position.set(-3.3, 2.35, -2.84);
    scene.add(rainWindow);

    // Dark oak window frame molding
    const winFrameH = track(new THREE.BoxGeometry(4.64, 0.16, 0.18));
    const winFrameV = track(new THREE.BoxGeometry(0.16, 3.96, 0.18));
    const wfT = new THREE.Mesh(winFrameH, deskMat);
    wfT.position.set(-3.3, 4.28, -2.79);
    const wfB = new THREE.Mesh(winFrameH, deskMat);
    wfB.position.set(-3.3, 0.42, -2.79);
    const wfL = new THREE.Mesh(winFrameV, deskMat);
    wfL.position.set(-5.54, 2.35, -2.79);
    const wfR = new THREE.Mesh(winFrameV, deskMat);
    wfR.position.set(-1.06, 2.35, -2.79);
    scene.add(wfT, wfB, wfL, wfR);

    // Build all composite hero desk props
    const props = buildNoirDeskProps(
      scene,
      {
        deskMat,
        blotterMat,
        corkMat,
        brassMat,
        darkMetalMat,
        paperMat,
        folderMat,
        crimsonMat,
        lensMat,
        porcelainMat,
        clockDialMat,
        vuMeterMat,
      },
      initialPalette.lampShadeHex,
      initialPalette.lampSpotHex,
      isSoftwareGl,
      track
    );

    // Radial contact shadows grounding key props
    const contactMat = track(
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.56, depthWrite: false })
    );
    const contactGeo = track(new THREE.CircleGeometry(0.68, 24));
    [
      [-0.35, 0.034, -0.78, 1.0],
      [0.55, 0.033, 0.55, 1.58],
      [2.25, 0.033, -0.12, 0.9],
      [0.95, 0.033, -0.58, 0.48],
      [2.9, 0.033, -0.78, 0.72],
    ].forEach(([cx, cy, cz, sc]) => {
      const disc = new THREE.Mesh(contactGeo, contactMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(cx, cy, cz);
      disc.scale.setScalar(sc);
      scene.add(disc);
    });

    // Dynamic detective flashlight spotlight & pulsing hotspot hover halo ring (active in Room Search / Inspect)
    const searchSpot = new THREE.SpotLight(0xffe6b3, 0, 10, Math.PI * 0.16, 0.72, 1.35);
    searchSpot.position.set(0.35, 3.1, 2.2);
    searchSpot.target.position.set(0.35, 0.08, 0.1);
    scene.add(searchSpot);
    scene.add(searchSpot.target);

    const hotspotRingGeo = track(new THREE.RingGeometry(0.24, 0.31, 32));
    const hotspotRingMat = track(
      new THREE.MeshBasicMaterial({
        color: initialPalette.accentHex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const hotspotRing = new THREE.Mesh(hotspotRingGeo, hotspotRingMat);
    hotspotRing.rotation.x = -Math.PI / 2;
    hotspotRing.visible = false;
    scene.add(hotspotRing);

    // Soft glowing golden bokeh dust motes drifting inside lamp cone & window rays
    const dustCount = 72;
    const dustTex = track(createBokehDustTexture());
    const dustSeeds = Array.from({ length: dustCount }, () => {
      const nearLamp = Math.random() < 0.65;
      return {
        x: nearLamp ? (Math.random() - 0.5) * 3.2 + 0.45 : (Math.random() - 0.5) * 3.8 - 2.6,
        y: 0.25 + Math.random() * 2.8,
        z: nearLamp ? (Math.random() - 0.5) * 2.2 - 0.25 : (Math.random() - 0.5) * 2.4 - 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.09 + Math.random() * 0.18,
      };
    });
    const dustPositions = new Float32Array(dustCount * 3);
    dustSeeds.forEach((s, idx) => {
      dustPositions[idx * 3] = s.x;
      dustPositions[idx * 3 + 1] = s.y;
      dustPositions[idx * 3 + 2] = s.z;
    });
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = track(
      new THREE.PointsMaterial({
        color: initialPalette.dustHex,
        map: dustTex,
        size: 0.095,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    scene.add(dustPoints);

    // GPU Post-Processing Pipeline (Bloom + Custom Film Grade & Tension Chromatic Pass)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let filmPass: ShaderPass | null = null;
    let activeQuality: RenderEngineQuality = ensureInitialRenderQuality(isSoftwareGl);

    if (!useSafeDirectPath) {
      try {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.55, 0.72);
        composer.addPass(bloomPass);
        filmPass = new ShaderPass(NoirFilmGradeShader);
        filmPass.uniforms.uTint.value.setHex(initialPalette.accentHex);
        composer.addPass(filmPass);
        composer.addPass(new OutputPass());
      } catch {
        composer?.dispose();
        composer = null;
        bloomPass = null;
        filmPass = null;
      }
    }

    const fpsGuard = createFpsGuard({
      slowFrameMs: 40,
      sampleWindow: 45,
      warmupFrames: 75,
      cooldownFrames: 120,
    });
    let lampOn = true;
    let lampBlend = 1;

    const applyQualityProfile = (q: RenderEngineQuality) => {
      activeQuality = q;
      fpsGuard.reset();
      const allowShadows = !isSoftwareGl && q !== 'performance';
      renderer.shadowMap.enabled = allowShadows;
      keyLight.castShadow = allowShadows;
      if (studioSoftbox) {
        studioSoftbox.visible = !useSafeDirectPath && q === 'cinematic';
      }
      if (bloomPass) {
        bloomPass.enabled = q === 'cinematic';
        bloomPass.strength = q === 'cinematic' ? 0.38 : 0;
      }
      if (filmPass) {
        filmPass.enabled = q !== 'performance';
      }
      const maxDpr = isSoftwareGl || q === 'performance' ? 1 : q === 'balanced' || isMobileDevice ? 1.5 : 2;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      bloomPass?.resolution.set(w, h);
      setActiveQualityLabel(q);
    };

    applyQualityProfile(activeQuality);
    if (!useSafeDirectPath) {
      renderer.compile(scene, camera);
    }

    const unsubQuality = subscribeRenderEngineQuality(applyQualityProfile);

    // Camera Trauma Shake & Flash Pulse Bus
    let trauma = 0;
    let flashPower = 0;
    let fovPunch = 0;
    let nextLightningAt = 3;
    let lightningPower = 0;

    const unsubPulse = subscribeNoirPulse((evt) => {
      trauma = Math.min(1, trauma + evt.trauma);
      if (evt.flashStrength) {
        flashPower = Math.min(2, flashPower + evt.flashStrength);
      }
      if (evt.focusBoost) {
        fovPunch = Math.min(8, fovPunch + evt.focusBoost);
      }
    });

    let activeActionProp: NoirPropId | null = null;
    let actionTimer = 0;
    let actionKind: PropActionKind | null = null;

    const unsubAction = subscribePropAction((evt) => {
      activeActionProp = evt.propId;
      actionKind = evt.action;
      actionTimer = 1.4; // 1.4 seconds smooth animation duration
    });

    const unsubInspected = subscribeActiveInspectedProp((prop) => {
      if (!prop) {
        activeActionProp = null;
        actionKind = null;
      }
    });

    let pointerX = 0;
    let pointerY = 0;
    let inspectYaw = 0;
    let inspectPitch = 0;
    let inspectZoom = 0;
    let draggingOrbit = false;
    let dragMovedPx = 0;
    let lastDragX = 0;
    let lastDragY = 0;
    let hoveredPropId: NoirPropId | null = null;
    const propRecoil = new Map<NoirPropId, { group: THREE.Object3D; baseY: number; amp: number }>();

    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      if (draggingOrbit && stateRef.current.inspectMode) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        dragMovedPx += Math.hypot(dx, dy);
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        inspectYaw = THREE.MathUtils.clamp(inspectYaw - dx * 0.0085, -1.85, 1.85);
        inspectPitch = THREE.MathUtils.clamp(inspectPitch + dy * 0.0055, -0.55, 0.85);
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Raycasted 3D prop click & throttled hover cursor feedback — never steals UI clicks
    const isBackdropTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'BODY' || tag === 'MAIN' || tag === 'HTML') return true;
      return target.dataset?.noirBackdrop === 'true';
    };

    let lastHoverCheckMs = 0;
    let isHoveringProp = false;
    const onPointerHover = (e: PointerEvent) => {
      if (!isBackdropTarget(e.target)) {
        if (isHoveringProp) {
          isHoveringProp = false;
          hoveredPropId = null;
          hotspotRing.visible = false;
          document.body.style.cursor = '';
        }
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheckMs < 85) return;
      lastHoverCheckMs = now;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      _ndc.x = (e.clientX / w) * 2 - 1;
      _ndc.y = -(e.clientY / h) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(props.interactiveGroups, true);
      const hovering = hits.length > 0;
      hoveredPropId = hovering ? (hits[0].object.userData?.noirProp as NoirPropId | undefined) ?? null : null;
      if (hovering && hoveredPropId) {
        const rootGroup = props.interactiveGroups.find((g) => g.userData?.noirProp === hoveredPropId);
        if (rootGroup) {
          _hoverBox.setFromObject(rootGroup);
          _hoverBox.getCenter(_hoverCenter);
          hotspotRing.position.set(_hoverCenter.x, Math.max(0.04, _hoverBox.min.y + 0.025), _hoverCenter.z);
          hotspotRing.rotation.x = hoveredPropId === 'board' ? 0 : -Math.PI / 2;
          hotspotRing.visible = true;
        }
      } else {
        hotspotRing.visible = false;
      }
      if (hovering !== isHoveringProp) {
        isHoveringProp = hovering;
        document.body.style.cursor = hovering ? 'pointer' : '';
      }
    };
    window.addEventListener('pointermove', onPointerHover, { passive: true });

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !isBackdropTarget(e.target)) return;
      if (stateRef.current.inspectMode) {
        draggingOrbit = true;
        dragMovedPx = 0;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
      }
    };
    window.addEventListener('pointerdown', onPointerDown);

    const onPointerUp = (e: PointerEvent) => {
      const wasDrag = draggingOrbit && dragMovedPx > 9;
      draggingOrbit = false;
      if (wasDrag) return;
      if (e.button !== 0 || !isBackdropTarget(e.target)) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      _ndc.x = (e.clientX / w) * 2 - 1;
      _ndc.y = -(e.clientY / h) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(props.interactiveGroups, true);
      if (hits.length === 0) return;
      const propId = hits[0].object.userData?.noirProp as NoirPropId | undefined;
      if (!propId) return;
      if (propId === 'lamp') {
        lampOn = !lampOn;
      }
      const rootGroup = props.interactiveGroups.find((g) => g.userData?.noirProp === propId);
      if (rootGroup) {
        const prev = propRecoil.get(propId);
        propRecoil.set(propId, { group: rootGroup, baseY: prev ? prev.baseY : rootGroup.position.y, amp: 0.085 });
      }
      trauma = Math.min(1, trauma + (propId === 'gavel' || propId === 'phone' ? 0.28 : 0.14));
      flashPower = Math.min(1.5, flashPower + (propId === 'lamp' ? 0.5 : 0.35));
      emitNoirPropClick(propId);
    };
    window.addEventListener('pointerup', onPointerUp);

    const onWheel = (e: WheelEvent) => {
      if (!stateRef.current.inspectMode || !isBackdropTarget(e.target)) return;
      inspectZoom = THREE.MathUtils.clamp(inspectZoom + e.deltaY * 0.0022, -1.55, 1.1);
    };
    window.addEventListener('wheel', onWheel, { passive: true });

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      bloomPass?.resolution.set(w, h);
    };
    window.addEventListener('resize', onResize);

    const startMs = performance.now();
    let lastMs = startMs;
    let frameId = 0;
    let disposed = false;
    let paused = typeof document !== 'undefined' && document.hidden;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed || paused) return;
      const nowMs = performance.now();
      const rawDelta = Math.max(0.001, (nowMs - lastMs) / 1000);
      const delta = Math.min(0.05, rawDelta);
      const elapsed = (nowMs - startMs) / 1000;
      lastMs = nowMs;

      if (!isSoftwareGl && rawDelta < 0.25) {
        const lowerQ = fpsGuard.recordDeltaSec(rawDelta, activeQuality);
        if (lowerQ) {
          setRenderEngineQuality(lowerQ, { persist: false });
        }
      }

      const {
        theme: curTheme,
        tension: curTension,
        stage: curStage,
        reducedMotion: curReduced,
        inspectMode: curInspect,
      } = stateRef.current;
      const motionOff = curReduced || osReduced;
      const pal = getThemeScenePalette(curTheme);
      const tLight = computeTensionLighting(curTension);
      const normTension = Math.max(0, Math.min(1, curTension / 100));

      // Decay impulses
      trauma = Math.max(0, trauma - delta * 1.45);
      flashPower = Math.max(0, flashPower - delta * 2.2);
      fovPunch = Math.max(0, fovPunch - delta * 4.5);
      lampBlend = THREE.MathUtils.damp(lampBlend, lampOn ? 1 : 0.14, 7.5, delta);

      // Subtle atmospheric lightning outside the rain window
      if (!motionOff && elapsed >= nextLightningAt) {
        lightningPower = 0.85 + Math.random() * 0.35;
        nextLightningAt = elapsed + (normTension > 0.6 ? 5 + Math.random() * 6 : 11 + Math.random() * 14);
      }
      lightningPower = Math.max(0, lightningPower - delta * 3.8);

      // Update GLSL uniforms
      rainWindowMat.uniforms.uTime.value = elapsed;
      rainWindowMat.uniforms.uTension.value = normTension;
      rainWindowMat.uniforms.uLightning.value = motionOff ? 0 : lightningPower;
      rainWindowMat.uniforms.uAccent.value.lerp(_scratchColor.setHex(pal.rimHex), motionOff ? 1 : delta * 2.6);
      rainWindowMat.uniforms.uSky.value.lerp(_scratchColor.setHex(pal.fillSkyHex), motionOff ? 1 : delta * 2.6);

      blindsGoboMat.uniforms.uTime.value = elapsed;
      blindsGoboMat.uniforms.uColor.value.lerp(_scratchColor.setHex(pal.keyHex), motionOff ? 1 : delta * 2.4);
      blindsGoboMat.uniforms.uIntensity.value =
        (0.24 + normTension * 0.08) * (1 + lightningPower * 1.9);

      props.volumetricMat.uniforms.uTime.value = elapsed;
      props.volumetricMat.uniforms.uColor.value.lerp(_scratchColor.setHex(pal.lampSpotHex), motionOff ? 1 : delta * 2.4);
      props.smokeMat.uniforms.uTime.value = elapsed;

      // Smooth palette lighting interpolation
      const lerpRate = motionOff ? 1 : delta * 2.6;
      const fogObj = scene.fog as THREE.FogExp2;
      (scene.background as THREE.Color).lerp(_scratchColor.setHex(pal.bgHex), lerpRate);
      fogObj.color.lerp(_scratchColor.setHex(pal.fogHex), lerpRate);
      fogObj.density = 0.036 + normTension * 0.018;
      hemi.color.lerp(_scratchColor.setHex(pal.fillSkyHex), lerpRate);
      hemi.groundColor.lerp(_scratchColor.setHex(pal.fillGroundHex), lerpRate);
      keyLight.color.lerp(_scratchColor.setHex(pal.keyHex), lerpRate);
      keyLight.intensity = 2.25 + normTension * 0.25 + lightningPower * 1.4;
      rimLight.color.lerp(_scratchColor.setHex(pal.rimHex), lerpRate);
      rimLight.intensity = 1.48 * tLight.rimIntensityBoost + lightningPower * 1.8;
      windowFill.color.lerp(_scratchColor.setHex(pal.rimHex), lerpRate);
      windowFill.intensity = 3.2 + lightningPower * 6.5 + flashPower * 2.0;
      lampSpot.color.lerp(_scratchColor.setHex(pal.lampSpotHex), lerpRate);
      dustMat.color.lerp(_scratchColor.setHex(pal.dustHex), lerpRate);
      deskMat.color.lerp(_scratchColor.setHex(pal.deskHex), motionOff ? 1 : delta * 1.8);
      if (studioSoftbox) {
        studioSoftbox.color.lerp(_scratchColor.setHex(pal.keyHex), lerpRate);
      }
      props.lampShadeMat.color.lerp(_scratchColor.setHex(pal.lampShadeHex), motionOff ? 1 : delta * 2.2);
      props.lampShadeMat.emissive.lerp(_scratchColor.setHex(pal.lampShadeHex), motionOff ? 1 : delta * 2.2);
      props.lampShadeMat.emissiveIntensity = 0.65 * lampBlend;
      props.bulbMat.emissiveIntensity = 2.8 * lampBlend;
      props.threadMat.emissiveIntensity = tLight.threadEmissiveIntensity + flashPower * 0.9;

      if (!motionOff) {
        const flicker = 1 + Math.sin(elapsed * 21.3) * Math.sin(elapsed * 6.7) * tLight.flickerStrength;
        lampSpot.intensity = (12.2 + flashPower * 5.0) * flicker * lampBlend;
        props.volumetricMat.uniforms.uIntensity.value =
          (0.24 + normTension * 0.08 + flashPower * 0.1) * Math.max(0.75, flicker) * lampBlend;
        props.lampShadePivot.rotation.z = -0.18 + Math.sin(elapsed * 0.78) * 0.018;
        const reelSpeed = 0.7 + normTension * 2.2 + flashPower * 2.5;
        props.reelLeft.rotation.y += delta * reelSpeed;
        props.reelRight.rotation.y += delta * reelSpeed;
        props.vuNeedle.rotation.y = Math.sin(elapsed * (6.5 + normTension * 10)) * (0.3 + normTension * 0.48);
        props.recLedMat.emissiveIntensity = 1.2 + Math.abs(Math.sin(elapsed * (2.4 + normTension * 4))) * 1.6;
        // Live brass desk clock hands (sweeping seconds + tension-paced minutes)
        props.clockSecondHand.rotation.z = -(elapsed * (Math.PI * 2 / 60)) * (1 + normTension * 1.5);
        props.clockMinuteHand.rotation.z = -0.85 - elapsed * 0.015;
        // Rotary phone handset rattles in bursts under high tension (>= 62%)
        const ringBurst = normTension >= 0.62 && Math.sin(elapsed * 2.2) > 0.35;
        props.phoneHandset.position.y = ringBurst ? 0.31 + Math.abs(Math.sin(elapsed * 46)) * 0.022 : 0.31;
        props.phoneHandset.rotation.z = ringBurst ? Math.sin(elapsed * 52) * 0.06 : 0;
      } else {
        lampSpot.intensity = 12.2 * lampBlend;
        props.volumetricMat.uniforms.uIntensity.value = 0.22 * lampBlend;
      }

      // Camera choreography: breathing + parallax + Unity-style inspect drag orbit/zoom + flashlight + recoil
      if (!curInspect) {
        inspectYaw = THREE.MathUtils.damp(inspectYaw, 0, 3.8, delta);
        inspectPitch = THREE.MathUtils.damp(inspectPitch, 0, 3.8, delta);
        inspectZoom = THREE.MathUtils.damp(inspectZoom, 0, 3.8, delta);
      }

      const spotTargetIntensity = curInspect ? (hoveredPropId ? 10.2 : 8.2) : 0;
      searchSpot.intensity = THREE.MathUtils.damp(searchSpot.intensity, spotTargetIntensity, 6.0, delta);
      if (curInspect && searchSpot.intensity > 0.05) {
        _ndc.set(pointerX, -pointerY);
        _raycaster.setFromCamera(_ndc, camera);
        if (_raycaster.ray.intersectPlane(_deskPlane, _deskHit)) {
          searchSpot.target.position.x = THREE.MathUtils.damp(searchSpot.target.position.x, THREE.MathUtils.clamp(_deskHit.x, -4.5, 4.5), 10, delta);
          searchSpot.target.position.z = THREE.MathUtils.damp(searchSpot.target.position.z, THREE.MathUtils.clamp(_deskHit.z, -2.5, 2.5), 10, delta);
          searchSpot.target.position.y = 0.08;
        }
      }

      if (hotspotRing.visible) {
        hotspotRingMat.color.setHex(pal.accentHex);
        hotspotRingMat.opacity = (curInspect ? 0.68 : 0.52) + Math.sin(elapsed * 5.2) * 0.22;
        const pulseScale = (curInspect ? 1.12 : 1) + Math.sin(elapsed * 4.2) * 0.08;
        hotspotRing.scale.set(pulseScale, pulseScale, 1);
      } else {
        hotspotRingMat.opacity = 0;
      }

      actionTimer = Math.max(0, actionTimer - delta);
      const isAnimatingAction = actionTimer > 0;
      if (activeActionProp && isAnimatingAction) {
        const rootGroup = props.interactiveGroups.find((g) => g.userData?.noirProp === activeActionProp);
        if (rootGroup) {
          rootGroup.position.y = THREE.MathUtils.damp(rootGroup.position.y, 0.28, 6.0, delta);
          rootGroup.rotation.y += delta * 2.2;
        }
        if (activeActionProp === 'lamp' && props.lampChain) {
          props.lampChain.rotation.z = Math.sin(elapsed * 22) * 0.24;
        } else if (activeActionProp === 'gavel' && props.gavelMallet) {
          props.gavelMallet.rotation.x = Math.sin(elapsed * 28) * 0.45;
        } else if (activeActionProp === 'clock' && props.clockSecondHand) {
          props.clockSecondHand.rotation.z -= delta * 12;
        } else if (activeActionProp === 'phone' && props.phoneDialRing) {
          props.phoneDialRing.rotation.z += delta * 8;
        } else if (activeActionProp === 'tumbler' && props.tumblerLiquid) {
          props.tumblerLiquid.rotation.z = Math.sin(elapsed * 16) * 0.12;
        }
      } else {
        props.interactiveGroups.forEach((g) => {
          g.position.y = THREE.MathUtils.damp(g.position.y, 0.032, 5.0, delta);
          g.rotation.y = THREE.MathUtils.damp(g.rotation.y, 0, 4.0, delta);
        });
        if (props.lampChain) props.lampChain.rotation.z = THREE.MathUtils.damp(props.lampChain.rotation.z, 0, 5.0, delta);
        if (props.gavelMallet) props.gavelMallet.rotation.x = THREE.MathUtils.damp(props.gavelMallet.rotation.x, 0, 5.0, delta);
      }

      propRecoil.forEach((rec) => {
        rec.amp = THREE.MathUtils.damp(rec.amp, 0, 11.0, delta);
        rec.group.position.y = rec.baseY + rec.amp;
      });

      const preset = getCameraPreset(curStage);
      const responsiveOffset = computeResponsiveCameraOffset(curStage, camera.aspect);
      const orbitX = curInspect ? 0.55 : 0.42;
      const orbitY = curInspect ? 0.22 : 0.16;
      const breatheX = motionOff ? 0 : Math.sin(elapsed * 0.34) * 0.08;
      const breatheY = motionOff ? 0 : Math.cos(elapsed * 0.27) * 0.04;
      _targetPos.set(
        preset.pos[0] + responsiveOffset.x + inspectYaw + (motionOff ? 0 : pointerX * orbitX + breatheX),
        preset.pos[1] + responsiveOffset.y + inspectPitch - (motionOff ? 0 : pointerY * orbitY + breatheY),
        preset.pos[2] + responsiveOffset.z + inspectZoom
      );
      _lookAt.set(preset.target[0] + inspectYaw * 0.35, preset.target[1], preset.target[2]);
      const desiredFov = preset.fov + responsiveOffset.fovDelta;

      if (motionOff) {
        camera.position.copy(_targetPos);
        _currentLook.copy(_lookAt);
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      } else {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 3.0, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 3.0, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 3.0, delta);
        _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _lookAt.x, 3.4, delta);
        _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _lookAt.y, 3.4, delta);
        _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _lookAt.z, 3.4, delta);
        const shake = trauma * trauma * 0.18;
        if (shake > 0.0005) {
          camera.position.x += Math.sin(elapsed * 63.0) * shake;
          camera.position.y += Math.cos(elapsed * 51.0) * shake * 0.8;
        }
        const nextFov = THREE.MathUtils.damp(camera.fov, desiredFov + fovPunch, 3.2, delta);
        if (Math.abs(nextFov - camera.fov) > 0.02) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }
      }
      camera.lookAt(_currentLook);

      // Courtroom gavel glides forward in verdict / court stages
      const gavelTargetX = curStage === 'court' || curStage === 'solo_werdykt' ? 1.42 : 2.9;
      const gavelTargetZ = curStage === 'court' || curStage === 'solo_werdykt' ? 0.55 : -0.78;
      props.gavelGroup.position.x = THREE.MathUtils.damp(props.gavelGroup.position.x, gavelTargetX, 3.0, delta);
      props.gavelGroup.position.z = THREE.MathUtils.damp(props.gavelGroup.position.z, gavelTargetZ, 3.0, delta);

      // Swirling soft bokeh dust motes
      if (!motionOff) {
        const posAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let idx = 0; idx < dustCount; idx++) {
          const s = dustSeeds[idx];
          const yOff = (elapsed * s.speed * tLight.dustSpeedScale + s.phase) % 2.9;
          posAttr.setXYZ(
            idx,
            s.x + Math.sin(elapsed * 0.32 + s.phase) * 0.14,
            0.22 + yOff,
            s.z + Math.cos(elapsed * 0.28 + s.phase) * 0.11
          );
        }
        posAttr.needsUpdate = true;
      }

      if (filmPass) {
        filmPass.uniforms.uTime.value = elapsed;
        filmPass.uniforms.uTension.value = normTension;
        filmPass.uniforms.uFlash.value = flashPower;
        if (flashPower < 0.05) {
          filmPass.uniforms.uTint.value.lerp(_scratchColor.setHex(pal.accentHex), delta * 3.0);
        }
      }

      if (composer && activeQuality !== 'performance') {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        paused = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
      } else if (paused && !disposed) {
        paused = false;
        lastMs = performance.now();
        fpsGuard.reset();
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (!paused) {
      tick();
    }

    return () => {
      disposed = true;
      unsubPulse();
      unsubQuality();
      unsubAction();
      unsubInspected();
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointermove', onPointerHover);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      document.body.style.cursor = '';
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      composer?.dispose();
      disposables.forEach((res) => res.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (contextLost) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#09090b]"
      >
        <Image
          src={heroDeskFallback}
          alt=""
          fill
          priority
          sizes="100vw"
          referrerPolicy="no-referrer"
          className="object-cover opacity-55"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 65% 25%, rgba(217,119,6,0.22), transparent 55%), linear-gradient(180deg, rgba(17,16,20,0.4) 0%, rgba(9,9,11,0.85) 100%)',
          }}
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-theme={theme}
      data-stage={stage}
      data-engine="noir-webgl2-glsl"
      data-quality={activeQualityLabel}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
