import type {
  InterrogationApproach,
  NpcSuspect,
  PsychArchetype,
  PsychTelltale,
  PsychVulnerability,
  SuspectPsychEvaluation,
  SuspectPsychProfile,
} from '@/src/types/game';

export interface ArchetypeMeta {
  id: PsychArchetype;
  label: string;
  tag: string;
  desc: string;
}

export interface VulnerabilityMeta {
  id: PsychVulnerability;
  label: string;
  hint: string;
}

export interface TelltaleMeta {
  id: PsychTelltale;
  label: string;
  cue: string;
}

export const ARCHETYPE_CATALOG: ArchetypeMeta[] = [
  {
    id: 'machiavellian',
    label: 'Machiawelista',
    tag: 'Chłodna kalkulacja',
    desc: 'Cyniczny manipulator, waży każde słowo, ukrywa emocje za chłodną logiką i procedurami.',
  },
  {
    id: 'paranoid',
    label: 'Paranoik',
    tag: 'Węszenie spisku',
    desc: 'Nieufny, podejrzliwy wobec każdego pytania, szuka ukrytych intencji śledczego.',
  },
  {
    id: 'narcissist',
    label: 'Narcyz',
    tag: 'Próżność i status',
    desc: 'Żąda szacunku, nie znosi lekceważenia ani traktowania jak pospolitego świadka.',
  },
  {
    id: 'conformist',
    label: 'Lojalista / Konformista',
    tag: 'Ślepe procedury',
    desc: 'Zasłania się poleceniami z góry, hierarchią i regulaminem, unika osobistej odpowiedzialności.',
  },
  {
    id: 'impulsive',
    label: 'Impulsywny mściciel',
    tag: 'Urażona duma',
    desc: 'Działa pod wpływem gwałtownych emocji, łatwo go sprowokować do agresji słownej.',
  },
];

export const VULNERABILITY_CATALOG: VulnerabilityMeta[] = [
  {
    id: 'prestige',
    label: 'Podważenie kompetencji i statusu',
    hint: 'Reaguje agresją lub paniką, gdy podważa się jego wiedzę fachową lub pozycję.',
  },
  {
    id: 'financial',
    label: 'Ślady finansowe, długi i chciwość',
    hint: 'Traci grunt pod nogami przy pytaniach o nieudokumentowane pieniądze i majątek.',
  },
  {
    id: 'family',
    label: 'Tajemnice rodzinne i zdrady',
    hint: 'Załamuje się, gdy śledczy dotyka relacji z bliskimi i osobistych kompromitacji.',
  },
  {
    id: 'procedure',
    label: 'Luki w procedurach i rozbieżności czasu',
    hint: 'Gubi się, gdy wykaże się brak pieczątki, wpisu w księdze lub błąd w chronologii.',
  },
  {
    id: 'physical_trace',
    label: 'Niezaprzeczalne ślady rzeczowe i odciski',
    hint: 'Milknie w obliczu twardych dowodów materialnych, z którymi nie da się polemizować.',
  },
];

export const TELLTALE_CATALOG: TelltaleMeta[] = [
  {
    id: 'formal_voice',
    label: 'Przesadna formalność i maskowanie emocji',
    cue: 'Przechodzi na sztuczny język urzędowy i bezosobowe zwroty, by ukryć zdenerwowanie.',
  },
  {
    id: 'gaze_aversion',
    label: 'Uciekanie wzrokiem w stronę zegara lub wyjścia',
    cue: 'Unika kontaktu wzrokowego w newralgicznych momentach, mierzy czas do końca spotkania.',
  },
  {
    id: 'fidgeting',
    label: 'Nerwowe poprawianie ubrania i rekwizytów',
    cue: 'Dotyka kołnierzyka, okularów, mankietów lub stuka palcami w stół.',
  },
  {
    id: 'defensive_aggression',
    label: 'Podnoszenie głosu i atakowanie dociekliwych pytań',
    cue: 'Odpowiada pytaniem na pytanie, kwestionuje prawo śledczego do zadawania pytań.',
  },
  {
    id: 'measured_silence',
    label: 'Długie, wykalkulowane pauzy i cedzenie słów',
    cue: 'Czeka kilka sekund przed każdą odpowiedzią, kalkulując spójność swojej wersji.',
  },
];

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

