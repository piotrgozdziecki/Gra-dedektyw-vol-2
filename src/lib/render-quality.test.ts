import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isValidRenderQuality,
  resolveDefaultRenderQuality,
} from '../engine/noir-engine-bus.ts';

test('selects performance profile on software WebGL regardless of viewport', () => {
  assert.equal(
    resolveDefaultRenderQuality({
      isSoftwareGl: true,
      isMobileViewport: false,
      hasCoarsePointer: false,
      hardwareConcurrency: 16,
      deviceMemoryGb: 32,
    }),
    'performance'
  );
});

test('selects performance profile on very low CPU or memory hardware', () => {
  assert.equal(
    resolveDefaultRenderQuality({
      isSoftwareGl: false,
      isMobileViewport: false,
      hasCoarsePointer: false,
      hardwareConcurrency: 2,
      deviceMemoryGb: 8,
    }),
    'performance'
  );
  assert.equal(
    resolveDefaultRenderQuality({
      isSoftwareGl: false,
      isMobileViewport: false,
      hasCoarsePointer: false,
      hardwareConcurrency: 8,
      deviceMemoryGb: 2,
    }),
    'performance'
  );
});

test('selects balanced profile on mobile viewports, touch devices, or mid-range hardware', () => {
  assert.equal(
    resolveDefaultRenderQuality({
      isSoftwareGl: false,
      isMobileViewport: true,
      hasCoarsePointer: false,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
    }),
    'balanced'
  );
  assert.equal(
    resolveDefaultRenderQuality({
      isSoftwareGl: false,
      isMobileViewport: false,
      hasCoarsePointer: true,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
    }),
    'balanced'
  );
  assert.equal(
    resolveDefaultRenderQuality({
      isSoftwareGl: false,
      isMobileViewport: false,
      hasCoarsePointer: false,
      hardwareConcurrency: 4,
      deviceMemoryGb: 8,
    }),
    'balanced'
  );
});

test('selects cinematic profile on capable desktop GPUs', () => {
  assert.equal(
    resolveDefaultRenderQuality({
      isSoftwareGl: false,
      isMobileViewport: false,
      hasCoarsePointer: false,
      hardwareConcurrency: 8,
      deviceMemoryGb: 16,
    }),
    'cinematic'
  );
});

test('validates allowed render quality strings strictly', () => {
  assert.equal(isValidRenderQuality('cinematic'), true);
  assert.equal(isValidRenderQuality('balanced'), true);
  assert.equal(isValidRenderQuality('performance'), true);
  assert.equal(isValidRenderQuality('ultra'), false);
  assert.equal(isValidRenderQuality(null), false);
});
