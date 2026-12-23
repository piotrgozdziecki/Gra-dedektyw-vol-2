import assert from 'node:assert/strict';
import test from 'node:test';
import { scoreSoloGame } from './scoring';
import type { SolutionPayload } from '@/src/types/game';

const baseSolution: SolutionPayload = {
  gameId: 'g-test-1',
  caseId: 'case-test-1',
  mode: 'solo_noir',
  plan: {
    culpritId: 's2',
    culpritRef: 's2',
    culpritName: 'Dr Helena Kruk',
    crimeMethod: 'Podmiana fiolki w sejfie',
    motive: 'Zemsta za fałszywy raport',
    physicalConstraint: 'Drzwi skarbca zamknięte od środka.',
    timeline: ['21:15 wejście do gabinetu', '21:40 podmiana fiolki', '22:05 wyjście'],
    contradiction: 'Pieczęć na fiolce była nienaruszona przed 22:00.',
    lieMatrix: [],
    falseLeadRef: 'ev4',
    rebuttal: 'Bilet tramwajowy należał do kuriera.',
    npcSecrets: [],
  },
  culpritId: 's2',
  culpritName: 'Dr Helena Kruk',
  motive: 'Zemsta za fałszywy raport',
  method: 'Podmiana fiolki w sejfie',
  contradiction: 'Pieczęć na fiolce była nienaruszona przed 22:00.',
  redHerringId: 'ev4',
  rebuttal: 'Bilet tramwajowy należał do kuriera.',
  truthSummary: 'Helena podmieniła fiolkę zanim wybiła 22:00.',
  penaltySuggestion: 'Kawa dla zespołu.',
  motivesOptions: ['Zemsta za fałszywy raport'],
  methodsOptions: ['Podmiana fiolki w sejfie'],
  interrogationKeys: [],
  duelKeys: [],
};

test('scoreSoloGame blocks blind culprit guess with zero investigation corroboration', () => {
  const res = scoreSoloGame('solo_noir', baseSolution, {
    culpritId: 's2',
    motive: '',
    method: '',
    cluesUsed: 0,
    elapsedSeconds: 12,
    nerves: 0,
    suspicion: 0,
    actionScore: 0,
    confrontBonus: 0,
    confrontHits: 0,
    forensicsHits: 0,
    threadsHits: 0,
    roomSpotsFound: 0,
    hardcoreFailed: false,
    interrogationChoices: [],
    interrogationHits: 0,
    maxStreak: 0,
    duelAnswers: {},
  });

  assert.equal(res.won, false);
  assert.equal(res.rankTitle, 'Ślepy Traf');
  assert.equal(res.score, 40);
});

test('scoreSoloGame accepts corroborated culprit deduction and rewards threadsHits', () => {
  const res = scoreSoloGame('solo_noir', baseSolution, {
    culpritId: 's2',
    motive: 'Zemsta za fałszywy raport',
    method: 'Podmiana fiolki w sejfie',
    cluesUsed: 1,
    elapsedSeconds: 90,
    nerves: 0,
    suspicion: 0,
    actionScore: 0,
    confrontBonus: 45,
    confrontHits: 1,
    forensicsHits: 1,
    threadsHits: 2,
    roomSpotsFound: 2,
    hardcoreFailed: false,
    interrogationChoices: [],
    interrogationHits: 0,
    maxStreak: 0,
    duelAnswers: {},
  });

  assert.equal(res.won, true);
  assert.ok(res.score > 300);
  assert.ok(res.breakdown.some((item) => item.label.includes('Czerwone nici powiązań (2 trafne)')));
});

test('scoreSoloGame rewards psychological profiling breakthroughs', () => {
  const res = scoreSoloGame('solo_noir', baseSolution, {
    culpritId: 's2',
    motive: 'Zemsta za fałszywy raport',
    method: 'Podmiana fiolki w sejfie',
    cluesUsed: 0,
    elapsedSeconds: 60,
    nerves: 0,
    suspicion: 0,
    actionScore: 0,
    confrontBonus: 0,
    confrontHits: 0,
    forensicsHits: 0,
    threadsHits: 0,
    roomSpotsFound: 0,
    profilingHits: 2,
    hardcoreFailed: false,
    interrogationChoices: [],
    interrogationHits: 0,
    maxStreak: 0,
    duelAnswers: {},
  });

  assert.equal(res.won, true);
  assert.ok(res.breakdown.some((item) => item.label.includes('Profilowanie psychologiczne (2 przełomów)')));
  const profilingItem = res.breakdown.find((item) => item.label.includes('Profilowanie psychologiczne'));
  assert.equal(profilingItem?.points, 70);
});