const ARCHETYPES: PsychArchetype[] = [
  'machiavellian',
  'paranoid',
  'narcissist',
  'conformist',
  'impulsive',
];

const VULNERABILITIES: PsychVulnerability[] = [
  'prestige',
  'financial',
  'family',
  'procedure',
  'physical_trace',
];

const TELLTALES: PsychTelltale[] = [
  'formal_voice',
  'gaze_aversion',
  'fidgeting',
  'defensive_aggression',
  'measured_silence',
];

export function generateSuspectProfile(suspect: NpcSuspect): SuspectPsychProfile {
  const seedString = `${suspect.id}:${suspect.name}:${suspect.role}:${suspect.accessory}`;
  const baseSeed = simpleHash(seedString);

  // Archetype preference based on trait and role keywords
  let archIdx = baseSeed % ARCHETYPES.length;
  const lowerRole = `${suspect.role} ${suspect.trait} ${suspect.motive}`.toLowerCase();

  if (lowerRole.includes('dyrektor') || lowerRole.includes('prezes') || lowerRole.includes('adwokat') || lowerRole.includes('cynik')) {
    archIdx = 0; // machiavellian
  } else if (lowerRole.includes('stróż') || lowerRole.includes('portier') || lowerRole.includes('paranoik') || lowerRole.includes('lęk')) {
    archIdx = 1; // paranoid
  } else if (lowerRole.includes('artysta') || lowerRole.includes('gwiazd') || lowerRole.includes('lekarz') || lowerRole.includes('duma')) {
    archIdx = 2; // narcissist
  } else if (lowerRole.includes('księgow') || lowerRole.includes('sekretar') || lowerRole.includes('urzęd') || lowerRole.includes('porządek')) {
    archIdx = 3; // conformist
  } else if (lowerRole.includes('kierowca') || lowerRole.includes('mechanik') || lowerRole.includes('poryw') || lowerRole.includes('zazdrość')) {
    archIdx = 4; // impulsive
  }
  const archetype = ARCHETYPES[archIdx];

  // Vulnerability selection
  let vulnIdx = (baseSeed + 2) % VULNERABILITIES.length;
  if (archetype === 'narcissist') vulnIdx = 0; // prestige
  else if (archetype === 'machiavellian') vulnIdx = 1; // financial
  else if (archetype === 'conformist') vulnIdx = 3; // procedure
  else if (archetype === 'impulsive') vulnIdx = (baseSeed % 2 === 0) ? 2 : 4; // family or physical trace
  const vulnerability = VULNERABILITIES[vulnIdx];

  // Telltale selection
  let tellIdx = (baseSeed + 4) % TELLTALES.length;
  if (suspect.accessory === 'glasses' || suspect.accessory === 'collar') {
    tellIdx = 2; // fidgeting
  } else if (archetype === 'machiavellian') {
    tellIdx = 4; // measured_silence
  } else if (archetype === 'conformist') {
    tellIdx = 0; // formal_voice
  } else if (archetype === 'impulsive') {
    tellIdx = 3; // defensive_aggression
  } else if (archetype === 'paranoid') {
    tellIdx = 1; // gaze_aversion
  }
  const telltale = TELLTALES[tellIdx];

  // Recommended interrogation approach
  let recommendedApproach: InterrogationApproach = 'calm';
  if (archetype === 'paranoid' || archetype === 'impulsive') {
    recommendedApproach = 'pressure'; // dociśnięcie paranoika lub impulsywnego burzy ich fasadę
  } else if (archetype === 'machiavellian' || archetype === 'narcissist') {
    recommendedApproach = 'bluff'; // narcyz i machiawelista boją się nieprzewidywalnego blefu
  } else {
    recommendedApproach = 'calm'; // konformista pęka przy chłodnym wykazywaniu niezgodności z procedurą
  }

  const defenseMechanisms: Record<PsychArchetype, string> = {
    machiavellian: 'Zimna kalkulacja i zrzucanie odpowiedzialności na podwładnych.',
    paranoid: 'Zasypywanie pytaniami o podsłuchy i podejrzewanie prowokacji aparatu.',
    narcissist: 'Poniżanie śledczego i manifestacja rzekomej wyższości społecznej.',
    conformist: 'Powwoływanie się na wytyczne służbowe i brak formalnych upoważnień.',
    impulsive: 'Gwałtowny wybuch gniewu i natychmiastowe grożenie zerwaniem przesłuchania.',
  };

  const tacticalTips: Record<PsychArchetype, string> = {
    machiavellian: 'Zaskocz go blefem lub uderz w jego niezadeklarowane powiązania finansowe.',
    paranoid: 'Dociskaj konsekwentnie – każda chwila milczenia wzmaga jego wewnętrzny chaos.',
    narcissist: 'Użyj blefu i spraw wrażenie, że ktoś inny przypisał sobie jego genialny plan.',
    conformist: 'Zachowaj chłodny spokój i wykaż rażące uchybienie w oficjalnej procedurze.',
    impulsive: 'Zwiększ presję – sprowokowany świadek popełni błąd i wygada kluczowy szczegół.',
  };

  return {
    suspectId: suspect.id,
    archetype,
    vulnerability,
    telltale,
    defenseMechanism: defenseMechanisms[archetype],
    recommendedApproach,
    tacticalTip: tacticalTips[archetype],
  };
}

