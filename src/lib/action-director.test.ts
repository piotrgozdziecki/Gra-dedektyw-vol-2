import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDirectorCue,
  getPulseForAction,
  tabForShortcutKey,
} from './action-director';

test('prioritizes pending case event over regular act flow', () => {
  const cue = computeDirectorCue({
    currentTab: 'akta',
    round: 1,
    maxRounds: 3,
    tension: 40,
    lupyLeft: 2,
    totalEvidence: 5,
    revealedCount: 1,
    pinnedCount: 0,
    testedCount: 0,
    crackedCount: 0,
    twistCount: 0,
    hasPendingEvent: true,
    roundSecondsLeft: 180,
  });
  assert.equal(cue.primaryActionTarget, 'event');
  assert.equal(cue.cameraStage, 'court');
  assert.equal(cue.pressureTone, 'amber');
});

test('triggers critical warning and verdict shortcut when timer runs low', () => {
  const cue = computeDirectorCue({
    currentTab: 'podejrzani',
    round: 2,
    maxRounds: 3,
    tension: 62,
    lupyLeft: 0,
    totalEvidence: 5,
    revealedCount: 4,
    pinnedCount: 2,
    testedCount: 2,
    crackedCount: 1,
    twistCount: 1,
    hasPendingEvent: false,
    roundSecondsLeft: 18,
  });
  assert.equal(cue.mood, 'punkt_krytyczny');
  assert.equal(cue.primaryActionTarget, 'werdykt');
  assert.equal(cue.pressureTone, 'crimson');
});

test('shifts mood to breakthrough when alibi cracks in interrogation', () => {
  const cue = computeDirectorCue({
    currentTab: 'podejrzani',
    round: 1,
    maxRounds: 3,
    tension: 32,
    lupyLeft: 1,
    totalEvidence: 4,
    revealedCount: 2,
    pinnedCount: 2,
    testedCount: 1,
    crackedCount: 1,
    twistCount: 0,
    hasPendingEvent: false,
    roundSecondsLeft: 140,
  });
  assert.equal(cue.mood, 'przelom');
  assert.equal(cue.actRoman, 'II');
  assert.equal(cue.primaryActionTarget, 'notatka');
  assert.ok(cue.momentumPct > 30);
});

test('keeps momentum bounded between 8 and 100', () => {
  const low = computeDirectorCue({
    currentTab: 'akta',
    round: 1,
    maxRounds: 3,
    tension: 0,
    lupyLeft: 3,
    totalEvidence: 0,
    revealedCount: 0,
    pinnedCount: 0,
    testedCount: 0,
    crackedCount: 0,
    twistCount: 0,
    hasPendingEvent: false,
    roundSecondsLeft: 0,
  });
  const high = computeDirectorCue({
    currentTab: 'werdykt',
    round: 3,
    maxRounds: 3,
    tension: 100,
    lupyLeft: 0,
    totalEvidence: 4,
    revealedCount: 4,
    pinnedCount: 5,
    testedCount: 5,
    crackedCount: 4,
    twistCount: 3,
    hasPendingEvent: false,
    roundSecondsLeft: 0,
  });
  assert.equal(low.momentumPct, 8);
  assert.equal(high.momentumPct, 100);
});

test('returns stronger camera trauma for verdict and twist than reveal', () => {
  const reveal = getPulseForAction('reveal');
  const twist = getPulseForAction('twist');
  const verdict = getPulseForAction('verdict');
  assert.ok(twist.trauma > reveal.trauma);
  assert.ok(verdict.trauma > twist.trauma);
});

test('maps numeric shortcut keys 1-4 to investigation acts', () => {
  assert.equal(tabForShortcutKey('1'), 'akta');
  assert.equal(tabForShortcutKey('2'), 'podejrzani');
  assert.equal(tabForShortcutKey('3'), 'notatka');
  assert.equal(tabForShortcutKey('4'), 'werdykt');
  assert.equal(tabForShortcutKey('5'), null);
});
