import type { NoirCameraStage } from './noir-scene-config';
import type { SoloTabId } from '../components/SoloCaseChrome';

export type DramaticMood =
  | 'cisza'
  | 'trop'
  | 'presja'
  | 'przelom'
  | 'punkt_krytyczny';

export interface DirectorInput {
  currentTab: SoloTabId;
  round: number;
  maxRounds: number;
  tension: number;
  lupyLeft: number;
  totalEvidence: number;
  revealedCount: number;
  pinnedCount: number;
  testedCount: number;
  crackedCount: number;
  twistCount: number;
  hasPendingEvent: boolean;
  roundSecondsLeft: number;
}

export interface DirectorCue {
  actNumber: 1 | 2 | 3 | 4;
  actRoman: 'I' | 'II' | 'III' | 'IV';
  actTitle: string;
  mood: DramaticMood;
  moodLabel: string;
  momentumPct: number;
  headline: string;
  directive: string;
  primaryActionLabel: string;
  primaryActionTarget: SoloTabId | 'event' | 'twist' | 'verdict_submit';
  cameraStage: NoirCameraStage;
  pressureTone: 'calm' | 'amber' | 'crimson';
  canEscalateTwist: boolean;
}

const ACT_META: Record<SoloTabId, { num: 1 | 2 | 3 | 4; roman: 'I' | 'II' | 'III' | 'IV'; title: string; stage: NoirCameraStage }> = {
  akta: { num: 1, roman: 'I', title: 'Oględziny', stage: 'solo_akta' },
  podejrzani: { num: 2, roman: 'II', title: 'Przesłuchanie', stage: 'solo_podejrzani' },
  notatka: { num: 3, roman: 'III', title: 'Rekonstrukcja', stage: 'solo_akta' },
  werdykt: { num: 4, roman: 'IV', title: 'Werdykt', stage: 'solo_werdykt' },
};

const MOOD_LABELS: Record<DramaticMood, string> = {
  cisza: 'Cisza przed burzą',
  trop: 'Gorący trop',
  presja: 'Presja rośnie',
  przelom: 'Przełom w aktach',
  punkt_krytyczny: 'Punkt krytyczny',
};