export function evaluateSuspectProfile(
  suspect: NpcSuspect,
  guessedArchetype?: string,
  guessedVulnerability?: string,
  guessedTelltale?: string
): SuspectPsychEvaluation {
  const trueProfile = generateSuspectProfile(suspect);
  let matchCount = 0;

  if (guessedArchetype && guessedArchetype === trueProfile.archetype) {
    matchCount += 1;
  }
  if (guessedVulnerability && guessedVulnerability === trueProfile.vulnerability) {
    matchCount += 1;
  }
  if (guessedTelltale && guessedTelltale === trueProfile.telltale) {
    matchCount += 1;
  }

  const breakthrough = matchCount >= 2;

  let feedback = '';
  let unlockedInsight: string | undefined;

  if (matchCount === 3) {
    feedback = `Perfekcyjna diagnoza psychologiczna! Przełamano wszystkie mechanizmy obronne świadka ${suspect.name}.`;
    unlockedInsight = `[PEŁNY PRZEŁOM] ${trueProfile.defenseMechanism} Punkt zapalny: ${VULNERABILITY_CATALOG.find((v) => v.id === trueProfile.vulnerability)?.label}. Taktyka: ${trueProfile.tacticalTip}`;
  } else if (matchCount === 2) {
    feedback = `Udany przełom profilowy! Uchwycono kluczowe rysy osobowości i czuły punkt świadka ${suspect.name}.`;
    unlockedInsight = `[PRZEŁOM PROFILOWY] ${trueProfile.defenseMechanism} Taktyka: ${trueProfile.tacticalTip}`;
  } else if (matchCount === 1) {
    feedback = `Częściowa diagnoza. Tylko jeden element profilu odpowiada zachowaniu świadka. Zwróć uwagę na jego reakcje przy pytaniach o motyw.`;
  } else {
    feedback = `Diagnoza nietrafiona. Zachowanie ${suspect.name} nie odpowiada założonemu profilowi. Przeanalizuj jego zeznania i rekwizyty.`;
  }

  return {
    suspectId: suspect.id,
    guessedArchetype,
    guessedVulnerability,
    guessedTelltale,
    breakthrough,
    matchCount,
    feedback,
    recommendedApproach: breakthrough ? trueProfile.recommendedApproach : undefined,
    unlockedInsight,
    updatedAt: Date.now(),
  };
}

export function calculateProfilingBonus(breakthroughCount: number): number {
  return Math.min(70, Math.max(0, breakthroughCount) * 35);
}
