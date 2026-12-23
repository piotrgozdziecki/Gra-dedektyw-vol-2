import test from 'node:test';
import assert from 'node:assert/strict';
import { generateConsequenceTree } from './consequences';
import type { SolutionPayload, VerdictInput } from '@/src/types/game';

const mockSolution: SolutionPayload = {
  gameId: 'g-test-consequences',
  caseId: 'case-consequences',
  mode: 'solo_noir',
  plan: {
    culpritId: 's1',
    culpritRef: 's1',
    culpritName: 'Roman Zawadzki',
    crimeMethod: 'Zastrzyk w gabinecie',
    motive: 'Ukrycie korupcji',
    physicalConstraint: 'Brak śladów włamania',
    timeline: ['20:00', '21:00', '22:00'],
    contradiction: 'Zegarek ofiary stanął o 21:15',
    lieMatrix: [],
    falseLeadRef: 'ev2',
    rebuttal: 'Klucz uniwersalny był w posiadaniu magazyniera.',
    npcSecrets: [],
  },
  culpritId: 's1',
  culpritName: 'Roman Zawadzki',
  motive: 'Ukrycie korupcji',
  method: 'Zastrzyk w gabinecie',
  contradiction: 'Zegarek ofiary stanął o 21:15',
  redHerringId: 'ev2',
  rebuttal: 'Klucz uniwersalny był w posiadaniu magazyniera.',
  truthSummary: 'Roman dokonał zbrodni z zimną krwią.',
  penaltySuggestion: 'Kara formalna.',
  motivesOptions: ['Ukrycie korupcji'],
  methodsOptions: ['Zastrzyk w gabinecie'],
  interrogationKeys: [],
  duelKeys: [],
};

const baseVerdict: VerdictInput = {
  culpritId: 's1',
  motive: 'Ukrycie korupcji',
  method: 'Zastrzyk w gabinecie',
  cluesUsed: 1,
  elapsedSeconds: 120,
  nerves: 20,
  suspicion: 20,
  actionScore: 0,
  confrontBonus: 40,
  confrontHits: 1,
  forensicsHits: 1,
  threadsHits: 1,
  roomSpotsFound: 2,
  profilingHits: 2,
  hardcoreFailed: false,
  interrogationChoices: [],
  interrogationHits: 0,
  maxStreak: 0,
  duelAnswers: {},
};

test('generateConsequenceTree generates all 4 branches for high scoring victory', () => {
  const tree = generateConsequenceTree({
    won: true,
    score: 280,
    maxScore: 350,
    culpritName: 'Roman Zawadzki',
    verdict: baseVerdict,
    solution: mockSolution,
  });

  assert.equal(tree.length, 4);
  const categories = tree.map((b) => b.category);
  assert.deepEqual(categories, ['culprit', 'innocents', 'investigator', 'fallout']);

  const culpritBranch = tree.find((b) => b.category === 'culprit');
  assert.equal(culpritBranch?.tone, 'positive');
  assert.ok(culpritBranch?.title.includes('Żelazny akt oskarżenia'));

  const innocentsBranch = tree.find((b) => b.category === 'innocents');
  assert.equal(innocentsBranch?.tone, 'positive');
  assert.ok(innocentsBranch?.title.includes('Ochrona niewinnych'));

  const investigatorBranch = tree.find((b) => b.category === 'investigator');
  assert.equal(investigatorBranch?.tone, 'positive');
  assert.ok(investigatorBranch?.title.includes('Legenda archiwum'));

  const falloutBranch = tree.find((b) => b.category === 'fallout');
  assert.equal(falloutBranch?.tone, 'positive');
  assert.ok(falloutBranch?.title.includes('Rozbita siatka'));
});

test('generateConsequenceTree reflects cover blown and high suspicion on investigator status', () => {
  const tree = generateConsequenceTree({
    won: false,
    score: 40,
    maxScore: 350,
    culpritName: 'Roman Zawadzki',
    verdict: {
      ...baseVerdict,
      suspicion: 98,
      nerves: 85,
      profilingHits: 0,
    },
    solution: mockSolution,
  });

  assert.equal(tree.length, 4);

  const culpritBranch = tree.find((b) => b.category === 'culprit');
  assert.equal(culpritBranch?.tone, 'dark');
  assert.ok(culpritBranch?.title.includes('Pomyłka śledcza'));

  const investigatorBranch = tree.find((b) => b.category === 'investigator');
  assert.equal(investigatorBranch?.tone, 'dark');
  assert.ok(investigatorBranch?.title.includes('Śledztwo wewnętrzne BSW'));

  const innocentsBranch = tree.find((b) => b.category === 'innocents');
  assert.equal(innocentsBranch?.tone, 'critical');
  assert.ok(innocentsBranch?.title.includes('Zrujnowana reputacja'));
});
