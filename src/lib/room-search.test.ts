import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS } from './constants';
import { buildFallbackIntro } from './fallback';
import { generateRoomClues, inspectRoomSpot } from './room-search';

// Room clue fixtures call buildFallbackIntro(), which seals the solution with AES-GCM.
// Keep a deterministic, test-only key so CI does not depend on production secrets.
process.env.APP_SECRET ??= 'unit-test-secret-key-room-search';

test('generateRoomClues deterministically returns 4 unique 3D room clues for a case', () => {
  const intro = buildFallbackIntro({
    settings: { ...DEFAULT_SETTINGS, theme: 'prl', mode: 'solo_noir', intensity: 3 },
    players: [],
    seed: 12345,
  });

  const c1 = generateRoomClues(intro);
  const c2 = generateRoomClues(intro);

  assert.equal(c1.length, 4);
  assert.deepEqual(
    c1.map((x) => x.propId),
    c2.map((x) => x.propId)
  );
  assert.equal(new Set(c1.map((x) => x.propId)).size, 4);
});

test('inspectRoomSpot awards points once per spot and triggers extra clue unlock on 3rd find', () => {
  const intro = buildFallbackIntro({
    settings: { ...DEFAULT_SETTINGS, theme: 'classic', mode: 'solo_noir', intensity: 2, ambushEnabled: false },
    players: [],
    seed: 67890,
  });

  const clues = generateRoomClues(intro);
  const r1 = inspectRoomSpot(clues[0].propId, [], clues);
  assert.equal(r1.newlyFound, true);
  assert.equal(r1.bonusPoints, 15);
  assert.equal(r1.shouldUnlockExtraClue, false);

  const rDup = inspectRoomSpot(clues[0].propId, r1.nextInspected, clues);
  assert.equal(rDup.newlyFound, false);
  assert.equal(rDup.bonusPoints, 0);

  const r2 = inspectRoomSpot(clues[1].propId, r1.nextInspected, clues);
  const r3 = inspectRoomSpot(clues[2].propId, r2.nextInspected, clues);
  assert.equal(r3.newlyFound, true);
  assert.equal(r3.shouldUnlockExtraClue, true);
  assert.equal(r3.nextInspected.length, 3);
});
