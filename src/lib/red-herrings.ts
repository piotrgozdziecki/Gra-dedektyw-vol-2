// Pure deterministic helper for deeper Solo investigations:
// flags potential false leads (red herrings) without spoiling the true culprit,
// tracks manual detective reliability marks, and computes twist escalation cues.

import type { TestedPair } from '@/src/lib/solo-mechanics';
import type { EvidenceCard } from '@/src/types/game';

export type LeadReliability = 'unverified' | 'confirmed' | 'red_herring';

export interface LeadAssessment {
  evidenceId: string;
  /** True if all tested confrontations with this clue came back clean (no contradiction) */
  allCleanSoFar: boolean;
  /** Count of misses logged against this evidence */
  missCount: number;
  /** Count of hits logged against this evidence */
  hitCount: number;
  /** Non-spoiler advisory label shown on cards when player should question reliability */
  advisory: 'none' | 'suspect_decoy' | 'proven_lead';
  reason: string;
}

export function assessEvidenceLead(
  evidence: EvidenceCard,
  testedPairs: readonly TestedPair[],
  totalSuspects: number
): LeadAssessment {
  const relevant = testedPairs.filter((p) => p.evidenceId === evidence.id);
  const hitCount = relevant.filter((p) => p.outcome === 'hit').length;
  const missCount = relevant.filter((p) => p.outcome === 'miss').length;

  if (hitCount > 0) {
    return {
      evidenceId: evidence.id,
      allCleanSoFar: false,
      missCount,
      hitCount,
      advisory: 'proven_lead',
      reason: `Twardy trop — złamał alibi (${hitCount}×).`,
    };
  }

  const decoyThreshold = Math.max(2, Math.min(3, totalSuspects - 1));
  if (missCount >= decoyThreshold) {
    return {
      evidenceId: evidence.id,
      allCleanSoFar: true,
      missCount,
      hitCount: 0,
      advisory: 'suspect_decoy',
      reason: `Możliwa zmyłka — czysty w ${missCount} konfrontacjach.`,
    };
  }

  return {
    evidenceId: evidence.id,
    allCleanSoFar: missCount > 0 && hitCount === 0,
    missCount,
    hitCount: 0,
    advisory: 'none',
    reason: '',
  };
}

export interface TwistEscalationCue {
  level: 'calm' | 'incoming' | 'critical';
  headline: string;
  hint: string;
}

export function computeTwistEscalationCue(params: {
  tension: number;
  twistCount: number;
  maxRounds: number;
  hasPendingEvent: boolean;
}): TwistEscalationCue {
  const { tension, twistCount, maxRounds, hasPendingEvent } = params;

  if (hasPendingEvent) {
    return {
      level: 'critical',
      headline: 'Pilny telefon z centrali',
      hint: 'Nowe zdarzenie czeka na decyzję — odbierz telefon 3D lub otwórz panel poniżej.',
    };
  }

  if (tension >= 72 && twistCount < maxRounds) {
    return {
      level: 'incoming',
      headline: 'Rosnące ryzyko fałszywego tropu',
      hint: 'Napięcie przekroczyło 72% — kolejny zwrot może podważyć stare alibi.',
    };
  }

  if (tension >= 52 && twistCount === 0) {
    return {
      level: 'incoming',
      headline: 'Cisza przed zwrotem',
      hint: 'Wywieraj presję lub uruchom Zwrot [T], aby ujawnić ukryty wątek.',
    };
  }

  return {
    level: 'calm',
    headline: '',
    hint: '',
  };
}

export function toggleLeadMark(
  current: Record<string, LeadReliability>,
  evidenceId: string,
  next: LeadReliability
): Record<string, LeadReliability> {
  const prev = current[evidenceId] ?? 'unverified';
  return {
    ...current,
    [evidenceId]: prev === next ? 'unverified' : next,
  };
}
