import type {
  ActionScene,
  DeductionPlan,
  EvidenceCard,
  InterrogationRoundFull,
  NpcSuspect,
} from '@/src/types/game';

export const BANNED_CLICHES: string[] = [
  'skradziona waza',
  'skradziona kosiarka',
  'mokry paragon',
  'beton',
  'prąd',
  'maski',
  'lustra',
  'żyły',
  'rdza',
  'mrok',
  'synergia',
  'korpo',
  'nieznajomy',
  'w tym momencie',
  'mamy problem',
  'mroczne sekrety',
  'sieć kłamstw',
  'nic nie jest takie jak się wydaje',
  'plot twist',
  'game changer',
];

const TTS_ABBREV_RE = /\b(np|tj|tzw|itd)\./i;
const HH_MM_RE = /\b([01]\d|2[0-3]):([0-5]\d)\b/;

export interface MysteryValidationInput {
  caseTitle: string;
  narration: string;
  hook?: string;
  plan: DeductionPlan;
  suspects?: NpcSuspect[];
  evidence?: EvidenceCard[];
  interrogationRounds?: InterrogationRoundFull[];
  actionScenes?: ActionScene[];
}

export interface MysteryValidationResult {
  valid: boolean;
  errors: string[];
}

export function extractMinutesFromTimelineEntry(entry: string): number | null {
  const m = entry.match(HH_MM_RE);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function validateMystery(data: MysteryValidationInput): MysteryValidationResult {
  const errors: string[] = [];
  const {
    caseTitle,
    narration,
    hook = '',
    plan,
    suspects = [],
    evidence = [],
    interrogationRounds = [],
    actionScenes = [],
  } = data;
  const culpritId = plan.culpritId || plan.culpritRef;

  // 1. Check banned clichés and TTS abbreviations across public case copy
  const publicTexts = [caseTitle, hook, narration, ...evidence.map((e) => `${e.title} ${e.description}`)];
  const combinedText = publicTexts.join(' ').toLowerCase();
  for (const phrase of BANNED_CLICHES) {
    const phraseRe = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(phrase)}(?![\\p{L}\\p{N}])`, 'iu');
    if (phraseRe.test(combinedText)) {
      errors.push(`Zakazana klisza lub słowo w tekście: „${phrase}”.`);
    }
  }
  if (TTS_ABBREV_RE.test(caseTitle) || TTS_ABBREV_RE.test(narration) || TTS_ABBREV_RE.test(hook)) {
    errors.push('Niedozwolony skrót TTS (np./tj./tzw./itd.) w tytule, zapowiedzi lub narracji.');
  }

  // 1b. Anti-spoiler guard: public copy must not explicitly confess or reveal the culprit
  const culpritNameLower = plan.culpritName.trim().toLowerCase();
  if (culpritNameLower.length >= 3) {
    const escaped = escapeRegExp(culpritNameLower);
    const spoilerPatterns = [
      new RegExp(`sprawc[aąę]\\s*(jest|był|była|okazał się|okazała się|:)\\s*${escaped}`, 'i'),
      new RegExp(`${escaped}\\s+(zabił|zabiła|zamordował|zamordowała|ukradł|ukradła|podłożył|podłożyła|otruł|otruła|jest sprawcą)`, 'i'),
      new RegExp(`(winny|winna|prawdziwy sprawca)\\s*[:\\-]\\s*${escaped}`, 'i'),
    ];
    for (const pat of spoilerPatterns) {
      if (pat.test(combinedText)) {
        errors.push('Jawne akta zdradzają rozwiązanie przedwcześnie (spoiler sprawcy).');
        break;
      }
    }
  }
  const contradictionLower = plan.contradiction.trim().toLowerCase();
  if (contradictionLower.length >= 20 && combinedText.includes(contradictionLower)) {
    errors.push('Jawny opis zawiera dosłowną sprzeczność z _plan.contradiction.');
  }

  // 2. Suspect & evidence ID checks (including uniqueness)
  const suspectIds = new Set(suspects.map((s) => s.id));
  if (suspects.length > 0) {
    if (suspectIds.size !== suspects.length) {
      errors.push('Lista podejrzanych zawiera zduplikowane identyfikatory.');
    }
    if (!suspectIds.has(culpritId)) {
      errors.push(`culpritId (${culpritId}) nie istnieje na liście podejrzanych.`);
    }
    const rhSuspect = plan.redHerring?.suspectId || plan.falseLeadRef;
    if (rhSuspect) {
      if (rhSuspect === culpritId) {
        errors.push('culpritId nie może być równy redHerring.suspectId.');
      }
      if (!suspectIds.has(rhSuspect)) {
        errors.push(`redHerring.suspectId (${rhSuspect}) nie istnieje na liście podejrzanych.`);
      }
    }
  }

  const evIds = new Set(evidence.map((e) => e.id));
  if (evidence.length > 0) {
    if (evIds.size !== evidence.length) {
      errors.push('Lista dowodów zawiera zduplikowane identyfikatory.');
    }
    const evTitles = new Set(evidence.map((e) => e.title.trim().toLowerCase()));
    if (evTitles.size !== evidence.length) {
      errors.push('Karty dowodów muszą mieć unikalne tytuły.');
    }
    if (plan.redHerring) {
      if (!evIds.has(plan.redHerring.evidenceId)) {
        errors.push(`redHerring.evidenceId (${plan.redHerring.evidenceId}) nie istnieje.`);
      }
      if (!evIds.has(plan.redHerring.rebuttalEvidenceId)) {
        errors.push(`redHerring.rebuttalEvidenceId (${plan.redHerring.rebuttalEvidenceId}) nie istnieje.`);
      }
    }
  }

  // 3. lieMatrix must reference culpritId and valid suspect/evidence IDs
  if (plan.lieMatrix.length > 0) {
    const hasCulpritLie = plan.lieMatrix.some((entry) => entry.npcId === culpritId);
    if (!hasCulpritLie) {
      errors.push('lieMatrix musi zawierać co najmniej jeden wpis wskazujący na culpritId.');
    }
    for (const entry of plan.lieMatrix) {
      if (suspects.length > 0 && !suspectIds.has(entry.npcId)) {
        errors.push(`lieMatrix wskazuje nieistniejącego podejrzanego: ${entry.npcId}.`);
      }
      if (evidence.length > 0 && !evIds.has(entry.evidenceId)) {
        errors.push(`lieMatrix wskazuje nieistniejący dowód: ${entry.evidenceId}.`);
      }
    }
  }

  // 4. timeline must have at least 3 valid HH:MM timestamps in non-decreasing order
  const mins: number[] = [];
  for (const item of plan.timeline) {
    const parsed = extractMinutesFromTimelineEntry(item);
    if (parsed !== null) mins.push(parsed);
  }
  if (mins.length < 3) {
    errors.push('Oś czasu musi zawierać minimum 3 poprawne godziny w formacie HH:MM.');
  } else {
    let wrappedMidnight = false;
    for (let i = 1; i < mins.length; i++) {
      let prev = mins[i - 1];
      let curr = mins[i];
      if (!wrappedMidnight && prev >= 1200 && curr < 360) {
        wrappedMidnight = true;
        curr += 1440;
      } else if (wrappedMidnight) {
        prev += 1440;
        curr += 1440;
      }
      if (curr < prev) {
        errors.push('Godziny na osi czasu muszą być w kolejności rosnącej.');
        break;
      }
    }
  }

  // 5. solo_lie rounds check
  for (const round of interrogationRounds) {
    if (round.statements.length !== 4) {
      errors.push(`Runda solo_lie ${round.round} musi mieć dokładnie 4 zdania.`);
    }
    if (round.lieIndex < 0 || round.lieIndex > 3) {
      errors.push(`Nieprawidłowy lieIndex (${round.lieIndex}) w rundzie ${round.round}.`);
    }
  }

  // 6. solo_action choice differentiation check
  for (const scene of actionScenes) {
    if (scene.choices.length !== 3) {
      errors.push(`Scena akcji ${scene.id} musi mieć dokładnie 3 wybory.`);
      continue;
    }
    const labels = new Set(scene.choices.map((c) => c.label.trim().toLowerCase()));
    if (labels.size < 3) {
      errors.push(`Wybory w scenie ${scene.id} powtarzają te same etykiety.`);
    }
    const signatures = new Set(
      scene.choices.map((c) => `${c.nervesDelta}:${c.suspicionDelta}:${c.scoreDelta}`)
    );
    if (signatures.size < 2) {
      errors.push(`Wybory w scenie ${scene.id} muszą różnić się kosztem taktycznym.`);
    }
  }

  return { valid: errors.length === 0, errors };
}
