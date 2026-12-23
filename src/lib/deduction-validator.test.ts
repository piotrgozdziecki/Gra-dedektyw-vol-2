import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_FALLBACK_CASES } from './fallback';
import { validateMystery } from './deduction-validator';
import type { ActionScene, DeductionPlan, EvidenceCard, NpcSuspect } from '@/src/types/game';

const basePlan: DeductionPlan = {
  culpritId: 's1',
  culpritRef: 's1',
  culpritName: 'Marek Kowalski',
  crimeMethod: 'Podmieniony klucz z recepcji',
  motive: 'Ukrycie manka w kasie',
  physicalConstraint: 'Drzwi sejfu otwierane wyłącznie kartą nr 4.',
  timeline: ['21:00 Zamknięcie kasy', '21:15 Wyjście ochrony', '21:30 Otwarcie sejfu'],
  contradiction: 'Marek twierdził że był w garażu o 21:30, ale kamera przy windzie ma inny zapis.',
  lieMatrix: [
    {
      npcId: 's1',
      claim: 'Byłem w garażu od 21:10.',
      evidenceId: 'ev1',
      contradictionReason: 'Czytnik karty odbił wejście na piętro o 21:29.',
    },
  ],
  redHerring: {
    suspectId: 's2',
    evidenceId: 'ev2',
    looksLike: 'Dług karciany',
    rebuttalEvidenceId: 'ev3',
    rebuttal: 'Dług spłacony przelewem przed wieczorem.',
  },
  falseLeadRef: 's2',
  rebuttal: 'Dług spłacony przelewem przed wieczorem.',
  npcSecrets: [{ npcId: 's2', secret: 'Szukał papierosów na dachu.' }],
};

const baseSuspects: NpcSuspect[] = [
  {
    id: 's1',
    name: 'Marek Kowalski',
    role: 'Księgowy',
    alibi: 'Garaż od 21:10.',
    motive: 'Długi',
    testimony: 'Nic nie widziałem.',
    trait: 'Spokojny',
    accessory: 'glasses',
    avatarShape: 'round',
    color: '#d97706',
  },
  {
    id: 's2',
    name: 'Anna Nowak',
    role: 'Recepcjonistka',
    alibi: 'Taras na piętrze.',
    motive: 'Kłótnia',
    testimony: 'Słyszałam kroki.',
    trait: 'Czujna',
    accessory: 'collar',
    avatarShape: 'square',
    color: '#2563eb',
  },
];

const baseEvidence: EvidenceCard[] = [
  {
    id: 'ev1',
    title: 'Log czytnika karty',
    category: 'dysk',
    description: 'Zapis wejścia na trzecie piętro.',
    foundAt: 'Portiernia',
    isRevealed: true,
    unlockRound: 1,
  },
  {
    id: 'ev2',
    title: 'Kartka z kwotą',
    category: 'notatka',
    description: 'Wzmianka o pożyczce z zeszłego miesiąca.',
    foundAt: 'Biurko',
    isRevealed: false,
    unlockRound: 1,
  },
  {
    id: 'ev3',
    title: 'Potwierdzenie przelewu',
    category: 'paragon',
    description: 'Bankowe rozliczenie z godziny 17:00.',
    foundAt: 'Teczka',
    isRevealed: false,
    unlockRound: 2,
  },
];

test('validateMystery passes cleanly on all fallback cases', () => {
  for (const c of ALL_FALLBACK_CASES) {
    const res = validateMystery({
      caseTitle: c.title,
      narration: c.narration,
      hook: c.spark,
      plan: c.plan,
      suspects: c.suspects,
      evidence: c.evidence,
      interrogationRounds: c.interrogationRounds,
    });
    assert.equal(res.valid, true, `Case ${c.id} failed: ${res.errors.join(' | ')}`);
  }
});

test('validateMystery catches spoiler leaks in public narration or hook', () => {
  const res = validateMystery({
    caseTitle: 'Kradzież w archiwum',
    hook: 'Sprawcą jest Marek Kowalski, znajdź tylko klucz.',
    narration: 'Kasa została otwarta bez śladów włamania.',
    plan: basePlan,
    suspects: baseSuspects,
    evidence: baseEvidence,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('spoiler')));
});

test('validateMystery catches duplicate evidence IDs and non-differentiated action choices', () => {
  const clonedScenes: ActionScene[] = [
    {
      id: 'sc1',
      title: 'Korytarz',
      narration: 'Światło miga nad wejściem.',
      choices: [
        { id: 'A', label: 'Sprawdź drzwi', consequence: 'Sprawdzasz', nervesDelta: 5, tensionDelta: 5, suspicionDelta: 5, scoreDelta: 20 },
        { id: 'B', label: 'Zapytaj stróża', consequence: 'Pytasz', nervesDelta: 5, tensionDelta: 5, suspicionDelta: 5, scoreDelta: 20 },
        { id: 'C', label: 'Zejdź niżej', consequence: 'Schodzisz', nervesDelta: 5, tensionDelta: 5, suspicionDelta: 5, scoreDelta: 20 },
      ],
    },
  ];
  const res = validateMystery({
    caseTitle: 'Kradzież w archiwum',
    narration: 'Kasa została otwarta po dwudziestej pierwszej.',
    plan: basePlan,
    suspects: baseSuspects,
    evidence: [baseEvidence[0], baseEvidence[0], baseEvidence[2]],
    actionScenes: clonedScenes,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('zduplikowane identyfikatory')));
  assert.ok(res.errors.some((e) => e.includes('kosztem taktycznym')));
});
