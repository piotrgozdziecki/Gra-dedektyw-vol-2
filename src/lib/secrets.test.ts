import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceSecretSequence,
  createInitialSecretState,
  getSecretBonusLupy,
  getUnlockedCount,
  sanitizeSecretState,
  verifyVaultMasterCode,
} from './secrets';

test('advanceSecretSequence detects prefix hits and unlocks dossier after 3 matching props', () => {
  const s0 = createInitialSecretState();
  const r1 = advanceSecretSequence([], 'phone', s0);
  assert.equal(r1.matchedStep, true);
  assert.equal(r1.unlockedDossier, null);

  const r2 = advanceSecretSequence(r1.nextBuffer, 'clock', r1.nextState);
  assert.equal(r2.matchedStep, true);
  assert.equal(r2.unlockedDossier, null);

  const r3 = advanceSecretSequence(r2.nextBuffer, 'lamp', r2.nextState);
  assert.equal(r3.unlockedDossier?.id, 'night_line');
  assert.deepEqual(r3.nextState.unlockedIds, ['night_line']);
  assert.deepEqual(r3.nextBuffer, []);
});

test('advanceSecretSequence ignores already unlocked sequences', () => {
  const already = {
    unlockedIds: ['night_line'] as const,
    vaultOpened: false,
    lastUnlockedId: 'night_line' as const,
  };
  const state = {
    unlockedIds: [...already.unlockedIds],
    vaultOpened: false,
    lastUnlockedId: already.lastUnlockedId,
  };
  const r1 = advanceSecretSequence(['phone', 'clock'], 'lamp', state);
  assert.equal(r1.unlockedDossier, null);
  assert.equal(r1.nextState.unlockedIds.length, 1);
});

test('verifyVaultMasterCode accepts spaced/hyphenated valid cipher and rejects wrong codes', () => {
  assert.equal(verifyVaultMasterCode('04-17-94'), true);
  assert.equal(verifyVaultMasterCode(' 04 17 94 '), true);
  assert.equal(verifyVaultMasterCode('041794'), true);
  assert.equal(verifyVaultMasterCode('112233'), false);
});

test('getSecretBonusLupy awards +1 after 2 dossiers and +2 after vault is opened', () => {
  assert.equal(getSecretBonusLupy(createInitialSecretState()), 0);
  assert.equal(
    getSecretBonusLupy({ unlockedIds: ['night_line', 'tape_whisper'], vaultOpened: false, lastUnlockedId: null }),
    1
  );
  assert.equal(
    getSecretBonusLupy({ unlockedIds: ['night_line', 'tape_whisper', 'archivist_seal'], vaultOpened: true, lastUnlockedId: null }),
    2
  );
  assert.equal(
    getUnlockedCount({ unlockedIds: ['night_line', 'tape_whisper'], vaultOpened: true, lastUnlockedId: null }),
    3
  );
});

test('sanitizeSecretState strips invalid IDs and malformed payloads safely', () => {
  const s = sanitizeSecretState({
    unlockedIds: ['night_line', 'bogus', 'night_line', 42],
    vaultOpened: 'yes',
    lastUnlockedId: 'invalid',
  });
  assert.deepEqual(s.unlockedIds, ['night_line']);
  assert.equal(s.vaultOpened, false);
  assert.equal(s.lastUnlockedId, null);
});
