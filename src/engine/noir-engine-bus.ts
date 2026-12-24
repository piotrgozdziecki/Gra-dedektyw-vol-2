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

export const RENDER_QUALITY_STORAGE_KEY = 'lobo:render-quality:v1';

export interface RenderCapabilityProbe {
  isSoftwareGl: boolean;
  isMobileViewport: boolean;
  hasCoarsePointer: boolean;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
}

export function isValidRenderQuality(value: unknown): value is RenderEngineQuality {
  return value === 'cinematic' || value === 'balanced' || value === 'performance';
}

/**
 * Pure adaptive quality resolver:
 * - software WebGL / very weak CPU or memory -> 'performance'
 * - mobile viewport / touch device / modest CPU -> 'balanced'
 * - capable desktop GPU -> 'cinematic'
 */
export function resolveDefaultRenderQuality(
  probe: RenderCapabilityProbe
): RenderEngineQuality {
  if (probe.isSoftwareGl) return 'performance';
  const lowCores =
    typeof probe.hardwareConcurrency === 'number' &&
    probe.hardwareConcurrency > 0 &&
    probe.hardwareConcurrency <= 2;
  const lowMem =
    typeof probe.deviceMemoryGb === 'number' &&
    probe.deviceMemoryGb > 0 &&
    probe.deviceMemoryGb <= 2;
  if (lowCores || lowMem) return 'performance';

  const midCores =
    typeof probe.hardwareConcurrency === 'number' &&
    probe.hardwareConcurrency > 0 &&
    probe.hardwareConcurrency <= 4;
  const midMem =
    typeof probe.deviceMemoryGb === 'number' &&
    probe.deviceMemoryGb > 0 &&
    probe.deviceMemoryGb <= 4;
  if (probe.isMobileViewport || probe.hasCoarsePointer || midCores || midMem) {
    return 'balanced';
  }
  return 'cinematic';
}

export function readStoredRenderQuality(): RenderEngineQuality | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(RENDER_QUALITY_STORAGE_KEY);
    return isValidRenderQuality(raw) ? raw : null;
  } catch {
    return null;
  }
}

let currentQuality: RenderEngineQuality = 'cinematic';
let hydratedFromDevice = false;
const qualityListeners = new Set<(q: RenderEngineQuality) => void>();

export function getRenderEngineQuality(): RenderEngineQuality {
  return currentQuality;
}

export function setRenderEngineQuality(
  quality: RenderEngineQuality,
  options?: { persist?: boolean }
): void {
  const shouldPersist = options?.persist !== false;
  if (shouldPersist && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RENDER_QUALITY_STORAGE_KEY, quality);
    } catch {
      // Ignore storage quota/privacy mode failures
    }
  }
  hydratedFromDevice = true;
  if (currentQuality === quality) return;
  currentQuality = quality;
  qualityListeners.forEach((fn) => fn(quality));
}

export function ensureInitialRenderQuality(isSoftwareGl: boolean): RenderEngineQuality {
  if (hydratedFromDevice || typeof window === 'undefined') {
    return currentQuality;
  }
  const stored = readStoredRenderQuality();
  if (stored) {
    hydratedFromDevice = true;
    if (currentQuality !== stored) {
      currentQuality = stored;
      qualityListeners.forEach((fn) => fn(stored));
    }
    return stored;
  }
  const nav = window.navigator as Navigator & { deviceMemory?: number };
  const detected = resolveDefaultRenderQuality({
    isSoftwareGl,
    isMobileViewport: window.innerWidth <= 820,
    hasCoarsePointer: window.matchMedia('(pointer: coarse)').matches,
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemoryGb: nav.deviceMemory,
  });
  hydratedFromDevice = true;
  if (currentQuality !== detected) {
    currentQuality = detected;
    qualityListeners.forEach((fn) => fn(detected));
  }
  return detected;
}

export function subscribeRenderEngineQuality(
  listener: (q: RenderEngineQuality) => void
): () => void {
  qualityListeners.add(listener);
  return () => {
    qualityListeners.delete(listener);
  };
}

export type NoirPropId =
  | 'lamp'
  | 'magnifier'
  | 'tape'
  | 'dossier'
  | 'gavel'
  | 'board'
  | 'phone'
  | 'clock'
  | 'tumbler';

type PropClickListener = (prop: NoirPropId) => void;

const propClickListeners = new Set<PropClickListener>();

export function subscribeNoirPropClick(listener: PropClickListener): () => void {
  propClickListeners.add(listener);
  return () => {
    propClickListeners.delete(listener);
  };
}

export function emitNoirPropClick(prop: NoirPropId): void {
  propClickListeners.forEach((fn) => fn(prop));
}

export type PropActionKind =
  | 'inspect'
  | 'dismiss'
  | 'spin'
  | 'dial'
  | 'strike'
  | 'swirl'
  | 'sweep'
  | 'sign'
  | 'tape_burst'
  | 'time_spin'
  | 'lamp_toggle'
  | 'ring_bell';

export interface PropActionEvent {
  propId: NoirPropId;
  action: PropActionKind;
  param?: number | string;
}

type PropActionListener = (evt: PropActionEvent) => void;

const propActionListeners = new Set<PropActionListener>();

export function subscribePropAction(listener: PropActionListener): () => void {
  propActionListeners.add(listener);
  return () => {
    propActionListeners.delete(listener);
  };
}

export function emitPropAction(evt: PropActionEvent): void {
  propActionListeners.forEach((fn) => fn(evt));
}

let activeInspectedProp: NoirPropId | null = null;
const inspectedPropListeners = new Set<(prop: NoirPropId | null) => void>();

export function getActiveInspectedProp(): NoirPropId | null {
  return activeInspectedProp;
}

export function setActiveInspectedProp(prop: NoirPropId | null): void {
  if (activeInspectedProp === prop) return;
  activeInspectedProp = prop;
  inspectedPropListeners.forEach((fn) => fn(prop));
}

export function subscribeActiveInspectedProp(listener: (prop: NoirPropId | null) => void): () => void {
  inspectedPropListeners.add(listener);
  return () => {
    inspectedPropListeners.delete(listener);
  };
}