export function computeDirectorCue(input: DirectorInput): DirectorCue {
  const act = ACT_META[input.currentTab] ?? ACT_META.akta;
  const hiddenCount = Math.max(0, input.totalEvidence - input.revealedCount);
  const clampedTension = Math.max(0, Math.min(100, Math.round(input.tension)));
  const lowTime = input.roundSecondsLeft > 0 && input.roundSecondsLeft <= 30;
  const canEscalateTwist = input.twistCount < input.maxRounds;

  // Compute dramatic momentum from discovery, pressure, twists, and contradictions cracked
  const discoveryRatio = input.totalEvidence > 0 ? input.revealedCount / input.totalEvidence : 0;
  const pinBonus = Math.min(1, input.pinnedCount / 3) * 18;
  const crackBonus = Math.min(1, input.crackedCount / 2) * 28;
  const twistBonus = Math.min(1, input.twistCount / Math.max(1, input.maxRounds)) * 18;
  const rawMomentum =
    discoveryRatio * 30 + pinBonus + crackBonus + twistBonus + clampedTension * 0.14;
  const momentumPct = Math.max(8, Math.min(100, Math.round(rawMomentum)));

  let mood: DramaticMood = 'cisza';
  if (clampedTension >= 75 || lowTime) mood = 'punkt_krytyczny';
  else if (input.crackedCount >= 1 && input.revealedCount >= Math.min(2, input.totalEvidence)) mood = 'przelom';
  else if (clampedTension >= 48 || input.twistCount > 0) mood = 'presja';
  else if (input.revealedCount > 0 || input.pinnedCount > 0) mood = 'trop';

  const pressureTone: DirectorCue['pressureTone'] =
    mood === 'punkt_krytyczny' ? 'crimson' : mood === 'presja' || mood === 'przelom' ? 'amber' : 'calm';

  // Priority-ordered dramatic direction: always point to ONE clear compelling action
  if (input.hasPendingEvent) {
    return {
      actNumber: act.num,
      actRoman: act.roman,
      actTitle: act.title,
      mood: clampedTension >= 70 ? 'punkt_krytyczny' : 'presja',
      moodLabel: MOOD_LABELS[clampedTension >= 70 ? 'punkt_krytyczny' : 'presja'],
      momentumPct,
      headline: 'Nowe zdarzenie na biurku',
      directive: 'Rozstrzygnij nagły incydent, zanim zmienią się zeznania świadków.',
      primaryActionLabel: 'Rozstrzygnij zdarzenie',
      primaryActionTarget: 'event',
      cameraStage: 'court',
      pressureTone: clampedTension >= 70 ? 'crimson' : 'amber',
      canEscalateTwist,
    };
  }

  if (lowTime && input.currentTab !== 'werdykt') {
    return {
      actNumber: act.num,
      actRoman: act.roman,
      actTitle: act.title,
      mood: 'punkt_krytyczny',
      moodLabel: MOOD_LABELS.punkt_krytyczny,
      momentumPct,
      headline: 'Czas ucieka',
      directive: 'Zegary dochodzenia dobiegają końca — zamknij linię oskarżenia w Akcie IV.',
      primaryActionLabel: 'Przejdź do werdyktu',
      primaryActionTarget: 'werdykt',
      cameraStage: 'solo_werdykt',
      pressureTone: 'crimson',
      canEscalateTwist,
    };
  }

  if (input.currentTab === 'akta') {
    if (input.lupyLeft > 0 && hiddenCount > 0) {
      return {
        actNumber: act.num,
        actRoman: act.roman,
        actTitle: act.title,
        mood,
        moodLabel: MOOD_LABELS[mood],
        momentumPct,
        headline: `Pozostało lup: ${input.lupyLeft}`,
        directive: 'Odtajnij ukryty trop i przypnij kluczowe dowody do tablicy śledczej.',
        primaryActionLabel: 'Przesłuchaj świadków',
        primaryActionTarget: 'podejrzani',
        cameraStage: 'solo_akta',
        pressureTone,
        canEscalateTwist,
      };
    }
    return {
      actNumber: act.num,
      actRoman: act.roman,
      actTitle: act.title,
      mood: input.pinnedCount > 0 ? 'trop' : mood,
      moodLabel: MOOD_LABELS[input.pinnedCount > 0 ? 'trop' : mood],
      momentumPct,
      headline: 'Tropy gotowe do starcia',
      directive: 'Zabierz zebrane poszlaki do pokoju przesłuchań i rozbij pierwsze alibi.',
      primaryActionLabel: 'Akt II: Przesłuchanie',
      primaryActionTarget: 'podejrzani',
      cameraStage: 'solo_akta',
      pressureTone,
      canEscalateTwist,
    };
  }

  if (input.currentTab === 'podejrzani') {
    if (input.crackedCount === 0) {
      return {
        actNumber: act.num,
        actRoman: act.roman,
        actTitle: act.title,
        mood,
        moodLabel: MOOD_LABELS[mood],
        momentumPct,
        headline: 'Złam pierwsze alibi',
        directive: 'Wybierz świadka, zestaw z nim odtajniony dowód i wymuś pęknięcie w zeznaniach.',
        primaryActionLabel: 'Akt III: Rekonstrukcja',
        primaryActionTarget: 'notatka',
        cameraStage: 'solo_podejrzani',
        pressureTone,
        canEscalateTwist,
      };
    }
    return {
      actNumber: act.num,
      actRoman: act.roman,
      actTitle: act.title,
      mood: 'przelom',
      moodLabel: MOOD_LABELS.przelom,
      momentumPct,
      headline: `Pęknięte alibi: ${input.crackedCount}`,
      directive: 'Połącz dowody czerwonymi nićmi w laboratorium albo przejdź od razu do oskarżenia.',
      primaryActionLabel: 'Akt III: Rekonstrukcja',
      primaryActionTarget: 'notatka',
      cameraStage: 'solo_podejrzani',
      pressureTone: 'amber',
      canEscalateTwist,
    };
  }

  if (input.currentTab === 'notatka') {
    return {
      actNumber: act.num,
      actRoman: act.roman,
      actTitle: act.title,
      mood,
      moodLabel: MOOD_LABELS[mood],
      momentumPct,
      headline: 'Połącz fakty przed sądem',
      directive: 'Sprawdź ślady kryminalistyczne, oś czasu i czerwone nici, a następnie postaw zarzut.',
      primaryActionLabel: 'Akt IV: Werdykt',
      primaryActionTarget: 'werdykt',
      cameraStage: 'solo_akta',
      pressureTone,
      canEscalateTwist,
    };
  }

  // Werdykt
  return {
    actNumber: act.num,
    actRoman: act.roman,
    actTitle: act.title,
    mood: momentumPct >= 65 ? 'przelom' : 'punkt_krytyczny',
    moodLabel: MOOD_LABELS[momentumPct >= 65 ? 'przelom' : 'punkt_krytyczny'],
    momentumPct,
    headline: 'Ostatnie uderzenie młotka',
    directive: 'Wskaż sprawcę, motyw i metodę, aby zamknąć sprawę raz na zawsze.',
    primaryActionLabel: 'Ogłoś werdykt',
    primaryActionTarget: 'verdict_submit',
    cameraStage: 'solo_werdykt',
    pressureTone: momentumPct >= 65 ? 'amber' : 'crimson',
    canEscalateTwist,
  };
}

export function getPulseForAction(
  kind: 'reveal' | 'twist' | 'hit' | 'backfire' | 'verdict' | 'event' | 'safe'
): { trauma: number; flashHex: number; flashStrength: number; focusBoost: number } {
  switch (kind) {
    case 'twist':
      return { trauma: 0.72, flashHex: 0xdc2626, flashStrength: 1.0, focusBoost: 2.2 };
    case 'hit':
      return { trauma: 0.56, flashHex: 0xf59e0b, flashStrength: 0.85, focusBoost: 1.8 };
    case 'backfire':
      return { trauma: 0.64, flashHex: 0xef4444, flashStrength: 0.9, focusBoost: 1.5 };
    case 'verdict':
      return { trauma: 0.82, flashHex: 0xd97706, flashStrength: 1.15, focusBoost: 2.6 };
    case 'event':
      return { trauma: 0.36, flashHex: 0xf59e0b, flashStrength: 0.55, focusBoost: 1.0 };
    case 'reveal':
      return { trauma: 0.2, flashHex: 0xfde68a, flashStrength: 0.35, focusBoost: 0.8 };
    case 'safe':
    default:
      return { trauma: 0.14, flashHex: 0x0d9488, flashStrength: 0.3, focusBoost: 0.5 };
  }
}

export function tabForShortcutKey(key: string): SoloTabId | null {
  if (key === '1') return 'akta';
  if (key === '2') return 'podejrzani';
  if (key === '3') return 'notatka';
  if (key === '4') return 'werdykt';
  return null;
}
