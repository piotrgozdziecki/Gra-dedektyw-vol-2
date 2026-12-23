import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessEvidenceLead,
  computeTwistEscalationCue,
  toggleLeadMark,
} from './red-herrings';
import type { TestedPair } from './solo-mechanics';
import type { EvidenceCard } from '../types/game';

const sampleCard: EvidenceCard = {
  id: 'ev-1',
  title: 'Zegarek bez szkła',
  category: 'notatka',
  description: 'Znaleziony przy wejściu.',
  foundAt: 'Klatka schodowa',
  isRevealed: true,
  unlockRound: 0,
};

test('assessEvidenceLead marks clue as proven_lead when any hit exists', () => {
  const pairs: TestedPair[] = [
    { npcId: 'n1', evidenceId: 'ev-1', outcome: 'miss', note: '' },
    { npcId: 'n2', evidenceId: 'ev-1', outcome: 'hit', note: 'Sprzeczność' },
  ];
  const res = assessEvidenceLead(sampleCard, pairs, 4);
  assert.equal(res.advisory, 'proven_lead');
  assert.equal(res.hitCount, 1);
  assert.equal(res.allCleanSoFar, false);
});

test('assessEvidenceLead flags suspect_decoy after repeated clean misses', () => {
  const pairs: TestedPair[] = [
    { npcId: 'n1', evidenceId: 'ev-1', outcome: 'miss', note: '' },
    { npcId: 'n2', evidenceId: 'ev-1', outcome: 'miss', note: '' },
    { npcId: 'n3', evidenceId: 'ev-1', outcome: 'miss', note: '' },
  ];
  const res = assessEvidenceLead(sampleCard, pairs, 4);
  assert.equal(res.advisory, 'suspect_decoy');
  assert.equal(res.allCleanSoFar, true);
  assert.equal(res.missCount, 3);
});

test('computeTwistEscalationCue prioritizes pending event above tension warnings', () => {
  const cue = computeTwistEscalationCue({
    tension: 85,
    twistCount: 1,
    maxRounds: 4,
    hasPendingEvent: true,
  });
  assert.equal(cue.level, 'critical');
  assert.ok(cue.headline.includes('telefon'));
});

test('computeTwistEscalationCue warns about red herrings at high tension when twists remain', () => {
  const cue = computeTwistEscalationCue({
    tension: 76,
    twistCount: 1,
    maxRounds: 4,
    hasPendingEvent: false,
  });
  assert.equal(cue.level, 'incoming');
  assert.ok(cue.headline.includes('fałszywego tropu'));
});

test('toggleLeadMark toggles active reliability mark off back to unverified', () => {
  const m1 = toggleLeadMark({}, 'ev-1', 'red_herring');
  assert.equal(m1['ev-1'], 'red_herring');
  const m2 = toggleLeadMark(m1, 'ev-1', 'red_herring');
  assert.equal(m2['ev-1'], 'unverified');
});
