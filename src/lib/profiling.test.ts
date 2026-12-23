import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSuspectProfile,
  evaluateSuspectProfile,
  calculateProfilingBonus,
  ARCHETYPE_CATALOG,
  VULNERABILITY_CATALOG,
  TELLTALE_CATALOG,
} from './profiling';
import type { NpcSuspect } from '@/src/types/game';

const mockSuspect: NpcSuspect = {
  id: 'suspect-dyrektor-01',
  name: 'Tadeusz Walczak',
  role: 'Dyrektor kombinatu',
  alibi: 'Podpisywał rozkazy w gabinecie na piętrze.',
  motive: 'Zatuszowanie manka w kasie zakładowej',
  testimony: 'Mój czas jest zbyt cenny na te insynuacje, obywatelu.',
  trait: 'Pewny siebie cynik',
  accessory: 'collar',
  avatarShape: 'square',
  color: '#dc2626',
};

const mockConformist: NpcSuspect = {
  id: 'suspect-sekretarka-02',
  name: 'Wiesława Jabłońska',
  role: 'Główna księgowa',
  alibi: 'Stemplowała delegacje do godziny 18:00.',
  motive: 'Strach przed kontrolą NIK',
  testimony: 'Wszystkie kwity są w należytym porządku.',
  trait: 'Pedantyczny porządek',
  accessory: 'glasses',
  avatarShape: 'round',
  color: '#d97706',
};

test('profiling catalogs are non-empty and well-formed', () => {
  assert.equal(ARCHETYPE_CATALOG.length, 5);
  assert.equal(VULNERABILITY_CATALOG.length, 5);
  assert.equal(TELLTALE_CATALOG.length, 5);
  assert.ok(ARCHETYPE_CATALOG.some((a) => a.id === 'machiavellian'));
  assert.ok(VULNERABILITY_CATALOG.some((v) => v.id === 'financial'));
  assert.ok(TELLTALE_CATALOG.some((t) => t.id === 'formal_voice'));
});

test('generateSuspectProfile deterministically derives profile based on suspect traits', () => {
  const profile1 = generateSuspectProfile(mockSuspect);
  const profile2 = generateSuspectProfile(mockSuspect);
  assert.deepEqual(profile1, profile2);
  assert.equal(profile1.suspectId, 'suspect-dyrektor-01');
  assert.equal(profile1.archetype, 'machiavellian');
  assert.equal(profile1.vulnerability, 'financial');
  assert.ok(profile1.tacticalTip.length > 5);
  assert.ok(profile1.defenseMechanism.length > 5);
});

test('generateSuspectProfile identifies conformist accountant archetype', () => {
  const profile = generateSuspectProfile(mockConformist);
  assert.equal(profile.archetype, 'conformist');
  assert.equal(profile.vulnerability, 'procedure');
  assert.equal(profile.recommendedApproach, 'calm');
});

test('evaluateSuspectProfile awards full breakthrough on 3/3 match', () => {
  const profile = generateSuspectProfile(mockSuspect);
  const evaluation = evaluateSuspectProfile(
    mockSuspect,
    profile.archetype,
    profile.vulnerability,
    profile.telltale
  );

  assert.equal(evaluation.breakthrough, true);
  assert.equal(evaluation.matchCount, 3);
  assert.ok(evaluation.unlockedInsight?.includes('[PEŁNY PRZEŁOM]'));
  assert.equal(evaluation.recommendedApproach, profile.recommendedApproach);
});

test('evaluateSuspectProfile awards breakthrough on 2/3 partial match', () => {
  const profile = generateSuspectProfile(mockSuspect);
  const evaluation = evaluateSuspectProfile(
    mockSuspect,
    profile.archetype,
    profile.vulnerability,
    'formal_voice' // intentionally wrong telltale
  );

  assert.equal(evaluation.breakthrough, true);
  assert.equal(evaluation.matchCount, 2);
  assert.ok(evaluation.unlockedInsight?.includes('[PRZEŁOM PROFILOWY]'));
});

test('evaluateSuspectProfile fails breakthrough on 0 or 1 match with constructive feedback', () => {
  const evaluation = evaluateSuspectProfile(
    mockSuspect,
    'impulsive', // wrong
    'family',    // wrong
    'formal_voice' // wrong
  );

  assert.equal(evaluation.breakthrough, false);
  assert.equal(evaluation.matchCount, 0);
  assert.equal(evaluation.unlockedInsight, undefined);
  assert.ok(evaluation.feedback.includes('Diagnoza nietrafiona'));
});

test('calculateProfilingBonus handles scaling and cap correctly', () => {
  assert.equal(calculateProfilingBonus(0), 0);
  assert.equal(calculateProfilingBonus(1), 35);
  assert.equal(calculateProfilingBonus(2), 70);
  assert.equal(calculateProfilingBonus(5), 70); // capped at 70
});
