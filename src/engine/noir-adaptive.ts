// Pure adaptive runtime helpers for the Three.js WebGL2 noir engine:
// - Rolling FPS budget guard that steps down quality only after sustained slowdown
// - Responsive portrait-vs-landscape camera offset so the desk & lamp frame cleanly on mobile

import type { RenderEngineQuality } from './noir-engine-bus';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';

export interface CameraOffset {
  x: number;
  y: number;
  z: number;
  fovDelta: number;
}

/**
 * Returns subtle camera position/FOV adjustments for narrow portrait viewports (e.g. 390x844 phones)
 * so the brass lamp, dossier stack, and corkboard remain framed instead of cropped on the sides.
 */
export function computeResponsiveCameraOffset(
  stage: NoirCameraStage,
  aspect: number
): CameraOffset {
  if (!Number.isFinite(aspect) || aspect >= 1.05) {
    return { x: 0, y: 0, z: 0, fovDelta: 0 };
  }

  // Smoothly ramps from 0 at aspect=1.05 to 1.0 at aspect=0.45 (classic phone portrait ~0.46)
  const t = Math.max(0, Math.min(1, (1.05 - aspect) / 0.6));

  switch (stage) {
    case 'home':
      return {
        x: 0.45 * t,
        y: 0.28 * t,
        z: 1.55 * t,
        fovDelta: 9 * t,
      };
    case 'solo_podejrzani':
    case 'court':
      return {
        x: 0.12 * t,
        y: 0.2 * t,
        z: 1.15 * t,
        fovDelta: 7 * t,
      };
    case 'solo_werdykt':
      return {
        x: 0.08 * t,
        y: 0.18 * t,
        z: 1.0 * t,
        fovDelta: 6 * t,
      };
    default:
      return {
        x: 0.18 * t,
        y: 0.22 * t,
        z: 1.3 * t,
        fovDelta: 8 * t,
      };
  }
}

export interface FpsGuardConfig {
  /** Frame time threshold in ms above which a sample counts as slow (default ~27 fps = 37ms) */
  slowFrameMs?: number;
  /** How many rolling samples are averaged before deciding (default 45 frames) */
  sampleWindow?: number;
  /** Minimum frames/samples before any downgrade can happen */
  warmupFrames?: number;
  /** Cooldown frames after a downgrade so the scene settles before stepping down again */
  cooldownFrames?: number;
}

export interface FpsGuard {
  /** Record a frame delta in seconds; returns next lower quality if downgrade should occur, else null */
  recordDeltaSec: (deltaSec: number, currentQuality: RenderEngineQuality) => RenderEngineQuality | null;
  /** Current rolling average frame time in milliseconds */
  getAvgFrameMs: () => number;
  /** Reset rolling history (e.g. after visibilitychange resume or manual quality switch) */
  reset: () => void;
}

const QUALITY_DOWNGRADE_STEP: Record<RenderEngineQuality, RenderEngineQuality | null> = {
  cinematic: 'balanced',
  balanced: 'performance',
  performance: null,
};

export function getLowerRenderQuality(current: RenderEngineQuality): RenderEngineQuality | null {
  return QUALITY_DOWNGRADE_STEP[current];
}

export function createFpsGuard(config: FpsGuardConfig = {}): FpsGuard {
  const slowFrameMs = config.slowFrameMs ?? 38;
  const sampleWindow = Math.max(8, config.sampleWindow ?? 45);
  const warmupFrames = Math.max(sampleWindow, config.warmupFrames ?? 60);
  const cooldownFrames = Math.max(10, config.cooldownFrames ?? 90);

  const ring: number[] = [];
  let sumMs = 0;
  let totalFrames = 0;
  let cooldownRemaining = 0;

  return {
    recordDeltaSec(deltaSec, currentQuality) {
      if (!Number.isFinite(deltaSec) || deltaSec <= 0) return null;
      const ms = Math.min(250, deltaSec * 1000);
      totalFrames += 1;
      if (ring.length >= sampleWindow) {
        sumMs -= ring.shift()!;
      }
      ring.push(ms);
      sumMs += ms;

      if (cooldownRemaining > 0) {
        cooldownRemaining -= 1;
        return null;
      }

      if (totalFrames < warmupFrames || ring.length < sampleWindow) {
        return null;
      }

      const avg = sumMs / ring.length;
      if (avg > slowFrameMs) {
        const next = getLowerRenderQuality(currentQuality);
        if (next) {
          ring.length = 0;
          sumMs = 0;
          cooldownRemaining = cooldownFrames;
          return next;
        }
      }
      return null;
    },
    getAvgFrameMs() {
      return ring.length === 0 ? 0 : sumMs / ring.length;
    },
    reset() {
      ring.length = 0;
      sumMs = 0;
      totalFrames = 0;
      cooldownRemaining = 0;
    },
  };
}
