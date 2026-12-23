import type { NoirPropId } from '@/src/engine/noir-engine-bus';

export const SECRET_VAULT_STORAGE_KEY = 'lobo:secret-vault:v1';

export type SecretDossierId = 'night_line' | 'tape_whisper' | 'archivist_seal';

export interface SecretDossierDef {
  id: SecretDossierId;
  codeNumber: string;
  title: string;
  cipherFragment: string;
  riddle: string;
  sequence: readonly [NoirPropId, NoirPropId, NoirPropId];
  excerpt: string;
}

export interface SecretVaultState {
  unlockedIds: SecretDossierId[];
  vaultOpened: boolean;
  lastUnlockedId: SecretDossierId | null;
}

export const PROP_LABELS_PL: Record<NoirPropId, string> = {
  lamp: 'Lampa',
  magnifier: 'Lupa',
  tape: 'Magnetofon',
  dossier: 'Teczka',
  gavel: 'Młotek',
  board: 'Tablica',
  phone: 'Telefon',
  clock: 'Budzik',
  tumbler: 'Szklanka',
};

export const SECRET_DOSSIERS: readonly SecretDossierDef[] = [
  {
    id: 'night_line',
    codeNumber: '01',
    title: 'Kryptonim: Żarówka',
    cipherFragment: '04',
    riddle: 'Najpierw odbierz nocny telefon, potem sprawdź godzinę na budziku i zgaś lampę nad biurkiem.',
    sequence: ['phone', 'clock', 'lamp'],
    excerpt:
      'Dyspozytor odebrał połączenie bez nazwiska o czwartej nad ranem. Ktoś polecił wyłączyć światło w portierni dokładnie w chwili zmiany warty. Pierwszy człon szyfru sejfu: 04.',
  },
  {
    id: 'tape_whisper',
    codeNumber: '02',
    title: 'Taśma z 03:17',
    cipherFragment: '17',
    riddle: 'Włącz szpulę magnetofonu, stuknij w szklankę z whisky i przyłóż lupę do stołu.',
    sequence: ['tape', 'tumbler', 'magnifier'],
    excerpt:
      'Na końcu skasowanego nagrania słychać lód uderzający o szkło i szept o fałszywym paragonie. Pod szkiełkiem lupy ukryto drugi człon szyfru sejfu: 17.',
  },
  {
    id: 'archivist_seal',
    codeNumber: '03',
    title: 'Pieczęć Archiwisty',
    cipherFragment: '94',
    riddle: 'Uderz młotkiem sędziowskim, wskaż tablicę z czerwonymi nićmi i otwórz teczkę główną.',
    sequence: ['gavel', 'board', 'dossier'],
    excerpt:
      'W archiwum nie spłonęły wszystkie protokoły. Ktoś przypiął kopię ostatniego werdyktu pod niewłaściwą sprawą. Ostatni człon szyfru sejfu: 94.',
  },
] as const;

export const VAULT_MASTER_CODE = '041794';

export function createInitialSecretState(): SecretVaultState {
  return {
    unlockedIds: [],
    vaultOpened: false,
    lastUnlockedId: null,
  };
}

export interface SecretStepResult {
  nextBuffer: NoirPropId[];
  nextState: SecretVaultState;
  matchedStep: boolean;
  unlockedDossier: SecretDossierDef | null;
}

/**
 * Feeds one clicked 3D prop into the rolling history buffer (max length 3)
 * and checks whether it advances or completes any locked secret dossier sequence.
 */
export function advanceSecretSequence(
  buffer: readonly NoirPropId[],
  prop: NoirPropId,
  state: SecretVaultState
): SecretStepResult {
  const nextBuffer = [...buffer, prop].slice(-3);

  const locked = SECRET_DOSSIERS.filter((d) => !state.unlockedIds.includes(d.id));
  for (const dossier of locked) {
    if (
      nextBuffer.length === 3 &&
      nextBuffer[0] === dossier.sequence[0] &&
      nextBuffer[1] === dossier.sequence[1] &&
      nextBuffer[2] === dossier.sequence[2]
    ) {
      return {
        nextBuffer: [],
        nextState: {
          ...state,
          unlockedIds: [...state.unlockedIds, dossier.id],
          lastUnlockedId: dossier.id,
        },
        matchedStep: true,
        unlockedDossier: dossier,
      };
    }
  }

  // Check if the trailing 1 or 2 props form a prefix of any still-locked dossier
  const matchedStep = locked.some((dossier) => {
    const seq = dossier.sequence;
    if (nextBuffer.length >= 2 && nextBuffer[nextBuffer.length - 2] === seq[0] && prop === seq[1]) {
      return true;
    }
    return prop === seq[0];
  });

  return {
    nextBuffer,
    nextState: state,
    matchedStep,
    unlockedDossier: null,
  };
}

export function normalizeVaultCode(raw: string): string {
  return raw.replace(/[^0-9a-zA-Z]/g, '').toUpperCase().slice(0, 12);
}

export function verifyVaultMasterCode(raw: string): boolean {
  return normalizeVaultCode(raw) === VAULT_MASTER_CODE;
}

export function getSecretBonusLupy(state: SecretVaultState): number {
  if (state.vaultOpened) return 2;
  if (state.unlockedIds.length >= 2) return 1;
  return 0;
}

export function getUnlockedCount(state: SecretVaultState): number {
  return state.unlockedIds.length + (state.vaultOpened ? 1 : 0);
}

export function sanitizeSecretState(raw: unknown): SecretVaultState {
  if (!raw || typeof raw !== 'object') return createInitialSecretState();
  const obj = raw as Record<string, unknown>;
  const validIds = new Set<string>(SECRET_DOSSIERS.map((d) => d.id));
  const unlockedIds = Array.isArray(obj.unlockedIds)
    ? Array.from(
        new Set(
          obj.unlockedIds.filter((id): id is SecretDossierId => typeof id === 'string' && validIds.has(id))
        )
      )
    : [];
  const vaultOpened = obj.vaultOpened === true;
  const lastUnlockedId =
    typeof obj.lastUnlockedId === 'string' && validIds.has(obj.lastUnlockedId)
      ? (obj.lastUnlockedId as SecretDossierId)
      : null;
  return { unlockedIds, vaultOpened, lastUnlockedId };
}

export function loadSecretsState(): SecretVaultState {
  if (typeof window === 'undefined') return createInitialSecretState();
  try {
    const raw = window.localStorage.getItem(SECRET_VAULT_STORAGE_KEY);
    if (!raw) return createInitialSecretState();
    return sanitizeSecretState(JSON.parse(raw));
  } catch {
    return createInitialSecretState();
  }
}

export function saveSecretsState(state: SecretVaultState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SECRET_VAULT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota/privacy failures
  }
}
