// Pure module-level event bus so gameplay actions trigger physical 3D camera trauma,
// lamp flickers, and accent light flashes without tearing down or re-rendering WebGL.

export interface NoirPulseEvent {
  trauma: number; // 0..1 camera shake impulse
  flashHex?: number; // optional one-shot light flash color
  flashStrength?: number; // 0..2 intensity boost
  focusBoost?: number; // subtle momentary FOV punch in degrees
}

type PulseListener = (evt: NoirPulseEvent) => void;

const listeners = new Set<PulseListener>();

export function subscribeNoirPulse(listener: PulseListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function triggerNoirPulse(evt: NoirPulseEvent): void {
  listeners.forEach((fn) => fn(evt));
}

export type RenderEngineQuality = 'cinematic' | 'balanced' | 'performance';

let currentQuality: RenderEngineQuality = 'cinematic';
const qualityListeners = new Set<(q: RenderEngineQuality) => void>();

export function getRenderEngineQuality(): RenderEngineQuality {
  return currentQuality;
}

export function setRenderEngineQuality(quality: RenderEngineQuality): void {
  if (currentQuality === quality) return;
  currentQuality = quality;
  qualityListeners.forEach((fn) => fn(quality));
}

export function subscribeRenderEngineQuality(
  listener: (q: RenderEngineQuality) => void
): () => void {
  qualityListeners.add(listener);
  return () => {
    qualityListeners.delete(listener);
  };
}
