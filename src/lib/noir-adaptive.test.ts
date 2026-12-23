import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeResponsiveCameraOffset,
  createFpsGuard,
  getLowerRenderQuality,
} from '../engine/noir-adaptive';

test('computeResponsiveCameraOffset returns zero offset on desktop landscape', () => {
  const offset = computeResponsiveCameraOffset('home', 1440 / 900);
  assert.deepEqual(offset, { x: 0, y: 0, z: 0, fovDelta: 0 });
});

test('computeResponsiveCameraOffset pulls back and widens FOV on portrait phone', () => {
  const home = computeResponsiveCameraOffset('home', 390 / 844);
  const verdict = computeResponsiveCameraOffset('solo_werdykt', 390 / 844);
  assert.ok(home.z > 1.2);
  assert.ok(home.fovDelta > 6);
  assert.ok(home.x > 0.3);
  assert.ok(verdict.z > 0.7 && verdict.z < home.z);
});

test('computeResponsiveCameraOffset handles invalid aspect gracefully', () => {
  const offset = computeResponsiveCameraOffset('solo_akta', Number.NaN);
  assert.deepEqual(offset, { x: 0, y: 0, z: 0, fovDelta: 0 });
});

test('createFpsGuard stays on cinematic when frames hit 60 FPS', () => {
  const guard = createFpsGuard({ sampleWindow: 10, warmupFrames: 10, slowFrameMs: 36 });
  let downgrade = null;
  for (let i = 0; i < 40; i++) {
    downgrade = guard.recordDeltaSec(1 / 60, 'cinematic');
  }
  assert.equal(downgrade, null);
  assert.ok(guard.getAvgFrameMs() < 20);
});

test('createFpsGuard steps cinematic -> balanced -> performance on sustained slow frames', () => {
  const guard = createFpsGuard({
    sampleWindow: 10,
    warmupFrames: 10,
    slowFrameMs: 35,
    cooldownFrames: 10,
  });

  let next = null;
  for (let i = 0; i < 12; i++) {
    const res = guard.recordDeltaSec(0.05, 'cinematic');
    if (res) next = res;
  }
  assert.equal(next, 'balanced');

  assert.equal(guard.recordDeltaSec(0.06, 'balanced'), null);

  let second = null;
  for (let i = 0; i < 25; i++) {
    const res = guard.recordDeltaSec(0.055, 'balanced');
    if (res) second = res;
  }
  assert.equal(second, 'performance');
  assert.equal(getLowerRenderQuality('performance'), null);
});

test('createFpsGuard reset clears history so resume delta spikes do not trigger false downgrade', () => {
  const guard = createFpsGuard({ sampleWindow: 10, warmupFrames: 10, slowFrameMs: 35 });
  for (let i = 0; i < 9; i++) {
    guard.recordDeltaSec(0.05, 'cinematic');
  }
  guard.reset();
  assert.equal(guard.getAvgFrameMs(), 0);
  assert.equal(guard.recordDeltaSec(0.05, 'cinematic'), null);
});
