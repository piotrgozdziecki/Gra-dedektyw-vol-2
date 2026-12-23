import type { NoirPropId } from '@/src/engine/noir-engine-bus';
import type { IntroResponse } from '@/src/types/game';

export type RoomHotspotId = 'phone' | 'clock' | 'board' | 'magnifier' | 'tumbler' | 'lamp';

export interface RoomSpotMeta {
  propId: RoomHotspotId;
  spotTitle: string;
  locationLabel: string;
}

export interface RoomClueItem {
  propId: RoomHotspotId;
  spotTitle: string;
  locationLabel: string;
  finding: string;
  linkedEvidenceId?: string;
}

export const ROOM_HOTSPOTS: readonly RoomSpotMeta[] = [
  {
    propId: 'phone',
    spotTitle: 'Słuchawka telefonu',
    locationLabel: 'Nocne połączenie sprzed 04:20',
  },
  {
    propId: 'clock',
    spotTitle: 'Zatrzymany budzik',
    locationLabel: 'Tarcza i pęknięte szkło',
  },
  {
    propId: 'board',
    spotTitle: 'Czerwona szpilka',
    locationLabel: 'Róg tablicy korkowej',
  },
  {
    propId: 'magnifier',
    spotTitle: 'Rysa pod lupą',
    locationLabel: 'Ślady atramentu na blacie',
  },
  {
    propId: 'tumbler',
    spotTitle: 'Szklanka z whisky',
    locationLabel: 'Odcisk na szkle i podkładce',
  },
  {
    propId: 'lamp',
    spotTitle: 'Podstawa lampy',
    locationLabel: 'Ukryty skrawek pod mosiądzem',
  },
] as const;

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministically picks 4 inspectable 3D hotspots for the current case without spoiling the culprit.
 */
export function generateRoomClues(caseData: IntroResponse): RoomClueItem[] {
  const seed = hashString(`${caseData.caseId}:${caseData.title}`);
  const pool = [...ROOM_HOTSPOTS];
  const chosen: RoomSpotMeta[] = [];

  for (let i = 0; i < 4; i += 1) {
    const idx = (seed + i * 7 + (seed >>> (i * 3))) % pool.length;
    const [picked] = pool.splice(idx, 1);
    if (picked) chosen.push(picked);
  }

  const suspects = caseData.suspects;
  const evidence = caseData.evidence;

  return chosen.map((spot, idx) => {
    const ev = evidence[idx % Math.max(1, evidence.length)];
    const sus = suspects[(idx + (seed % Math.max(1, suspects.length))) % Math.max(1, suspects.length)];

    let finding = 'Na powierzchni widać świeże otarcie, jakby ktoś w pośpiechu zacierał ślady.';
    if (idx === 0 && sus) {
      finding = `Krótki zapis z miejsca obserwacji wskazuje, że ${sus.name} był(a) w pobliżu dłużej, niż podano w alibi.`;
    } else if (idx === 1 && ev) {
      finding = `Ślad bezpośrednio wiąże się z aktami („${ev.title}”) — warto zestawić ten trop na tablicy.`;
    } else if (idx === 2 && caseData.motiveOptions.length > 0) {
      const motive = caseData.motiveOptions[seed % caseData.motiveOptions.length];
      finding = `Wyrwana notatka zawiera wzmiankę o motywie: „${motive}”. Sprawdź zeznania świadków.`;
    } else if (ev) {
      finding = `Pod światłem lampy widać dopisek o miejscu znalezienia: ${ev.foundAt}.`;
    }

    return {
      propId: spot.propId,
      spotTitle: spot.spotTitle,
      locationLabel: spot.locationLabel,
      finding,
      linkedEvidenceId: ev?.id,
    };
  });
}

export function isRoomHotspot(prop: NoirPropId): prop is RoomHotspotId {
  return ROOM_HOTSPOTS.some((h) => h.propId === prop);
}

export interface RoomInspectOutcome {
  newlyFound: boolean;
  clue: RoomClueItem | null;
  nextInspected: RoomHotspotId[];
  bonusPoints: number;
  shouldUnlockExtraClue: boolean;
}

export function inspectRoomSpot(
  prop: NoirPropId,
  inspectedSpots: readonly RoomHotspotId[],
  clues: readonly RoomClueItem[]
): RoomInspectOutcome {
  if (!isRoomHotspot(prop)) {
    return {
      newlyFound: false,
      clue: null,
      nextInspected: [...inspectedSpots],
      bonusPoints: 0,
      shouldUnlockExtraClue: false,
    };
  }

  const clue = clues.find((c) => c.propId === prop) ?? null;
  if (!clue || inspectedSpots.includes(prop)) {
    return {
      newlyFound: false,
      clue,
      nextInspected: [...inspectedSpots],
      bonusPoints: 0,
      shouldUnlockExtraClue: false,
    };
  }

  const nextInspected = [...inspectedSpots, prop];
  return {
    newlyFound: true,
    clue,
    nextInspected,
    bonusPoints: 15,
    // Completing 3 out of 4 spots grants a tactical deduction unlock (+1 lupa / reveal)
    shouldUnlockExtraClue: nextInspected.length === 3,
  };
}
